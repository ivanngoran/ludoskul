import { z } from 'zod';
import { exerciseCodeSchema, sessionModeSchema, subjectSchema, exerciseCategorySchema } from '../types/index.js';

/**
 * Contrats jeu (08-§3/§4/§5, 08b-§5, 09) : requêtes STRICTES (champ inconnu refusé, 10-§2)
 * et réponses typées (OpenAPI générée, 17-§1). Les réponses ne contiennent JAMAIS la bonne
 * réponse d'une question non encore répondue.
 */

const level = z.number().int().min(1).max(15);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date YYYY-MM-DD attendue');
const isoDateTime = z.string().datetime({ offset: true });

/** inputMode accepté par la validation ; `keyboard` est refusé 422 KEYBOARD_NOT_ALLOWED en route (10-§1). */
export const gameInputModeSchema = z.enum(['mouse', 'touch', 'keyboard']);

// ---------------------------------------------------------------- Sessions

export const createSessionSchema = z.strictObject({
    exerciseCode: exerciseCodeSchema,
    mode: sessionModeSchema,
    /** Training : niveau choisi (défaut 1). Arcade : ignoré si absent, doit valoir 1 sinon. */
    level: level.optional(),
    inputMode: gameInputModeSchema,
});

export const sessionIdParamsSchema = z.strictObject({
    id: z.string().min(1).max(64),
});

export const sessionStateSchema = z.object({
    id: z.string(),
    exerciseCode: exerciseCodeSchema,
    mode: sessionModeSchema,
    level: z.number().int(),
    blockIndex: z.number().int(),
    /** Prochaine question à jouer (0-2) dans le niveau/bloc courant. */
    nextIndex: z.number().int(),
    score: z.number().int(),
    trainingScore: z.number().int(),
    streak: z.number().int(),
    lives: z.number().int(),
    correct: z.number().int(),
    total: z.number().int(),
    levelsCleared: z.number().int(),
    /** Arcade : 15 niveaux réussis, en attente de `complete`. */
    awaitingComplete: z.boolean(),
    createdAt: z.string(),
});

export const createSessionResponseSchema = sessionStateSchema.extend({
    sessionId: z.string(),
    startLevel: level,
    timeLimit: z.number().int(),
    serverTime: z.string(),
});

export const activeSessionsResponseSchema = z.object({
    sessions: z.array(sessionStateSchema),
});

export const questionsQuerySchema = z.strictObject({
    level: z.coerce.number().int().min(1).max(15).optional(),
    block: z.coerce.number().int().min(0).max(100000).optional(),
});

export const questionItemSchema = z.object({
    index: z.number().int(),
    hash: z.string(),
    prompt: z.string(),
    options: z.array(z.string()).length(4),
    // Illustration structurée (QuestionAsset), rendue en SVG côté front ; jamais de HTML brut.
    asset: z.object({ type: z.string() }).passthrough().nullable(),
    optionsKind: z.enum(['text', 'shape2d', 'shape3d', 'emoji']).optional(),
});

/** Question déjà répondue (reprise) : la correction n'est révélée qu'APRÈS la réponse. */
export const answeredItemSchema = z.object({
    index: z.number().int(),
    correct: z.boolean(),
    timedOut: z.boolean(),
    chosen: z.string().nullable(),
    correctAnswer: z.string(),
    explanation: z.string().nullable(),
});

export const questionsResponseSchema = z.object({
    mode: sessionModeSchema,
    level,
    blockIndex: z.number().int(),
    timeLimit: z.number().int(),
    indicative: z.boolean(),
    /** Empreinte opaque du bloc (le seed réel reste serveur : anti-triche 09-§4). */
    seed: z.string(),
    lives: z.number().int(),
    nextIndex: z.number().int(),
    answered: z.array(answeredItemSchema),
    questions: z.array(questionItemSchema).length(3),
    serverTime: z.string(),
});

export const trainingLevelSchema = z.strictObject({
    level,
});

export const trainingLevelResponseSchema = z.object({
    level,
    blockIndex: z.number().int(),
    seed: z.string(),
});

export const answerSchema = z
    .strictObject({
        level,
        blockIndex: z.number().int().min(0).max(100000).optional(),
        index: z.number().int().min(0).max(2),
        questionHash: z.string().min(1).max(64),
        /** Proposition cliquée (doit être l'une des 4). Absente si `timedOut`. */
        chosen: z.string().min(1).max(200).optional(),
        /** Chrono écoulé (arcade) : compte comme incorrect, -1 vie. */
        timedOut: z.boolean().optional(),
        timeMs: z.number().int().min(0).max(3_600_000),
        inputMode: gameInputModeSchema,
    })
    .superRefine((v, ctx) => {
        if (!v.timedOut && v.chosen === undefined) {
            ctx.addIssue({ code: 'custom', message: 'chosen requis (ou timedOut)', path: ['chosen'] });
        }
    });

export const answerArcadeResponseSchema = z.object({
    mode: z.literal('ARCADE'),
    correct: z.boolean(),
    timedOut: z.boolean(),
    points: z.number().int(),
    streak: z.number().int(),
    lives: z.number().int(),
    score: z.number().int(),
    level,
    index: z.number().int(),
    correctAnswer: z.string(),
    explanation: z.string().nullable(),
    fast: z.boolean(),
    levelCompleted: z.boolean(),
    levelBonus: z.number().int(),
    nextLevel: z.number().int().nullable(),
    /** 0 vie : niveau échoué, à réessayer (nouvelle tentative, vies remises à 3, score conservé — 07-§4). */
    levelFailed: z.boolean(),
    /** Tentative à jouer ensuite sur le niveau courant (0 = première). */
    attempt: z.number().int(),
    /** 15/15 réussis : appeler `complete`. */
    finished: z.boolean(),
    badges: z.array(z.string()),
});

export const answerTrainingResponseSchema = z.object({
    mode: z.literal('TRAINING'),
    correct: z.boolean(),
    trainingPoints: z.number().int(),
    trainingScore: z.number().int(),
    streakLocal: z.number().int(),
    tip: z.string(),
    level,
    index: z.number().int(),
    correctAnswer: z.string(),
    explanation: z.string().nullable(),
    fast: z.boolean(),
    blockIndex: z.number().int(),
    blockCompleted: z.boolean(),
    blockAccuracy: z.number().nullable(),
    nextBlockIndex: z.number().int(),
    badges: z.array(z.string()),
});

export const answerResponseSchema = z.union([answerArcadeResponseSchema, answerTrainingResponseSchema]);

export const completeSessionSchema = z.strictObject({
    assisted: z.boolean().default(false),
});

export const emptyBodySchema = z.strictObject({});

export const rankingSummarySchema = z.object({
    exerciseCode: exerciseCodeSchema,
    weekStart: z.string(),
    weekRank: z.number().int(),
    weekScore: z.number().int(),
    public: z.boolean(),
});

export const completeResponseSchema = z.object({
    mode: z.literal('ARCADE'),
    score: z.number().int(),
    correct: z.number().int(),
    total: z.number().int(),
    accuracy: z.number(),
    timeSpent: z.number(),
    xpGained: z.number().int(),
    playerLevel: z.number().int(),
    badges: z.array(z.string()),
    /** Partie signalée par les heuristiques anti-triche 09-§4 : hors classement le temps d'une vérification. */
    underReview: z.boolean(),
    ranking: rankingSummarySchema.nullable(),
});

export const stopResponseSchema = z.object({
    mode: z.literal('TRAINING'),
    questions: z.number().int(),
    correct: z.number().int(),
    accuracy: z.number(),
    trainingScore: z.number().int(),
    xpGained: z.number().int(),
    playerLevel: z.number().int(),
    badges: z.array(z.string()),
});

export const abandonResponseSchema = z.object({
    mode: sessionModeSchema,
    maxLevel: level,
    saved: z.literal(true),
    xpGained: z.number().int(),
    badges: z.array(z.string()),
});

// ---------------------------------------------------------------- Catalogue

export const exerciseListQuerySchema = z.strictObject({
    includeInactive: z.enum(['0', '1']).optional(),
    subject: subjectSchema.optional(),
});

export const exerciseCodeParamsSchema = z.strictObject({
    code: z.string().min(1).max(32),
});

export const exerciseListItemSchema = z.object({
    code: exerciseCodeSchema,
    name: z.string(),
    description: z.string(),
    subject: subjectSchema,
    category: exerciseCategorySchema,
    icon: z.string(),
    color: z.string(),
    order: z.number().int(),
    isActive: z.boolean(),
    /** Générateur disponible côté serveur (sinon 503 EXERCISE_UNAVAILABLE à la création de session). */
    available: z.boolean(),
    bestScoreArcade: z.number().int(),
    maxLevelArcade: z.number().int(),
    trainingQuestions: z.number().int(),
});

export const exerciseListResponseSchema = z.object({
    exercises: z.array(exerciseListItemSchema),
});

export const exerciseHelpSchema = z.object({
    rule: z.string(),
    examples: z.array(z.string()),
    tip: z.string().optional(),
});

export const exerciseDetailResponseSchema = z.object({
    code: exerciseCodeSchema,
    name: z.string(),
    description: z.string(),
    subject: subjectSchema,
    category: exerciseCategorySchema,
    icon: z.string(),
    color: z.string(),
    available: z.boolean(),
    levels: z.literal(15),
    questionsPerLevel: z.literal(3),
    modes: z.tuple([z.literal('TRAINING'), z.literal('ARCADE')]),
    timeLimits: z.object({
        '1-3': z.literal(10),
        '4-6': z.literal(8),
        '7-10': z.literal(6),
        '11-15': z.literal(5),
        training: z.literal('indicatif'),
    }),
    timeLimitForLevel: z.number().int(),
    help: exerciseHelpSchema.nullable(),
});

export const exerciseTtsQuerySchema = z.strictObject({
    level: z.coerce.number().int().min(1).max(15).optional(),
    index: z.coerce.number().int().min(0).max(2).optional(),
});

export const exerciseTtsResponseSchema = z.object({
    audioSrc: z.string(),
    fallbackTTS: z.literal(true),
});

// ---------------------------------------------------------------- Badges / progression

export const badgeItemSchema = z.object({
    code: z.string(),
    name: z.string(),
    description: z.string(),
    xpBonus: z.number().int(),
    icon: z.string(),
    requires: z.array(z.string()).optional(),
    earned: z.boolean(),
    earnedAt: z.string().nullable(),
});

export const badgeListResponseSchema = z.object({
    badges: z.array(badgeItemSchema),
});

export const progressItemSchema = z.object({
    exerciseCode: exerciseCodeSchema,
    bestScoreArcade: z.number().int(),
    bestAccuracyArcade: z.number(),
    maxLevelArcade: z.number().int(),
    totalSessionsArcade: z.number().int(),
    trainingQuestions: z.number().int(),
    trainingAccuracy: z.number(),
    trainingLevelsPracticed: z.array(z.number().int()),
    lastPlayed: z.string().nullable(),
    lastTrainingAt: z.string().nullable(),
});

export const progressListResponseSchema = z.object({
    progress: z.array(progressItemSchema),
});

export const statsResponseSchema = z.object({
    totals: z.object({
        sessionsArcade: z.number().int(),
        completedArcade: z.number().int(),
        questionsTraining: z.number().int(),
        xp: z.number().int(),
        level: z.number().int(),
        avgAccuracyArcade: z.number(),
        avgAccuracyTraining: z.number(),
        streakDays: z.number().int(),
        badges: z.number().int(),
    }),
    byExercise: z.array(
        z.object({
            code: exerciseCodeSchema,
            sessionsArcade: z.number().int(),
            avgScoreArcade: z.number(),
            bestScoreArcade: z.number().int(),
            trainingQuestions: z.number().int(),
            avgAccuracyTraining: z.number(),
        }),
    ),
    lastSessions: z.array(
        z.object({
            id: z.string(),
            exerciseCode: exerciseCodeSchema,
            mode: sessionModeSchema,
            score: z.number().int(),
            trainingScore: z.number().int(),
            correct: z.number().int(),
            total: z.number().int(),
            accuracy: z.number(),
            maxLevel: z.number().int(),
            completed: z.boolean(),
            stopped: z.boolean(),
            abandoned: z.boolean(),
            assisted: z.boolean(),
            createdAt: z.string(),
            finishedAt: z.string().nullable(),
        }),
    ),
});

// ---------------------------------------------------------------- Sync (08b-§5)

const syncProgressItemV1 = z.strictObject({
    exerciseCode: exerciseCodeSchema,
    bestScoreArcade: z.number().int().min(0).max(1_000_000).optional(),
    maxLevelArcade: z.number().int().min(0).max(15).optional(),
    totalSessionsArcade: z.number().int().min(0).max(1_000_000).optional(),
    trainingQuestions: z.number().int().min(0).max(10_000_000).optional(),
    trainingAccuracy: z.number().min(0).max(100).optional(),
    trainingLevelsPracticed: z.array(level).max(15).optional(),
    lastTrainingAt: isoDateTime.optional(),
});

const syncPrefsSchema = z.strictObject({
    /** Nom de thème libre (thèmes du front `packages/ui`, comme `PATCH /api/auth/me`). */
    theme: z.string().min(1).max(32).optional(),
    accessibility: z
        .strictObject({
            contrast: z.boolean().optional(),
            dyslexiaFont: z.boolean().optional(),
            reducedMotion: z.boolean().optional(),
            soundOn: z.boolean().optional(),
            fontScale: z.number().min(0.75).max(2).optional(),
        })
        .optional(),
    updatedAt: isoDateTime,
});

const syncCountersSchema = z.strictObject({
    helpOpens: z.number().int().min(0).max(1_000_000).optional(),
    ttsPlays: z.number().int().min(0).max(1_000_000).optional(),
});

const syncV1Schema = z.strictObject({
    version: z.literal('ludo:v1'),
    at: isoDateTime,
    clientProgress: z.array(syncProgressItemV1).max(64).default([]),
    clientPrefs: syncPrefsSchema.optional(),
    counters: syncCountersSchema.optional(),
});

/** Format local historique `ludo:v0` : progression indexée par code, migrée en v1 côté serveur. */
const syncV0Schema = z.strictObject({
    version: z.literal('ludo:v0'),
    at: isoDateTime,
    clientProgress: z
        .partialRecord(
            exerciseCodeSchema,
            z.strictObject({
                best: z.number().int().min(0).max(1_000_000).optional(),
                maxLevel: z.number().int().min(0).max(15).optional(),
                trainingCount: z.number().int().min(0).max(10_000_000).optional(),
                levels: z.array(level).max(15).optional(),
            }),
        )
        .default({}),
});

export const progressSyncSchema = z.discriminatedUnion('version', [syncV1Schema, syncV0Schema]);
export type ProgressSyncInput = z.infer<typeof progressSyncSchema>;
export type ProgressSyncV1 = z.infer<typeof syncV1Schema>;

/** Migration locale v0 → v1 (08b-§5 : stockage `ludo:v1` versionné + migration auto). */
export function migrateSyncPayload(input: ProgressSyncInput): ProgressSyncV1 {
    if (input.version === 'ludo:v1') return input;
    const clientProgress = Object.entries(input.clientProgress).map(([code, v]) => ({
        exerciseCode: exerciseCodeSchema.parse(code),
        bestScoreArcade: v.best,
        maxLevelArcade: v.maxLevel,
        trainingQuestions: v.trainingCount,
        trainingLevelsPracticed: v.levels,
    }));
    return { version: 'ludo:v1', at: input.at, clientProgress };
}

export const syncConflictSchema = z.object({
    scope: z.enum(['arcade', 'training', 'prefs', 'counters']),
    exerciseCode: exerciseCodeSchema.optional(),
    resolution: z.enum(['server', 'merge']),
});

export const progressSyncResponseSchema = z.object({
    merged: z.object({
        progress: z.array(progressItemSchema),
        prefs: z.object({
            theme: z.string(),
            accessibility: z.record(z.string(), z.unknown()),
            updatedAt: z.string().nullable(),
        }),
        counters: z.object({ helpOpens: z.number().int(), ttsPlays: z.number().int() }),
    }),
    conflicts: z.array(syncConflictSchema),
    badges: z.array(z.string()),
});

// ---------------------------------------------------------------- Défi du jour

export const dailyResponseSchema = z.object({
    date: isoDate,
    exerciseCode: exerciseCodeSchema,
    level,
    goal: z.number().int(),
    progress: z.number().int(),
    done: z.boolean(),
    rewardXp: z.number().int(),
    /** Bonus déjà crédité aujourd'hui. */
    rewarded: z.boolean(),
    streakDays: z.number().int(),
});

// ---------------------------------------------------------------- Classement (09)

export const rankingPeriodSchema = z.enum(['week', 'month', 'all']);

export const rankingQuerySchema = z.strictObject({
    period: rankingPeriodSchema.default('week'),
    limit: z.coerce.number().int().min(1).max(100).default(100),
    cursor: z.string().min(1).max(512).optional(),
    /** Archive : lundi UTC d'une semaine passée (lecture seule). */
    weekStart: isoDate.optional(),
});

export const rankingMeQuerySchema = z.strictObject({
    period: rankingPeriodSchema.default('week'),
    weekStart: isoDate.optional(),
});

export const rankingEntrySchema = z.object({
    rank: z.number().int(),
    pseudo: z.string(),
    avatarId: z.string(),
    country: z.string().nullable(),
    score: z.number().int(),
    accuracy: z.number(),
    timeSpent: z.number(),
    isMe: z.boolean(),
});

export const rankingMeSchema = z.object({
    rank: z.number().int(),
    score: z.number().int(),
    accuracy: z.number(),
    timeSpent: z.number(),
    /** false : enfant / profil privé — rang visible pour soi uniquement, absent du Top public. */
    public: z.boolean(),
    /** Progression vs semaine précédente (rang N-1 − rang N), null si inconnu. */
    delta: z.number().int().nullable(),
});

export const rankingResponseSchema = z.object({
    exerciseCode: exerciseCodeSchema,
    period: rankingPeriodSchema,
    weekStart: z.string().nullable(),
    entries: z.array(rankingEntrySchema),
    nextCursor: z.string().nullable(),
    me: rankingMeSchema.nullable(),
});

export const rankingMeResponseSchema = z.object({
    exerciseCode: exerciseCodeSchema,
    period: rankingPeriodSchema,
    weekStart: z.string().nullable(),
    me: rankingMeSchema.nullable(),
    around: z.array(rankingEntrySchema),
});

export const rankingReportSchema = z.strictObject({
    pseudo: z.string().min(3).max(16).regex(/^[A-Za-z0-9_-]+$/),
    reason: z.enum(['pseudo', 'score']),
    comment: z.string().max(280).optional(),
});

export const rankingReportResponseSchema = z.object({
    received: z.literal(true),
});

export const rankingSubscribeSchema = z.strictObject({
    exerciseCode: exerciseCodeSchema,
});

// ---------------------------------------------------------------- Export RGPD (BE-6.4)

const looseRecord = z.record(z.string(), z.unknown());

export const exportQuerySchema = z.strictObject({
    /** Parent : export du profil d'un de ses enfants. */
    childId: z.string().min(1).max(64).optional(),
});

export const exportResponseSchema = z.object({
    version: z.literal('ludoskul-export-v1'),
    exportedAt: z.string(),
    profile: looseRecord,
    identities: z.array(looseRecord),
    devices: z.array(looseRecord),
    family: z.array(looseRecord),
    sessions: z.array(looseRecord),
    progress: z.array(looseRecord),
    badges: z.array(looseRecord),
    rankings: z.array(looseRecord),
    dailyRewards: z.array(looseRecord),
});
