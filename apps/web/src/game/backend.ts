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
import type { ActiveSession, CompleteResponse, QuestionDto, StopResponse } from '../lib/api/types.js';
import { messageFor } from '../lib/errors.js';

/** Question telle qu'affichée (jamais la bonne réponse avant envoi, 09-§4). */
export type GameQuestion = QuestionDto;

export interface QuestionBatch {
    questions: GameQuestion[];
    timeLimitMs: number;
    lives: number;
}

export interface AnswerOutcome {
    correct: boolean;
    correctAnswer: string | null;
    explanation?: string;
    tip?: string;
    points: number;
    streak: number;
    lives?: number;
    score?: number;
}

export interface StartResult {
    sessionId: string;
    level: number;
    blockIndex: number;
    resumed?: { score: number; streak: number; correct: number; total: number };
}

export interface AnswerInput {
    level: number;
    blockIndex: number;
    question: GameQuestion;
    chosen: string;
    timeMs: number;
    inputMode: InputMode;
}

/** Abstraction serveur / local : la boucle de jeu ne sait pas d'où viennent les questions. */
export interface GameBackend {
    readonly offline: boolean;
    start(p: { code: ExerciseCode; mode: SessionMode; level: number; inputMode: InputMode }): Promise<StartResult>;
    resume(session: ActiveSession): StartResult;
    findActive(code: ExerciseCode, mode: SessionMode): Promise<ActiveSession | null>;
    abandonActive(session: ActiveSession): Promise<void>;
    questions(p: { level: number; blockIndex: number }): Promise<QuestionBatch>;
    answer(p: AnswerInput): Promise<AnswerOutcome>;
    changeLevel(level: number): Promise<void>;
    complete(): Promise<CompleteResponse>;
    stop(): Promise<StopResponse>;
    abandon(): Promise<void>;
}

/** Réponse envoyée quand le temps est écoulé (aucune carte choisie) : jamais égale à une proposition. */
export const TIMEOUT_CHOICE = '__TIMEOUT__';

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
        const level = p.mode === 'TRAINING' ? (res.level ?? p.level) : (res.startLevel ?? 1);
        return { sessionId: res.sessionId, level, blockIndex: res.blockIndex ?? 0 };
    }

    resume(s: ActiveSession): StartResult {
        this.sessionId = s.id;
        this.mode = s.mode;
        return {
            sessionId: s.id,
            level: s.level,
            blockIndex: s.blockIndex,
            resumed: { score: s.score, streak: s.streak, correct: s.correct, total: s.total },
        };
    }

    async findActive(code: ExerciseCode, mode: SessionMode): Promise<ActiveSession | null> {
        const { sessions } = await endpoints.activeSessions();
        return sessions.find((s) => s.exerciseCode === code && s.mode === mode) ?? null;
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
        const res = await endpoints.questions(this.id(), p.level, this.mode === 'TRAINING' ? p.blockIndex : undefined);
        return {
            questions: res.questions,
            timeLimitMs: (res.timeLimit || timeLimitForLevel(p.level)) * 1000,
            lives: res.lives ?? 3,
        };
    }

    async answer(p: AnswerInput): Promise<AnswerOutcome> {
        const res = await endpoints.answer(this.id(), {
            level: p.level,
            blockIndex: this.mode === 'TRAINING' ? p.blockIndex : undefined,
            index: p.question.index,
            questionHash: p.question.hash,
            chosen: p.chosen,
            timeMs: Math.max(0, Math.round(p.timeMs)),
            inputMode: p.inputMode,
        });
        return {
            correct: res.correct,
            correctAnswer: res.correctAnswer ?? (res.correct && p.chosen !== TIMEOUT_CHOICE ? p.chosen : null),
            explanation: res.explanation,
            tip: res.tip,
            points: res.mode === 'ARCADE' ? (res.points ?? 0) : (res.trainingPoints ?? 0),
            streak: res.mode === 'ARCADE' ? (res.streak ?? 0) : (res.streakLocal ?? 0),
            lives: res.lives,
            score: res.score,
        };
    }

    async changeLevel(level: number): Promise<void> {
        await endpoints.trainingLevel(this.id(), level);
    }

    complete(): Promise<CompleteResponse> {
        return endpoints.complete(this.id(), false);
    }

    stop(): Promise<StopResponse> {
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
        return { questions, timeLimitMs: timeLimitForLevel(p.level) * 1000, lives: 3 };
    }

    async answer(p: AnswerInput): Promise<AnswerOutcome> {
        const q = this.answers.get(p.question.hash);
        if (!q) throw new ApiError(422, 'ANSWER_REJECTED', messageFor('ANSWER_REJECTED'));
        const correct = p.chosen === q.answer;
        const limit = timeLimitForLevel(p.level) * 1000;
        const points = correct ? trainingQuestionPoints(p.level, Math.max(0, limit - p.timeMs)) : 0;
        this.streak = correct ? this.streak + 1 : 0;
        this.score += points;
        this.total += 1;
        this.correct += correct ? 1 : 0;
        this.onAnswer?.({ exerciseCode: this.code, level: p.level, blockIndex: p.blockIndex, questionHash: q.hash, correct, timeMs: p.timeMs });
        return { correct, correctAnswer: q.answer, explanation: q.explanation, points, streak: this.streak };
    }

    async changeLevel(): Promise<void> {
        // Libre hors ligne.
    }

    complete(): Promise<CompleteResponse> {
        return Promise.reject(new ApiError(0, 'OFFLINE_ARCADE', messageFor('OFFLINE_ARCADE')));
    }

    async stop(): Promise<StopResponse> {
        return {
            mode: 'TRAINING',
            questions: this.total,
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
