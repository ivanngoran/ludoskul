import type { ExerciseCategory, ExerciseCode, ExerciseHelp, OptionsKind, QuestionAsset, SessionMode, Subject } from '@ludoskul/shared/catalog';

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
}

export interface OtpSent {
    sent: boolean;
    channel?: string;
    expiresIn: number;
    resendIn: number;
}

export interface ConfigFlags {
    pilote6?: boolean;
    providers?: Partial<Record<'google' | 'apple' | 'email' | 'phone' | 'guest', boolean>>;
    tts?: boolean;
    ranking?: boolean;
    maintenance?: boolean;
}

export interface ExerciseListItem {
    code: ExerciseCode;
    name: string;
    description?: string;
    subject?: Subject;
    category: ExerciseCategory;
    icon: string;
    color: string;
    order: number;
    isActive?: boolean;
    bestScoreArcade?: number;
    maxLevelArcade?: number;
    trainingQuestions?: number;
}

export interface ExerciseDetail {
    code: ExerciseCode;
    name: string;
    description: string;
    levels?: number;
    questionsPerLevel?: number;
    timeLimits?: Record<string, number | string>;
    help?: Partial<ExerciseHelp> | Record<string, unknown> | null;
}

export interface CreateSessionResponse {
    sessionId: string;
    mode: SessionMode;
    exerciseCode?: ExerciseCode;
    seedBase?: string;
    startLevel?: number;
    level?: number;
    blockIndex?: number;
    serverTime?: string;
}

export interface ActiveSession {
    id: string;
    exerciseCode: ExerciseCode;
    mode: SessionMode;
    level: number;
    blockIndex: number;
    score: number;
    streak: number;
    lives: number;
    correct: number;
    total: number;
}

export interface QuestionDto {
    index: number;
    hash: string;
    prompt: string;
    options: string[];
    asset: QuestionAsset | null;
    optionsKind?: OptionsKind;
}

export interface QuestionsResponse {
    mode: SessionMode;
    level: number;
    blockIndex?: number;
    timeLimit: number;
    indicative?: boolean;
    seed?: string;
    lives?: number;
    questions: QuestionDto[];
}

export interface AnswerResponse {
    mode: SessionMode;
    correct: boolean;
    points?: number;
    streak?: number;
    lives?: number;
    score?: number;
    trainingPoints?: number;
    streakLocal?: number;
    tip?: string;
    correctAnswer?: string;
    explanation?: string;
}

export interface CompleteResponse {
    mode: 'ARCADE';
    score: number;
    correct: number;
    total: number;
    accuracy: number;
    timeSpent?: number;
    xpGained: number;
    badges: string[];
    ranking: { exerciseCode?: string; weekRank?: number; weekScore?: number; delta?: number } | null;
}

export interface StopResponse {
    mode: 'TRAINING';
    questions: number;
    accuracy: number;
    trainingScore: number;
    xpGained: number;
    badges: string[];
}

export interface RankingEntry {
    rank: number;
    userId?: string;
    pseudo: string;
    avatarId?: string;
    country?: string | null;
    score: number;
    accuracy: number;
    timeSpent?: number;
}

export interface RankingMe {
    rank: number;
    score: number;
    accuracy?: number;
    delta?: number;
}

export interface RankingResponse {
    exerciseCode: string;
    weekStart?: string;
    entries: RankingEntry[];
    nextCursor?: string | null;
    me: RankingMe | null;
}

export interface RankingAroundResponse {
    rank: number | null;
    score?: number;
    around: RankingEntry[];
}

export interface ProgressItem {
    exerciseCode: ExerciseCode;
    bestScoreArcade?: number;
    bestAccuracyArcade?: number;
    maxLevelArcade?: number;
    totalSessionsArcade?: number;
    trainingQuestions?: number;
    trainingAccuracy?: number;
    trainingLevelsPracticed?: number[];
    lastPlayed?: string | null;
}

export interface StatsResponse {
    totals: {
        sessionsArcade?: number;
        questionsTraining?: number;
        xp?: number;
        avgAccuracyArcade?: number;
        avgAccuracyTraining?: number;
        streakDays?: number;
    };
    byExercise?: Array<{ code: string; avgScoreArcade?: number; avgAccuracyTraining?: number }>;
}

export interface BadgeItem {
    code: string;
    name: string;
    description?: string;
    xpBonus?: number;
    icon?: string;
    requires?: string[];
    earned: boolean;
    earnedAt: string | null;
}

export interface DailyChallenge {
    date: string;
    exerciseCode: ExerciseCode;
    level: number;
    goal: number;
    progress: number;
    done: boolean;
    rewardXp: number;
    streakDays: number;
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

export interface SyncResponse {
    merged?: boolean;
    conflicts?: Array<{ scope: string; resolution: 'server' | 'merge' }>;
}
