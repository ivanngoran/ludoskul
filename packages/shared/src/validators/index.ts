import { z } from 'zod';

export * from './auth.js';
export * from './game.js';
export * from './pseudo.js';

export const cuidSchema = z.string().min(1).max(64);

export const errorResponseSchema = z.object({
    error: z.object({
        code: z.string(),
        message: z.string(),
        details: z.unknown().optional(),
    }),
});

// Schémas réponse opposables 08/08b (17-§1 : toute route a un schéma Zod request+response).
export const healthResponseSchema = z.object({
    ok: z.literal(true),
    at: z.string(),
});

/** /ready : état réel Postgres + Redis, sans détail d'erreur (10-§2). */
export const readyResponseSchema = z.object({
    ok: z.boolean(),
    db: z.enum(['up', 'down']),
    redis: z.enum(['up', 'down']),
});

export const configFlagsResponseSchema = z.object({
    /** Historique (13-§A) : false depuis la décision M — tout le catalogue est actif. */
    pilote6: z.boolean(),
    allExercises: z.boolean(),
    subjects: z.array(z.string()),
    daily: z.boolean(),
    providers: z.object({
        google: z.boolean(),
        apple: z.boolean(),
        email: z.boolean(),
        phone: z.boolean(),
        guest: z.boolean(),
    }),
    tts: z.boolean(),
    ranking: z.boolean(),
    maintenance: z.boolean(),
});
