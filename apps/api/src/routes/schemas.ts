import type { FastifyInstance, FastifySchema } from 'fastify';
import { z } from 'zod';
import { oauthConfigured } from '../modules/oauth/provider.js';
import {
    SUBJECTS,
    abandonResponseSchema,
    activeSessionsResponseSchema,
    answerResponseSchema,
    answerSchema,
    badgeListResponseSchema,
    completeResponseSchema,
    completeSessionSchema,
    configFlagsResponseSchema,
    createSessionResponseSchema,
    createSessionSchema,
    dailyResponseSchema,
    emptyBodySchema,
    errorResponseSchema,
    exerciseCodeParamsSchema,
    exerciseDetailResponseSchema,
    exerciseListQuerySchema,
    exerciseListResponseSchema,
    exerciseTtsQuerySchema,
    exerciseTtsResponseSchema,
    exportQuerySchema,
    exportResponseSchema,
    healthResponseSchema,
    progressItemSchema,
    progressListResponseSchema,
    progressSyncResponseSchema,
    progressSyncSchema,
    questionsQuerySchema,
    questionsResponseSchema,
    rankingMeQuerySchema,
    rankingMeResponseSchema,
    rankingQuerySchema,
    rankingReportResponseSchema,
    rankingReportSchema,
    rankingResponseSchema,
    readyResponseSchema,
    sessionIdParamsSchema,
    statsResponseSchema,
    stopResponseSchema,
    trainingLevelResponseSchema,
    trainingLevelSchema,
} from '@ludoskul/shared';

/** Schéma de réponse (forme produite par le serveur). */
function json(schema: z.ZodType): unknown {
    return z.toJSONSchema(schema, { target: 'openapi-3.0', unrepresentable: 'any' });
}

/** Retire les `default` (appliqués par zod dans le handler ; AJV strict les refuse dans oneOf/anyOf). */
function withoutDefaults(node: unknown): unknown {
    if (Array.isArray(node)) return node.map(withoutDefaults);
    if (node && typeof node === 'object') {
        const out: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(node)) if (k !== 'default') out[k] = withoutDefaults(v);
        return out;
    }
    return node;
}

/** Schéma d'entrée (champs avec défaut = optionnels côté client). */
function input(schema: z.ZodType): unknown {
    return withoutDefaults(z.toJSONSchema(schema, { target: 'openapi-3.0', io: 'input', unrepresentable: 'any' }));
}

function err(...codes: number[]): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    for (const c of codes) out[String(c)] = { description: `Erreur ${c}`, content: { 'application/json': { schema: json(errorResponseSchema) } } };
    return out;
}

function ok(code: number, description: string, schema: z.ZodType, errors: number[] = []): Record<string, unknown> {
    return { [String(code)]: { description, content: { 'application/json': { schema: json(schema) } } }, ...err(...errors) };
}

const AUTH = [401, 429];
const sessionParams = input(sessionIdParamsSchema);
const codeParams = input(exerciseCodeParamsSchema);

/** Schémas OpenAPI jeu/classement/progression (17-§1 : request + response typés). */
export const openApiSchemas: Record<string, FastifySchema> = {
    health: { response: ok(200, 'Santé OK', healthResponseSchema) },
    ready: {
        response: {
            200: { description: 'Prêt (Postgres joignable ; Redis signalé)', content: { 'application/json': { schema: json(readyResponseSchema) } } },
            503: { description: 'Pas prêt (Postgres injoignable)', content: { 'application/json': { schema: json(readyResponseSchema) } } },
        },
    },
    exerciseList: { querystring: input(exerciseListQuerySchema), response: ok(200, 'Catalogue (44 exercices)', exerciseListResponseSchema, [400, 429]) },
    exerciseDetail: { params: codeParams, response: ok(200, 'Détail exercice + aide', exerciseDetailResponseSchema, [404, 429]) },
    exerciseTts: { params: codeParams, querystring: input(exerciseTtsQuerySchema), response: ok(200, 'Manifeste TTS', exerciseTtsResponseSchema, [400, 404, 429]) },
    badgeList: { response: ok(200, 'Badges (earned si Bearer valide)', badgeListResponseSchema, [429]) },
    createSession: {
        body: input(createSessionSchema),
        response: ok(201, 'Session créée', createSessionResponseSchema, [400, ...AUTH, 409, 422, 503]),
    },
    activeSessions: { response: ok(200, 'Sessions actives', activeSessionsResponseSchema, AUTH) },
    questions: {
        params: sessionParams,
        querystring: input(questionsQuerySchema),
        response: ok(200, 'Questions sans réponses', questionsResponseSchema, [400, ...AUTH, 404, 409]),
    },
    trainingLevel: {
        params: sessionParams,
        body: input(trainingLevelSchema),
        response: ok(200, 'Niveau training', trainingLevelResponseSchema, [400, ...AUTH, 404, 409]),
    },
    answers: {
        params: sessionParams,
        body: input(answerSchema),
        response: ok(200, 'Réponse validée (bonne réponse + explication)', answerResponseSchema, [400, ...AUTH, 404, 409, 422]),
    },
    complete: {
        params: sessionParams,
        body: input(completeSessionSchema),
        response: ok(200, 'Session arcade terminée', completeResponseSchema, [400, ...AUTH, 404, 409]),
    },
    stop: { params: sessionParams, body: input(emptyBodySchema), response: ok(200, 'Session training arrêtée', stopResponseSchema, [400, ...AUTH, 404, 409]) },
    abandon: { params: sessionParams, body: input(emptyBodySchema), response: ok(200, 'Session abandonnée', abandonResponseSchema, [400, ...AUTH, 404, 409]) },
    progressList: { response: ok(200, 'Progression 2 volets', progressListResponseSchema, AUTH) },
    progressOne: { params: codeParams, response: ok(200, 'Progression d’un exercice', progressItemSchema, [...AUTH, 404]) },
    stats: { response: ok(200, 'Statistiques', statsResponseSchema, AUTH) },
    progressSync: { body: input(progressSyncSchema), response: ok(200, 'Fusion locale/cloud', progressSyncResponseSchema, [400, ...AUTH]) },
    daily: { response: ok(200, 'Défi du jour', dailyResponseSchema, AUTH) },
    exportData: { querystring: input(exportQuerySchema), response: ok(200, 'Export RGPD complet', exportResponseSchema, [400, ...AUTH, 404]) },
    ranking: {
        params: codeParams,
        querystring: input(rankingQuerySchema),
        response: ok(200, 'Top public (arcade)', rankingResponseSchema, [400, 404, 429]),
    },
    rankingMe: {
        params: codeParams,
        querystring: input(rankingMeQuerySchema),
        response: ok(200, 'Mon rang ± 3', rankingMeResponseSchema, [400, ...AUTH, 404]),
    },
    rankingReport: {
        params: codeParams,
        body: input(rankingReportSchema),
        response: ok(202, 'Signalement reçu', rankingReportResponseSchema, [400, ...AUTH, 404]),
    },
    configFlags: { response: ok(200, 'Flags publics', configFlagsResponseSchema, [429]) },
};

const FLAGS_TTL_MS = 60_000;

export async function configRoutes(app: FastifyInstance): Promise<void> {
    let cache: { at: number; value: z.infer<typeof configFlagsResponseSchema> } | null = null;
    // Kill-switch par variable d'environnement (`FLAG_<NOM>=0`), cache 60 s (BE-7.4).
    const flag = (name: string, fallback = true): boolean => {
        const v = process.env[`FLAG_${name}`];
        return v === undefined ? fallback : v === '1' || v === 'true';
    };
    app.get('/api/config/flags', { schema: openApiSchemas.configFlags }, async (_req, reply) => {
        if (!cache || Date.now() - cache.at > FLAGS_TTL_MS) {
            cache = {
                at: Date.now(),
                value: {
                    // Décision produit 2026-12-16 : tout le catalogue est actif (le pilote 6 n'est plus un filtre).
                    pilote6: flag('PILOTE6', false),
                    allExercises: true,
                    subjects: SUBJECTS.map((s) => s.code),
                    daily: flag('DAILY'),
                    providers: {
                        // Revue M2 : bouton masqué tant que le fournisseur n'est pas réellement configuré.
                        google: flag('PROVIDER_GOOGLE') && oauthConfigured('google'),
                        apple: flag('PROVIDER_APPLE') && oauthConfigured('apple'),
                        email: flag('PROVIDER_EMAIL'),
                        phone: flag('PROVIDER_PHONE'),
                        guest: flag('PROVIDER_GUEST'),
                    },
                    tts: flag('TTS'),
                    ranking: flag('RANKING'),
                    maintenance: flag('MAINTENANCE', false),
                },
            };
        }
        void reply.header('cache-control', 'public, max-age=60');
        return cache.value;
    });
}
