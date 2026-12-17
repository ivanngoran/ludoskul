import { randomBytes } from 'node:crypto';
import type { FastifyReply } from 'fastify';
import type { RedisHandle } from './redis.js';
import { errorBody } from './auth/crypto.js';
import { rateLimitEnabled } from './http.js';

/**
 * Compteurs de limitation par fenêtre fixe (revue E2/E6/M7, 08b-§4, 10-§2).
 * - Redis (INCR + PEXPIRE, atomique) quand il répond : limites partagées entre instances.
 * - Repli en mémoire (par instance) si Redis est absent ou en panne : jamais de blocage total,
 *   mais limite moins stricte en multi-instance (documenté dans docs/10-§6).
 * - Clés = empreintes (jamais d'email/téléphone/IP en clair dans Redis).
 * - Désactivé en test sauf `RATE_LIMIT_MAX` (même convention que le rate-limit global).
 */
export interface Limiter {
    /** Incrémente le compteur ; `allowed=false` si la limite est dépassée. */
    hit(key: string, max: number, windowMs: number): Promise<{ allowed: boolean; count: number; retryAfterSec: number }>;
    /** Lit le compteur sans l'incrémenter. */
    peek(key: string): Promise<number>;
    /** Remet un compteur à zéro (ex. connexion réussie). */
    reset(key: string): Promise<void>;
    /** Annule un essai compté (ex. tentative réussie : seuls les échecs consomment le quota). */
    undo(key: string): Promise<void>;
}

interface MemEntry {
    count: number;
    resetAt: number;
}

export function createLimiter(redis: RedisHandle | null): Limiter {
    // En test, un espace de noms par instance : deux exécutions successives ne se gênent pas.
    const ns = process.env.NODE_ENV === 'test' ? `rl:${randomBytes(4).toString('hex')}:` : 'rl:';
    const mem = new Map<string, MemEntry>();

    function memHit(key: string, windowMs: number): MemEntry {
        const now = Date.now();
        const cur = mem.get(key);
        if (!cur || cur.resetAt <= now) {
            const fresh = { count: 1, resetAt: now + windowMs };
            mem.set(key, fresh);
            if (mem.size > 50_000) {
                for (const [k, v] of mem) if (v.resetAt <= now) mem.delete(k);
            }
            return fresh;
        }
        cur.count += 1;
        return cur;
    }

    return {
        async hit(key, max, windowMs) {
            if (!rateLimitEnabled()) return { allowed: true, count: 0, retryAfterSec: 0 };
            const k = ns + key;
            const res = redis
                ? await redis.run(async (c) => {
                      // SET NX PX puis INCR : la fenêtre démarre au 1er essai (compatible Redis 6/7).
                      const out = await c.multi().set(k, '0', 'PX', windowMs, 'NX').incr(k).pttl(k).exec();
                      const count = Number(out?.[1]?.[1] ?? 0);
                      const ttl = Number(out?.[2]?.[1] ?? windowMs);
                      return { count, ttl: ttl > 0 ? ttl : windowMs };
                  })
                : null;
            if (res && res.count > 0) {
                return { allowed: res.count <= max, count: res.count, retryAfterSec: Math.ceil(res.ttl / 1000) };
            }
            const entry = memHit(k, windowMs);
            return { allowed: entry.count <= max, count: entry.count, retryAfterSec: Math.ceil((entry.resetAt - Date.now()) / 1000) };
        },
        async peek(key) {
            if (!rateLimitEnabled()) return 0;
            const k = ns + key;
            const fromRedis = redis ? await redis.run((c) => c.get(k)) : null;
            if (fromRedis !== null && fromRedis !== undefined) return Number(fromRedis) || 0;
            const entry = mem.get(k);
            return entry && entry.resetAt > Date.now() ? entry.count : 0;
        },
        async undo(key) {
            if (!rateLimitEnabled()) return;
            const k = ns + key;
            const entry = mem.get(k);
            if (entry && entry.count > 0) entry.count -= 1;
            if (redis) await redis.run((c) => c.eval("local v = redis.call('GET', KEYS[1]); if v and tonumber(v) > 0 then return redis.call('DECR', KEYS[1]) end; return 0", 1, k));
        },
        async reset(key) {
            const k = ns + key;
            mem.delete(k);
            if (redis) await redis.run((c) => c.del(k));
        },
    };
}

export const HOUR_MS = 60 * 60 * 1000;

/** Envoie le 429 opposable `RATE_LIMITED` avec `retry-after`. */
export function sendRateLimited(reply: FastifyReply, retryAfterSec: number, message = 'Trop d’essais. Réessaie un peu plus tard.'): FastifyReply {
    void reply.header('retry-after', String(Math.max(1, retryAfterSec)));
    return reply.status(429).send(errorBody('RATE_LIMITED', message));
}

/**
 * Applique plusieurs limites d'un coup ; envoie 429 et renvoie `false` dès qu'une est dépassée.
 * Toutes les limites sont incrémentées (un attaquant ne peut pas « économiser » un compteur).
 */
export async function enforceLimits(
    limiter: Limiter,
    reply: FastifyReply,
    rules: Array<{ key: string; max: number; windowMs: number }>,
    message?: string,
): Promise<boolean> {
    let worst: { retryAfterSec: number } | null = null;
    for (const r of rules) {
        const res = await limiter.hit(r.key, r.max, r.windowMs);
        if (!res.allowed && (!worst || res.retryAfterSec > worst.retryAfterSec)) worst = res;
    }
    if (worst) {
        sendRateLimited(reply, worst.retryAfterSec, message);
        return false;
    }
    return true;
}

declare module 'fastify' {
    interface FastifyInstance {
        limiter: Limiter;
    }
}
