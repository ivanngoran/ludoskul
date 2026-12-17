import type { FastifyInstance } from 'fastify';
import {
    EXERCISES,
    exerciseCodeParamsSchema,
    exerciseListQuerySchema,
    exerciseTtsQuerySchema,
    hasGenerator,
    helpFor,
    timeLimitForLevel,
} from '@ludoskul/shared';
import { exerciseByCode } from '../modules/game/catalog.js';
import type { GameDeps } from '../modules/game/deps.js';
import { optionalUserId, parseOr400, sendError } from '../modules/http.js';
import { openApiSchemas } from './schemas.js';

/**
 * Catalogue (décision produit 2026-12-16 : 44 exercices actifs, 5 matières).
 * `available` = générateur serveur présent ; sinon POST /api/sessions → 503 EXERCISE_UNAVAILABLE.
 */
export async function exerciseRoutes(app: FastifyInstance, deps: GameDeps): Promise<void> {
    app.get('/api/exercises', { schema: openApiSchemas.exerciseList }, async (req, reply) => {
        const query = parseOr400(exerciseListQuerySchema, req.query, reply);
        if (!query) return reply;
        // Meilleurs scores perso si Bearer valide (route publique sinon).
        const userId = await optionalUserId(req);
        const mine = new Map<string, { best: number; maxLevel: number; tq: number }>();
        if (userId) {
            const rows = await deps.prisma.progress.findMany({ where: { userId }, include: { exercise: { select: { code: true } } } });
            for (const p of rows) mine.set(p.exercise.code, { best: p.bestScoreArcade, maxLevel: p.maxLevelArcade, tq: p.trainingQuestions });
        }
        const list = EXERCISES.filter((e) => (query.includeInactive === '1' || e.isActive) && (!query.subject || e.subject === query.subject)).map((e) => ({
            code: e.code,
            name: e.name,
            description: e.description,
            subject: e.subject,
            category: e.category,
            icon: e.icon,
            color: e.color,
            order: e.order,
            isActive: e.isActive,
            available: e.isActive && hasGenerator(e.code),
            bestScoreArcade: mine.get(e.code)?.best ?? 0,
            maxLevelArcade: mine.get(e.code)?.maxLevel ?? 0,
            trainingQuestions: mine.get(e.code)?.tq ?? 0,
        }));
        return { exercises: list };
    });

    app.get('/api/exercises/:code', { schema: openApiSchemas.exerciseDetail }, async (req, reply) => {
        const params = exerciseCodeParamsSchema.safeParse(req.params);
        const found = params.success ? exerciseByCode(params.data.code) : undefined;
        if (!found) return sendError(reply, 404, 'NOT_FOUND', 'Exercice inconnu');
        return {
            code: found.code,
            name: found.name,
            description: found.description,
            subject: found.subject,
            category: found.category,
            icon: found.icon,
            color: found.color,
            available: found.isActive && hasGenerator(found.code),
            levels: 15 as const,
            questionsPerLevel: 3 as const,
            modes: ['TRAINING', 'ARCADE'] as const,
            timeLimits: { '1-3': 10, '4-6': 8, '7-10': 6, '11-15': 5, training: 'indicatif' } as const,
            timeLimitForLevel: timeLimitForLevel(1),
            help: helpFor(found.code),
        };
    });

    app.get('/api/exercises/:code/tts', { schema: openApiSchemas.exerciseTts }, async (req, reply) => {
        const params = exerciseCodeParamsSchema.safeParse(req.params);
        const found = params.success ? exerciseByCode(params.data.code) : undefined;
        if (!found) return sendError(reply, 404, 'NOT_FOUND', 'Exercice inconnu');
        const query = parseOr400(exerciseTtsQuerySchema, req.query, reply);
        if (!query) return reply;
        return { audioSrc: `/audio/${found.code}/${query.level ?? 1}/${query.index ?? 0}.mp3`, fallbackTTS: true as const };
    });
}
