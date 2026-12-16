import type { FastifyInstance } from 'fastify';
import { Server, type Namespace } from 'socket.io';
import { rankingSubscribeSchema, type ExerciseCode } from '@ludoskul/shared';
import { verifyAccessToken } from '../auth/crypto.js';
import { exerciseIdOf } from '../game/catalog.js';
import { listRanking, resolveScope, type RankingDeps } from './service.js';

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

async function topPayload(deps: RankingDeps, code: ExerciseCode, meId: string | null): Promise<unknown> {
    const exerciseId = await exerciseIdOf(code);
    if (!exerciseId) return { exerciseCode: code, top: [], me: null, at: new Date().toISOString() };
    const page = await listRanking(deps, { code, exerciseId, scope: resolveScope(exerciseId, 'week', undefined), limit: 100, meId });
    return { exerciseCode: code, top: page.entries, me: page.me, at: new Date().toISOString() };
}

export function attachRankingSocket(app: FastifyInstance, deps: RankingDeps, corsOrigins: string[]): RankingBroadcaster {
    const io = new Server(app.server, {
        path: '/socket.io',
        serveClient: false,
        cors: { origin: corsOrigins, credentials: true },
        maxHttpBufferSize: 4096,
    });
    const nsp: Namespace = io.of('/ranking');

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
                (socket.data as { userId?: string }).userId = userId;
                next();
            })
            .catch(() => next(new Error('UNAUTHORIZED')));
    });

    nsp.on('connection', (socket) => {
        const userId = (socket.data as { userId: string }).userId;
        void socket.join(`user:${userId}`);
        socket.on('ranking:subscribe', (raw: unknown) => {
            const parsed = rankingSubscribeSchema.safeParse(raw);
            if (!parsed.success) {
                socket.emit('ranking:error', { code: 'VALIDATION_ERROR', message: 'Exercice inconnu' });
                return;
            }
            const code = parsed.data.exerciseCode;
            void socket.join(`exercise:${code}`);
            topPayload(deps, code, userId)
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
        topPayload(deps, code, null)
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
