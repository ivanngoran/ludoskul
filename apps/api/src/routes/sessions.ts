import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import {
    answerSchema,
    completeSessionSchema,
    dailyChallengeFor,
    utcDateString,
    createSessionSchema,
    emptyBodySchema,
    questionsQuerySchema,
    sessionIdParamsSchema,
    trainingLevelSchema,
    type ExerciseCode,
} from '@ludoskul/shared';
import { requireUserId } from '../modules/auth/session.js';
import { exerciseIdOf } from '../modules/game/catalog.js';
import { dailyStatus } from '../modules/game/daily.js';
import type { GameDeps } from '../modules/game/deps.js';
import {
    GameError,
    abandonSession,
    activeSessions,
    changeTrainingLevel,
    completeSession,
    createSession,
    getQuestions,
    isUniqueViolation,
    stopSession,
    submitAnswer,
} from '../modules/game/sessions.js';
import { parseOr400, sendError, userRateLimit } from '../modules/http.js';
import { myRank, weekStartOf, zsetAdd } from '../modules/ranking/store.js';
import { openApiSchemas } from './schemas.js';

/** Traduit les erreurs métier en réponse `{error:{code,message,details?}}` (message FR, jamais de stack). */
export async function handleGame<T>(reply: FastifyReply, fn: () => Promise<T>): Promise<T | FastifyReply> {
    try {
        return await fn();
    } catch (err) {
        if (err instanceof GameError) return sendError(reply, err.status, err.code, err.message, err.details);
        // Course rare (double clic) : la contrainte unique (session, niveau, bloc, index) tranche.
        if (isUniqueViolation(err)) return sendError(reply, 409, 'ALREADY_ANSWERED', 'Tu as déjà répondu à cette question.');
        throw err;
    }
}

function sessionIdOf(req: FastifyRequest): string {
    const p = req.params as { id?: unknown };
    return typeof p.id === 'string' ? p.id.slice(0, 64) : '';
}

export async function sessionRoutes(app: FastifyInstance, deps: GameDeps): Promise<void> {
    // 08-§7 : 10/min arcade, 20/min training (par utilisateur).
    const createLimit = userRateLimit(
        (key) => (key.endsWith('ARCADE') ? 10 : 20),
        '1 minute',
        (req) => ((req.body as { mode?: unknown } | undefined)?.mode === 'ARCADE' ? 'ARCADE' : 'TRAINING'),
    );
    // 08-§7 : 60/min arcade, 120/min training (mode lu en base, jamais depuis le client).
    const answerLimit = userRateLimit(
        (key) => (key.endsWith('ARCADE') ? 60 : 120),
        '1 minute',
        async (req) => {
            const s = await deps.prisma.session.findUnique({ where: { id: sessionIdOf(req) }, select: { mode: true } });
            return s?.mode ?? 'TRAINING';
        },
    );
    const perUser = userRateLimit(60, '1 minute');

    app.post('/api/sessions', { schema: openApiSchemas.createSession, config: createLimit }, async (req, reply) => {
        const userId = await requireUserId(req, reply);
        if (!userId) return reply;
        const body = parseOr400(createSessionSchema, req.body, reply);
        if (!body) return reply;
        return handleGame(reply, async () => {
            const state = await createSession(userId, body);
            return reply.status(201).send({ ...state, sessionId: state.id, serverTime: new Date().toISOString() });
        });
    });

    app.get('/api/sessions/active', { schema: openApiSchemas.activeSessions, config: perUser }, async (req, reply) => {
        const userId = await requireUserId(req, reply);
        if (!userId) return reply;
        return { sessions: await activeSessions(userId) };
    });

    app.get('/api/sessions/:id/questions', { schema: openApiSchemas.questions, config: perUser }, async (req, reply) => {
        const userId = await requireUserId(req, reply);
        if (!userId) return reply;
        const params = parseOr400(sessionIdParamsSchema, req.params, reply);
        if (!params) return reply;
        const query = parseOr400(questionsQuerySchema, req.query, reply);
        if (!query) return reply;
        return handleGame(reply, () => getQuestions(userId, params.id, query));
    });

    app.post('/api/sessions/:id/training-level', { schema: openApiSchemas.trainingLevel, config: perUser }, async (req, reply) => {
        const userId = await requireUserId(req, reply);
        if (!userId) return reply;
        const params = parseOr400(sessionIdParamsSchema, req.params, reply);
        if (!params) return reply;
        const body = parseOr400(trainingLevelSchema, req.body, reply);
        if (!body) return reply;
        return handleGame(reply, () => changeTrainingLevel(userId, params.id, body.level));
    });

    app.post('/api/sessions/:id/answers', { schema: openApiSchemas.answers, config: answerLimit }, async (req, reply) => {
        const userId = await requireUserId(req, reply);
        if (!userId) return reply;
        const params = parseOr400(sessionIdParamsSchema, req.params, reply);
        if (!params) return reply;
        const body = parseOr400(answerSchema, req.body, reply);
        if (!body) return reply;
        return handleGame(reply, async () => {
            const out = await submitAnswer(userId, params.id, body);
            await creditDailyIfDue(deps, req, userId, params.id);
            return out;
        });
    });

    app.post('/api/sessions/:id/complete', { schema: openApiSchemas.complete, config: perUser }, async (req, reply) => {
        const userId = await requireUserId(req, reply);
        if (!userId) return reply;
        const params = parseOr400(sessionIdParamsSchema, req.params, reply);
        if (!params) return reply;
        const body = parseOr400(completeSessionSchema, req.body, reply);
        if (!body) return reply;
        return handleGame(reply, async () => {
            const weekStart = weekStartOf(new Date());
            const before = await previousRank(deps, userId, params.id, weekStart);
            const done = await completeSession(userId, params.id, body.assisted);
            await creditDailyIfDue(deps, req, userId, params.id);
            if (done.underReview) req.log.warn({ sessionId: done.sessionId }, 'arcade: session mise en revue (heuristiques 09-§4)');
            let ranking = null;
            if (done.eligible) {
                const mine = await myRank(deps.prisma, { exerciseId: done.exerciseId, period: 'week', weekStart }, userId);
                if (mine) {
                    ranking = { exerciseCode: done.code, weekStart: weekStart.toISOString(), weekRank: mine.rank, weekScore: mine.score, public: mine.public };
                    if (done.rankingChanged) await publishRankingChange(deps, done.code, userId, weekStart, before, mine);
                }
            }
            return {
                mode: 'ARCADE' as const,
                score: done.score,
                correct: done.correct,
                total: done.total,
                accuracy: done.accuracy,
                timeSpent: done.timeSpent,
                xpGained: done.xpGained,
                playerLevel: done.playerLevel,
                badges: done.badges,
                underReview: done.underReview,
                ranking,
            };
        });
    });

    app.post('/api/sessions/:id/stop', { schema: openApiSchemas.stop, config: perUser }, async (req, reply) => {
        const userId = await requireUserId(req, reply);
        if (!userId) return reply;
        const params = parseOr400(sessionIdParamsSchema, req.params, reply);
        if (!params) return reply;
        if (!parseOr400(emptyBodySchema, req.body, reply)) return reply;
        return handleGame(reply, async () => {
            const { farming, ...out } = await stopSession(userId, params.id);
            // 07-§9 : écrêtage XP anti-farm loggé sans PII (id de session uniquement).
            if (farming) req.log.warn({ sessionId: params.id }, 'training: XP écrêté (anti-farm)');
            return out;
        });
    });

    app.post('/api/sessions/:id/abandon', { schema: openApiSchemas.abandon, config: perUser }, async (req, reply) => {
        const userId = await requireUserId(req, reply);
        if (!userId) return reply;
        const params = parseOr400(sessionIdParamsSchema, req.params, reply);
        if (!params) return reply;
        if (!parseOr400(emptyBodySchema, req.body, reply)) return reply;
        return handleGame(reply, () => abandonSession(userId, params.id));
    });
}

/** Défi du jour : bonus XP crédité dès l'objectif atteint (best-effort, jamais bloquant pour la réponse). */
async function creditDailyIfDue(deps: GameDeps, req: FastifyRequest, userId: string, sessionId: string): Promise<void> {
    try {
        const today = dailyChallengeFor(utcDateString(new Date()));
        const s = await deps.prisma.session.findUnique({ where: { id: sessionId }, select: { exerciseId: true } });
        if (s && s.exerciseId === (await exerciseIdOf(today.exerciseCode))) await dailyStatus(userId);
    } catch (err) {
        req.log.error({ err, sessionId }, 'défi du jour: crédit différé');
    }
}

/** Rang hebdo avant validation (pour l'évènement `ranking:you-moved`). Best-effort. */
async function previousRank(deps: GameDeps, userId: string, sessionId: string, weekStart: Date): Promise<number | null> {
    const s = await deps.prisma.session.findUnique({ where: { id: sessionId }, select: { userId: true, exerciseId: true } });
    if (!s || s.userId !== userId) return null;
    const mine = await myRank(deps.prisma, { exerciseId: s.exerciseId, period: 'week', weekStart }, userId);
    return mine?.rank ?? null;
}

async function publishRankingChange(
    deps: GameDeps,
    code: ExerciseCode,
    userId: string,
    weekStart: Date,
    before: number | null,
    mine: { rank: number; score: number; timeSpent: number; public: boolean },
): Promise<void> {
    // ZSET Redis (09-§5) : best-effort, Postgres reste la source de vérité.
    await zsetAdd(deps.redis, code, weekStart, userId, mine.score, mine.timeSpent);
    if (!deps.broadcaster) return;
    deps.broadcaster.notify(code);
    deps.broadcaster.youMoved(userId, code, before, mine.rank);
    if (mine.public) {
        const user = await deps.prisma.user.findUnique({ where: { id: userId }, select: { pseudo: true } });
        if (user) deps.broadcaster.celebrate(code, userId, { pseudo: user.pseudo, score: mine.score, rank: mine.rank });
    }
}
