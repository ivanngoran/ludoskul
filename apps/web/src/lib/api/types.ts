import type { OptionsKind, QuestionAsset } from '@ludoskul/shared/catalog';
import type {
    abandonResponseSchema,
    answeredItemSchema,
    answerArcadeResponseSchema,
    answerSchema,
    answerTrainingResponseSchema,
    badgeItemSchema,
    completeResponseSchema,
    createSessionResponseSchema,
    dailyResponseSchema,
    exerciseDetailResponseSchema,
    exerciseListItemSchema,
    ProgressSyncV1,
    progressItemSchema,
    progressSyncResponseSchema,
    questionsResponseSchema,
    rankingEntrySchema,
    rankingMeResponseSchema,
    rankingMeSchema,
    rankingPeriodSchema,
    rankingReportSchema,
    rankingResponseSchema,
    sessionStateSchema,
    statsResponseSchema,
    stopResponseSchema,
    trainingLevelResponseSchema,
} from '@ludoskul/shared';

/** Types des réponses API (contrats 08/08b/16 + compléments du 2026-12-16). Champs optionnels = tolérance. */

export interface AuthUser {
    id: string;
    pseudo: string;
    email?: string | null;
    avatarId?: string;
    country?: string | null;
    xp?: number;
    level?: number;
    theme?: string;
    accessibility?: unknown;
    guest?: boolean;
    rankingPublic?: boolean;
    isChild?: boolean;
    providers?: string[];
    devices?: number;
}

export interface SessionTokens {
    user: AuthUser;
    accessToken: string;
    refreshExpiresAt: string;
    /** Inscription : l'adresse avait déjà un compte, on s'y est connecté (mot de passe inchangé). */
    alreadyRegistered?: boolean;
}

export interface OtpSent {
    sent: boolean;
    channel?: string;
    verify?: 'email';
    expiresIn: number;
    resendIn: number;
}

export interface ConfigFlags {
    /** Historique : vaut false depuis le 2026-12-16 (tout le catalogue est ouvert) — ne masque rien. */
    pilote6?: boolean;
    allExercises?: boolean;
    subjects?: string[];
    daily?: boolean;
    providers?: Partial<Record<'google' | 'apple' | 'email' | 'phone' | 'guest', boolean>>;
    tts?: boolean;
    ranking?: boolean;
    maintenance?: boolean;
}

/**
 * Contrats jeu / classement / progression : types DÉRIVÉS des schémas zod de `@ludoskul/shared`
 * (`validators/game.ts`, qui fait foi). Import de types uniquement : effacé à la compilation, il ne pèse rien
 * dans le bundle (le code front importe `@ludoskul/shared/catalog`).
 */
type Out<S extends { _output: unknown }> = S['_output'];

export type ExerciseListItem = Out<typeof exerciseListItemSchema>;
export type ExerciseDetail = Out<typeof exerciseDetailResponseSchema>;
export type SessionState = Out<typeof sessionStateSchema>;
export type CreateSessionResponse = Out<typeof createSessionResponseSchema>;
/** Session non terminée (`GET /api/sessions/active`). */
export type ActiveSession = SessionState;
export type AnsweredItem = Out<typeof answeredItemSchema>;
export type QuestionsResponse = Omit<Out<typeof questionsResponseSchema>, 'questions'> & { questions: QuestionDto[] };
export type TrainingLevelResponse = Out<typeof trainingLevelResponseSchema>;
export type AnswerArcadeResponse = Out<typeof answerArcadeResponseSchema>;
export type AnswerTrainingResponse = Out<typeof answerTrainingResponseSchema>;
export type AnswerResponse = AnswerArcadeResponse | AnswerTrainingResponse;
/** Corps de `POST /answers` : `chosen` absent quand le chrono est écoulé (`timedOut: true`). */
export type AnswerBody = Out<typeof answerSchema>;
export type CompleteResponse = Out<typeof completeResponseSchema>;
export type StopResponse = Out<typeof stopResponseSchema>;
export type AbandonResponse = Out<typeof abandonResponseSchema>;

export type RankingPeriod = Out<typeof rankingPeriodSchema>;
export type RankingEntry = Out<typeof rankingEntrySchema>;
export type RankingMe = Out<typeof rankingMeSchema>;
export type RankingResponse = Out<typeof rankingResponseSchema>;
export type RankingMeResponse = Out<typeof rankingMeResponseSchema>;
export type RankingReportBody = Out<typeof rankingReportSchema>;

export type ProgressItem = Out<typeof progressItemSchema>;
export type StatsResponse = Out<typeof statsResponseSchema>;
export type BadgeItem = Out<typeof badgeItemSchema>;
export type DailyChallenge = Out<typeof dailyResponseSchema>;
/** Corps de `PUT /api/progress/sync` (format `ludo:v1`, objets stricts). */
export type SyncBody = ProgressSyncV1;
export type SyncResponse = Out<typeof progressSyncResponseSchema>;

/** Question telle qu'envoyée par le serveur (jamais la bonne réponse avant envoi, 08-§3). */
export interface QuestionDto {
    index: number;
    hash: string;
    prompt: string;
    options: string[];
    asset: QuestionAsset | null;
    optionsKind?: OptionsKind;
}

export interface Identity {
    provider: string;
    emailLower?: string | null;
    phoneMasked?: string | null;
    lastUsedAt?: string;
    createdAt?: string;
}

export interface Device {
    id: string;
    label: string;
    lastSeenAt?: string;
    createdAt?: string;
    current?: boolean;
}

export interface Child {
    id: string;
    pseudo: string;
    birthYear?: number | null;
    xp?: number;
    level?: number;
    rankingPublic?: boolean;
    progress?: unknown[];
}
