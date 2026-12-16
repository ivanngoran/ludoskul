import type { FastifyReply, FastifyRequest } from 'fastify';
import type { z } from 'zod';
import { errorBody, verifyAccessToken } from './auth/crypto.js';
import { getPrisma } from './auth/db.js';

/** Envoie une erreur au format opposable `{error:{code,message,details?}}` (message FR). */
export function sendError(reply: FastifyReply, status: number, code: string, message: string, details?: unknown): FastifyReply {
    return reply.status(status).send(errorBody(code, message, details));
}

/** Validation zod stricte (10-§2) : 400 VALIDATION_ERROR FR, jamais de détail interne. */
export function parseOr400<S extends z.ZodType>(schema: S, value: unknown, reply: FastifyReply, message = 'Requête invalide'): z.infer<S> | null {
    const parsed = schema.safeParse(value ?? {});
    if (!parsed.success) {
        void sendError(reply, 400, 'VALIDATION_ERROR', message);
        return null;
    }
    return parsed.data;
}

/** Utilisateur du Bearer s'il est valide, sinon null (routes publiques enrichies si connecté). */
export async function optionalUserId(req: FastifyRequest): Promise<string | null> {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) return null;
    const userId = await verifyAccessToken(header.slice(7));
    if (!userId) return null;
    const user = await getPrisma().user.findUnique({ where: { id: userId }, select: { id: true } });
    return user?.id ?? null;
}

/** Clé de rate-limit par utilisateur (Bearer vérifié) sinon par IP (08-§7 : x/min/user). */
export async function userRateKey(req: FastifyRequest): Promise<string> {
    const header = req.headers.authorization;
    if (header?.startsWith('Bearer ')) {
        const sub = await verifyAccessToken(header.slice(7));
        if (sub) return `u:${sub}`;
    }
    return `ip:${req.ip}`;
}

export function rateLimitEnabled(): boolean {
    return !(process.env.NODE_ENV === 'test' && !process.env.RATE_LIMIT_MAX);
}

/**
 * Limite par route (08-§7) indexée par utilisateur (Bearer) sinon IP. Le hook `preHandler`
 * donne accès au corps (limite différente arcade/training). Désactivée en test sauf `RATE_LIMIT_MAX`
 * (qui plafonne alors aussi ces limites).
 */
export function userRateLimit(
    max: number | ((key: string) => number),
    timeWindow: string,
    scope: (req: FastifyRequest) => string | Promise<string> = () => '',
): { rateLimit: { max: (req: FastifyRequest, key: string) => number; timeWindow: string; hook: 'preHandler'; keyGenerator: (req: FastifyRequest) => Promise<string> } } {
    const cap = (n: number): number => {
        const env = Number(process.env.RATE_LIMIT_MAX);
        return Number.isFinite(env) && env > 0 ? Math.min(env, n) : n;
    };
    return {
        rateLimit: {
            max: (_req, key) => cap(typeof max === 'number' ? max : max(key)),
            timeWindow,
            hook: 'preHandler',
            keyGenerator: async (req) => `${await userRateKey(req)}|${await scope(req)}`,
        },
    };
}
