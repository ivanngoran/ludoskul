import type { FastifyInstance } from 'fastify';
import { Server, type Namespace } from 'socket.io';
import { rankingSubscribeSchema, type ExerciseCode } from '@ludoskul/shared';
import { verifyAccessToken } from '../auth/crypto.js';
import { exerciseIdOf } from '../game/catalog.js';
import { listRanking, myRankWithDelta, resolveScope, type RankingDeps, type RankingPage } from './service.js';

/**
 * Temps réel classement (08-§6, BE-5.3) : namespace `/ranking`, auth par accessToken
 * (`auth:{token}`), rooms `exercise:CODE` + `user:ID` (privée), throttle 1 update/s/room,
 * payload ≤ 30 Ko (Top 100), `session:celebrated` top 10 uniquement avec anti-spam.
 * Aucune donnée personnelle hors pseudo/avatar/pays.
 */
export interface RankingBroadcaster {
    /** Planifie un `ranking:update` pour la room (au plus 1/s). */
    notify(code: ExerciseCode): void;
    youMoved(userId: string, code: ExerciseCode, oldRank: number | null, newRank: number): void;
    celebrate(code: ExerciseCode, userId: string, payload: { pseudo: string; score: number; rank: number }): void;
    close(): Promise<void>;
}

export const THROTTLE_MS = 1000;
const CELEBRATE_COOLDOWN_MS = 60_000;
/** Revue M3 : anti-abus du temps réel. */
export const SUBSCRIBE_INTERVAL_MS = 1000;
export const MAX_ROOMS_PER_SOCKET = 3;
export const MAX_SOCKETS_PER_USER = 5;
/** Top 100 anonyme mis en cache 5 s (10-§4 : « Redis cache Top 100 5s ») : un abonnement ne déclenche plus de requête SQL. */
export const TOP_CACHE_MS = 5000;

interface TopPayload {
    exerciseCode: ExerciseCode;
    top: RankingPage['entries'];
    me: RankingPage['me'];
    at: string;
}

async function computeTop(deps: RankingDeps, code: ExerciseCode): Promise<TopPayload> {
    const exerciseId = await exerciseIdOf(code);
    if (!exerciseId) return { exerciseCode: code, top: [], me: null, at: new Date().toISOString() };
    const page = await listRanking(deps, { code, exerciseId, scope: resolveScope(exerciseId, 'week', undefined), limit: 100, meId: null });
    return { exerciseCode: code, top: page.entries, me: null, at: new Date().toISOString() };
}

/**
 * Vue personnelle à l'abonnement (contrat inchangé : `me` + `isMe`) : Top partagé en cache +
 * 2-3 requêtes indexées pour MON rang (au lieu d'un Top complet recalculé par abonné).
 */
async function personalize(deps: RankingDeps, code: ExerciseCode, userId: string, top: TopPayload): Promise<TopPayload> {
    const exerciseId = await exerciseIdOf(code);
    if (!exerciseId) return top;
    const [me, self] = await Promise.all([
        myRankWithDelta(deps.prisma, resolveScope(exerciseId, 'week', undefined), userId),
        deps.prisma.user.findUnique({ where: { id: userId }, select: { pseudo: true } }),
    ]);
    return { ...top, top: top.top.map((e) => ({ ...e, isMe: self !== null && e.pseudo === self.pseudo })), me };
}

export function attachRankingSocket(app: FastifyInstance, deps: RankingDeps, corsOrigins: string[]): RankingBroadcaster {
    const io = new Server(app.server, {
        path: '/socket.io',
        serveClient: false,
        cors: { origin: corsOrigins, credentials: true },
        maxHttpBufferSize: 4096,
    });
    const nsp: Namespace = io.of('/ranking');
    const socketsPerUser = new Map<string, number>();
    const topCache = new Map<string, { at: number; payload: Promise<TopPayload> }>();

    /** Top anonyme (me: null) en cache 5 s ; `fresh` force le recalcul (diffusion après un nouveau score). */
    function topPayload(code: ExerciseCode, fresh = false): Promise<TopPayload> {
        const hit = topCache.get(code);
        if (!fresh && hit && Date.now() - hit.at < TOP_CACHE_MS) return hit.payload;
        const payload = computeTop(deps, code);
        topCache.set(code, { at: Date.now(), payload });
        payload.catch(() => topCache.delete(code));
        return payload;
    }

    nsp.use((socket, next) => {
        const token = (socket.handshake.auth as { token?: unknown } | undefined)?.token;
        if (typeof token !== 'string' || token.length > 4096) {
            next(new Error('UNAUTHORIZED'));
            return;
        }
        verifyAccessToken(token)
            .then((userId) => {
                if (!userId) {
                    next(new Error('UNAUTHORIZED'));
                    return;
                }
                if ((socketsPerUser.get(userId) ?? 0) >= MAX_SOCKETS_PER_USER) {
                    next(new Error('TOO_MANY_CONNECTIONS'));
                    return;
                }
                (socket.data as { userId?: string }).userId = userId;
                next();
            })
            .catch(() => next(new Error('UNAUTHORIZED')));
    });

    nsp.on('connection', (socket) => {
        const userId = (socket.data as { userId: string }).userId;
        socketsPerUser.set(userId, (socketsPerUser.get(userId) ?? 0) + 1);
        socket.on('disconnect', () => {
            const n = (socketsPerUser.get(userId) ?? 1) - 1;
            if (n <= 0) socketsPerUser.delete(userId);
            else socketsPerUser.set(userId, n);
        });
        void socket.join(`user:${userId}`);
        let lastSubscribeAt = 0;
        socket.on('ranking:subscribe', (raw: unknown) => {
            const now = Date.now();
            if (now - lastSubscribeAt < SUBSCRIBE_INTERVAL_MS) {
                socket.emit('ranking:error', { code: 'RATE_LIMITED', message: 'Doucement ! Réessaie dans une seconde.' });
                return;
            }
            lastSubscribeAt = now;
            const parsed = rankingSubscribeSchema.safeParse(raw);
            if (!parsed.success) {
                socket.emit('ranking:error', { code: 'VALIDATION_ERROR', message: 'Exercice inconnu' });
                return;
            }
            const code = parsed.data.exerciseCode;
            const room = `exercise:${code}`;
            const exerciseRooms = [...socket.rooms].filter((r) => r.startsWith('exercise:'));
            if (!socket.rooms.has(room) && exerciseRooms.length >= MAX_ROOMS_PER_SOCKET) {
                socket.emit('ranking:error', { code: 'TOO_MANY_SUBSCRIPTIONS', message: 'Trop de classements suivis en même temps.' });
                return;
            }
            void socket.join(room);
            topPayload(code)
                .then((top) => personalize(deps, code, userId, top))
                .then((payload) => socket.emit('ranking:update', payload))
                .catch(() => socket.emit('ranking:error', { code: 'INTERNAL', message: 'Classement indisponible, réessaie.' }));
        });
        socket.on('ranking:unsubscribe', (raw: unknown) => {
            const parsed = rankingSubscribeSchema.safeParse(raw);
            if (parsed.success) void socket.leave(`exercise:${parsed.data.exerciseCode}`);
        });
    });

    const lastEmit = new Map<string, number>();
    const pending = new Map<string, NodeJS.Timeout>();
    const lastCelebration = new Map<string, number>();

    function emitNow(code: ExerciseCode): void {
        lastEmit.set(code, Date.now());
        topPayload(code, true)
            .then((payload) => nsp.to(`exercise:${code}`).emit('ranking:update', payload))
            .catch(() => undefined);
    }

    return {
        notify(code) {
            if (pending.has(code)) return;
            const wait = Math.max(0, (lastEmit.get(code) ?? 0) + THROTTLE_MS - Date.now());
            if (wait === 0) {
                emitNow(code);
                return;
            }
            const timer = setTimeout(() => {
                pending.delete(code);
                emitNow(code);
            }, wait);
            timer.unref();
            pending.set(code, timer);
        },
        youMoved(userId, code, oldRank, newRank) {
            if (oldRank === newRank) return;
            nsp.to(`user:${userId}`).emit('ranking:you-moved', { exerciseCode: code, oldRank, newRank });
        },
        celebrate(code, userId, payload) {
            if (payload.rank > 10) return;
            const key = `${code}:${userId}`;
            const last = lastCelebration.get(key) ?? 0;
            if (Date.now() - last < CELEBRATE_COOLDOWN_MS) return;
            lastCelebration.set(key, Date.now());
            nsp.to(`exercise:${code}`).emit('session:celebrated', { exerciseCode: code, ...payload });
        },
        async close() {
            for (const t of pending.values()) clearTimeout(t);
            pending.clear();
            // Ne ferme pas le serveur HTTP (géré par Fastify) : coupe seulement les clients temps réel.
            io.disconnectSockets(true);
            io.engine.close();
        },
    };
}
