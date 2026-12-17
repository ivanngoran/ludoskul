import {
    hasLocalGenerator,
    timeLimitForLevel,
    trainingQuestionPoints,
    xpFromTrainingScore,
    type ExerciseCode,
    type GeneratedQuestion,
    type InputMode,
    type SessionMode,
} from '@ludoskul/shared/catalog';
import { ApiError } from '../lib/api/client.js';
import { endpoints } from '../lib/api/endpoints.js';
import type { ActiveSession, AnswerBody, AnswerResponse, CompleteResponse, QuestionDto, StopResponse } from '../lib/api/types.js';
import { messageFor } from '../lib/errors.js';

/** Question telle qu'affichée (jamais la bonne réponse avant envoi, 09-§4). */
export type GameQuestion = QuestionDto;

export interface QuestionBatch {
    /** Niveau et bloc réellement servis (arcade : `blockIndex` = tentative du niveau, 07-§4). */
    level: number;
    blockIndex: number;
    questions: GameQuestion[];
    timeLimitMs: number;
    lives: number;
    /** Première question non répondue du bloc (reprise après rechargement : sinon 409 ALREADY_ANSWERED). */
    nextIndex: number;
}

export interface AnswerOutcome {
    correct: boolean;
    /** Le serveur a compté la réponse comme « temps écoulé ». */
    timedOut: boolean;
    correctAnswer: string | null;
    explanation?: string;
    tip?: string;
    points: number;
    streak: number;
    lives?: number;
    score?: number;
    /** Badges gagnés avec cette réponse (petit toast). */
    badges: string[];
    // Arcade (07-§4)
    levelCompleted?: boolean;
    levelBonus?: number;
    nextLevel?: number | null;
    /** 0 vie : niveau échoué, à réessayer (score conservé, vies déjà remises à 3 côté serveur). */
    levelFailed?: boolean;
    /** Tentative à jouer ensuite sur le niveau courant. */
    attempt?: number;
    /** 15 niveaux réussis : appeler `complete`. */
    finished?: boolean;
    // Entraînement
    blockCompleted?: boolean;
    nextBlockIndex?: number;
    trainingScore?: number;
}

export interface StartResult {
    sessionId: string;
    level: number;
    blockIndex: number;
    resumed?: { score: number; streak: number; correct: number; total: number; lives: number };
    /** Arcade : 15 niveaux déjà réussis, il ne reste qu'à valider le score. */
    awaitingComplete?: boolean;
}

export interface AnswerInput {
    level: number;
    blockIndex: number;
    question: GameQuestion;
    /** Proposition cliquée ; `null` si le chrono est écoulé. */
    chosen: string | null;
    timedOut: boolean;
    timeMs: number;
    inputMode: InputMode;
}

/** Bilan d'entraînement (serveur, ou estimation locale hors ligne). */
export type TrainingResult = Omit<StopResponse, 'playerLevel'> & { playerLevel?: number };

/** Abstraction serveur / local : la boucle de jeu ne sait pas d'où viennent les questions. */
export interface GameBackend {
    readonly offline: boolean;
    start(p: { code: ExerciseCode; mode: SessionMode; level: number; inputMode: InputMode }): Promise<StartResult>;
    resume(session: ActiveSession): StartResult;
    /** Session active de cet exercice/mode (de préférence celle désignée par le 409 `activeSessionId`). */
    findActive(code: ExerciseCode, mode: SessionMode, preferId?: string): Promise<ActiveSession | null>;
    abandonActive(session: ActiveSession): Promise<void>;
    questions(p: { level: number; blockIndex: number }): Promise<QuestionBatch>;
    answer(p: AnswerInput): Promise<AnswerOutcome>;
    changeLevel(level: number): Promise<{ level: number; blockIndex: number }>;
    complete(): Promise<CompleteResponse>;
    stop(): Promise<TrainingResult>;
    abandon(): Promise<void>;
}

/** `activeSessionId` porté par les détails d'un 409 SESSION_ACTIVE (`{error:{code,message,details:{activeSessionId}}}`). */
export function activeSessionIdOf(e: unknown): string | undefined {
    if (!(e instanceof ApiError) || !e.details || typeof e.details !== 'object') return undefined;
    const id = (e.details as { activeSessionId?: unknown }).activeSessionId;
    return typeof id === 'string' && id ? id : undefined;
}

/** Motif d'un 422 ANSWER_REJECTED (`details.reason`). */
export function rejectReasonOf(e: unknown): string | undefined {
    if (!(e instanceof ApiError) || e.code !== 'ANSWER_REJECTED' || !e.details || typeof e.details !== 'object') return undefined;
    const r = (e.details as { reason?: unknown }).reason;
    return typeof r === 'string' ? r : undefined;
}

/** Réponse serveur → issue de jeu (arcade : vies/niveaux ; entraînement : blocs). */
export function outcomeFromResponse(res: AnswerResponse): AnswerOutcome {
    if (res.mode === 'ARCADE') {
        return {
            correct: res.correct,
            timedOut: res.timedOut,
            correctAnswer: res.correctAnswer,
            explanation: res.explanation ?? undefined,
            points: res.points,
            streak: res.streak,
            lives: res.lives,
            score: res.score,
            badges: res.badges,
            levelCompleted: res.levelCompleted,
            levelBonus: res.levelBonus,
            nextLevel: res.nextLevel,
            levelFailed: res.levelFailed,
            attempt: res.attempt,
            finished: res.finished,
        };
    }
    return {
        correct: res.correct,
        timedOut: false,
        correctAnswer: res.correctAnswer,
        explanation: res.explanation ?? undefined,
        tip: res.tip,
        points: res.trainingPoints,
        streak: res.streakLocal,
        badges: res.badges,
        blockCompleted: res.blockCompleted,
        nextBlockIndex: res.nextBlockIndex,
        trainingScore: res.trainingScore,
    };
}

export class ServerBackend implements GameBackend {
    readonly offline = false;
    private sessionId: string | null = null;
    private mode: SessionMode = 'TRAINING';

    async start(p: { code: ExerciseCode; mode: SessionMode; level: number; inputMode: InputMode }): Promise<StartResult> {
        this.mode = p.mode;
        const res = await endpoints.createSession({
            exerciseCode: p.code,
            mode: p.mode,
            level: p.mode === 'TRAINING' ? p.level : undefined,
            inputMode: p.inputMode,
        });
        this.sessionId = res.sessionId;
        return { sessionId: res.sessionId, level: res.level, blockIndex: res.blockIndex };
    }

    resume(s: ActiveSession): StartResult {
        this.sessionId = s.id;
        this.mode = s.mode;
        return {
            sessionId: s.id,
            level: s.level,
            blockIndex: s.blockIndex,
            resumed: { score: s.mode === 'ARCADE' ? s.score : s.trainingScore, streak: s.streak, correct: s.correct, total: s.total, lives: s.lives },
            awaitingComplete: s.awaitingComplete,
        };
    }

    async findActive(code: ExerciseCode, mode: SessionMode, preferId?: string): Promise<ActiveSession | null> {
        const { sessions } = await endpoints.activeSessions();
        return (preferId ? sessions.find((s) => s.id === preferId) : undefined) ?? sessions.find((s) => s.exerciseCode === code && s.mode === mode) ?? null;
    }

    async abandonActive(session: ActiveSession): Promise<void> {
        if (session.mode === 'TRAINING') await endpoints.stop(session.id);
        else await endpoints.abandon(session.id);
    }

    private id(): string {
        if (!this.sessionId) throw new ApiError(400, 'NO_SESSION', 'Aucune partie en cours.');
        return this.sessionId;
    }

    async questions(p: { level: number; blockIndex: number }): Promise<QuestionBatch> {
        // Arcade : pas de paramètre block, le serveur sert la tentative en cours (nouvelles questions après un échec).
        const res = await endpoints.questions(this.id(), p.level, this.mode === 'TRAINING' ? p.blockIndex : undefined);
        return {
            level: res.level,
            blockIndex: res.blockIndex,
            questions: res.questions,
            timeLimitMs: (res.timeLimit || timeLimitForLevel(res.level)) * 1000,
            lives: this.mode === 'ARCADE' ? res.lives : 3,
            nextIndex: res.nextIndex,
        };
    }

    async answer(p: AnswerInput): Promise<AnswerOutcome> {
        const base = {
            level: p.level,
            blockIndex: this.mode === 'TRAINING' ? p.blockIndex : undefined,
            index: p.question.index,
            questionHash: p.question.hash,
            timeMs: Math.max(0, Math.round(p.timeMs)),
            inputMode: p.inputMode,
        };
        // Chrono écoulé : `timedOut` SANS `chosen` (l'API refuse une proposition hors des 4).
        const body: AnswerBody = p.timedOut || p.chosen === null ? { ...base, timedOut: true } : { ...base, chosen: p.chosen };
        let res: AnswerResponse;
        try {
            res = await endpoints.answer(this.id(), body);
        } catch (e) {
            // Arcade : le serveur juge le délai dépassé (reprise après rechargement) → la question compte comme temps écoulé.
            if (this.mode !== 'ARCADE' || body.timedOut || rejectReasonOf(e) !== 'TIME_EXPIRED') throw e;
            res = await endpoints.answer(this.id(), { ...base, timeMs: timeLimitForLevel(p.level) * 1000, timedOut: true });
        }
        return outcomeFromResponse(res);
    }

    async changeLevel(level: number): Promise<{ level: number; blockIndex: number }> {
        const res = await endpoints.trainingLevel(this.id(), level);
        return { level: res.level, blockIndex: res.blockIndex };
    }

    complete(): Promise<CompleteResponse> {
        return endpoints.complete(this.id(), false);
    }

    stop(): Promise<TrainingResult> {
        return endpoints.stop(this.id());
    }

    async abandon(): Promise<void> {
        if (!this.sessionId) return;
        if (this.mode === 'TRAINING') await endpoints.stop(this.sessionId);
        else await endpoints.abandon(this.sessionId);
    }
}

export interface LocalAnswerRecord {
    exerciseCode: ExerciseCode;
    level: number;
    blockIndex: number;
    questionHash: string;
    correct: boolean;
    timeMs: number;
}

/**
 * Entraînement 100 % local (serveur injoignable ou invité local) : mêmes générateurs seedés que le serveur
 * (`generateQuestions`, `trainingSeed`), vérification et points calculés sur l'appareil (07-§3 training).
 * L'Arcade, classée, exige le serveur.
 */
export class LocalBackend implements GameBackend {
    readonly offline = true;
    private readonly sessionId: string;
    private code: ExerciseCode = 'ADD';
    private readonly answers = new Map<string, GeneratedQuestion>();
    private streak = 0;
    private score = 0;
    private correct = 0;
    private total = 0;

    constructor(
        private readonly onAnswer?: (r: LocalAnswerRecord) => void,
        sessionId?: string,
    ) {
        this.sessionId = sessionId ?? `local-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    }

    async start(p: { code: ExerciseCode; mode: SessionMode; level: number }): Promise<StartResult> {
        if (p.mode === 'ARCADE') throw new ApiError(0, 'OFFLINE_ARCADE', messageFor('OFFLINE_ARCADE'));
        if (!hasLocalGenerator(p.code)) throw new ApiError(0, 'NOT_PLAYABLE', messageFor('NOT_PLAYABLE'));
        this.code = p.code;
        return { sessionId: this.sessionId, level: p.level, blockIndex: 0 };
    }

    resume(): StartResult {
        return { sessionId: this.sessionId, level: 1, blockIndex: 0 };
    }

    async findActive(): Promise<ActiveSession | null> {
        return null;
    }

    async abandonActive(): Promise<void> {
        // Rien à abandonner hors ligne.
    }

    async questions(p: { level: number; blockIndex: number }): Promise<QuestionBatch> {
        // Générateurs et banques chargés à la demande : ils ne pèsent pas sur le premier affichage.
        const { generateQuestions, trainingSeed } = await import('@ludoskul/shared/generators');
        const seed = trainingSeed(this.sessionId, this.code, p.level, p.blockIndex);
        const generated = generateQuestions(this.code, p.level, seed);
        const questions: GameQuestion[] = generated.map((q) => {
            this.answers.set(q.hash, q);
            const dto: GameQuestion = { index: q.index, hash: q.hash, prompt: q.prompt, options: q.options, asset: q.asset };
            if (q.optionsKind) dto.optionsKind = q.optionsKind;
            return dto;
        });
        return { level: p.level, blockIndex: p.blockIndex, questions, timeLimitMs: timeLimitForLevel(p.level) * 1000, lives: 3, nextIndex: 0 };
    }

    async answer(p: AnswerInput): Promise<AnswerOutcome> {
        const q = this.answers.get(p.question.hash);
        if (!q) throw new ApiError(422, 'ANSWER_REJECTED', messageFor('ANSWER_REJECTED'));
        const correct = !p.timedOut && p.chosen === q.answer;
        const limit = timeLimitForLevel(p.level) * 1000;
        const points = correct ? trainingQuestionPoints(p.level, Math.max(0, limit - p.timeMs)) : 0;
        this.streak = correct ? this.streak + 1 : 0;
        this.score += points;
        this.total += 1;
        this.correct += correct ? 1 : 0;
        this.onAnswer?.({ exerciseCode: this.code, level: p.level, blockIndex: p.blockIndex, questionHash: q.hash, correct, timeMs: p.timeMs });
        const blockCompleted = p.question.index >= 2;
        return {
            correct,
            timedOut: p.timedOut,
            correctAnswer: q.answer,
            explanation: q.explanation,
            points,
            streak: this.streak,
            badges: [],
            blockCompleted,
            nextBlockIndex: blockCompleted ? p.blockIndex + 1 : p.blockIndex,
            trainingScore: this.score,
        };
    }

    async changeLevel(level: number): Promise<{ level: number; blockIndex: number }> {
        // Libre hors ligne.
        return { level, blockIndex: 0 };
    }

    complete(): Promise<CompleteResponse> {
        return Promise.reject(new ApiError(0, 'OFFLINE_ARCADE', messageFor('OFFLINE_ARCADE')));
    }

    async stop(): Promise<TrainingResult> {
        return {
            mode: 'TRAINING',
            questions: this.total,
            correct: this.correct,
            accuracy: this.total ? Math.round((this.correct / this.total) * 1000) / 10 : 0,
            trainingScore: this.score,
            // Estimation locale (07-§5) ; l'XP réelle est recalculée par le serveur à la synchronisation.
            xpGained: xpFromTrainingScore(this.score),
            badges: [],
        };
    }

    async abandon(): Promise<void> {
        // Rien à notifier.
    }
}
