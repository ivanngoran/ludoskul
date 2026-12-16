import type { FastifyInstance } from 'fastify';
import { createId } from '@paralleldrive/cuid2';
import { exerciseCodeParamsSchema, exerciseCodeSchema, rankingMeQuerySchema, rankingQuerySchema, rankingReportSchema } from '@ludoskul/shared';
import { requireUserId } from '../modules/auth/session.js';
import { exerciseIdOf } from '../modules/game/catalog.js';
import type { GameDeps } from '../modules/game/deps.js';
import { optionalUserId, parseOr400, sendError, userRateLimit } from '../modules/http.js';
import { RankingInputError, listRanking, rankingAround, resolveScope } from '../modules/ranking/service.js';
import { openApiSchemas } from './schemas.js';

/** Classement mondial (09) : arcade uniquement, pseudos seuls, profils privés exclus du Top public. */
export async function rankingRoutes(app: FastifyInstance, deps: GameDeps): Promise<void> {
    const read = userRateLimit(30, '1 minute');

    async function resolveExercise(raw: unknown): Promise<{ code: ReturnType<typeof exerciseCodeSchema.parse>; exerciseId: string } | null> {
        const parsed = exerciseCodeParamsSchema.safeParse(raw);
        if (!parsed.success) return null;
        const code = exerciseCodeSchema.safeParse(parsed.data.code);
        if (!code.success) return null;
        const exerciseId = await exerciseIdOf(code.data);
        return exerciseId ? { code: code.data, exerciseId } : null;
    }

    app.get('/api/ranking/:code', { schema: openApiSchemas.ranking }, async (req, reply) => {
        const ex = await resolveExercise(req.params);
        if (!ex) return sendError(reply, 404, 'NOT_FOUND', 'Exercice inconnu');
        const query = parseOr400(rankingQuerySchema, req.query, reply);
        if (!query) return reply;
        try {
            const scope = resolveScope(ex.exerciseId, query.period, query.weekStart);
            return await listRanking(deps, {
                code: ex.code,
                exerciseId: ex.exerciseId,
                scope,
                limit: query.limit,
                cursor: query.cursor,
                meId: await optionalUserId(req),
            });
        } catch (err) {
            if (err instanceof RankingInputError) return sendError(reply, 400, err.code, err.message);
            throw err;
        }
    });

    app.get('/api/ranking/:code/me', { schema: openApiSchemas.rankingMe, config: read }, async (req, reply) => {
        const userId = await requireUserId(req, reply);
        if (!userId) return reply;
        const ex = await resolveExercise(req.params);
        if (!ex) return sendError(reply, 404, 'NOT_FOUND', 'Exercice inconnu');
        const query = parseOr400(rankingMeQuerySchema, req.query, reply);
        if (!query) return reply;
        try {
            const scope = resolveScope(ex.exerciseId, query.period, query.weekStart);
            const out = await rankingAround(deps, { scope, meId: userId });
            return {
                exerciseCode: ex.code,
                period: scope.period,
                weekStart: scope.period === 'week' && scope.weekStart ? scope.weekStart.toISOString() : null,
                ...out,
            };
        } catch (err) {
            if (err instanceof RankingInputError) return sendError(reply, 400, err.code, err.message);
            throw err;
        }
    });

    // 09-§4 couche 4 : signalement pseudo/score → file de modération (202, rien d'automatique).
    app.post('/api/ranking/:code/report', { schema: openApiSchemas.rankingReport, config: userRateLimit(10, '1 hour') }, async (req, reply) => {
        const userId = await requireUserId(req, reply);
        if (!userId) return reply;
        const ex = await resolveExercise(req.params);
        if (!ex) return sendError(reply, 404, 'NOT_FOUND', 'Exercice inconnu');
        const body = parseOr400(rankingReportSchema, req.body, reply);
        if (!body) return reply;
        const target = await deps.prisma.user.findUnique({ where: { pseudo: body.pseudo }, select: { id: true } });
        if (!target || target.id === userId) return sendError(reply, 404, 'NOT_FOUND', 'Joueur introuvable');
        await deps.prisma.rankingReport.create({
            data: { id: createId(), reporterId: userId, reportedUserId: target.id, exerciseId: ex.exerciseId, reason: body.reason, comment: body.comment ?? null },
        });
        return reply.status(202).send({ received: true });
    });
}
