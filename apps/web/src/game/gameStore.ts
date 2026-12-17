import { createStore, type StoreApi } from 'zustand/vanilla';
import { arcadeLevelBonus, MAX_LEVEL, QUESTIONS_PER_LEVEL, type ExerciseCode, type InputMode, type SessionMode } from '@ludoskul/shared/catalog';
import { ApiError, errorMessage } from '../lib/api/client.js';
import type { ActiveSession, CompleteResponse, StopResponse } from '../lib/api/types.js';
import { TIMEOUT_CHOICE, type AnswerOutcome, type GameBackend, type GameQuestion } from './backend.js';

/**
 * Boucle de jeu (07-§1) sous forme de machine à états, indépendante de React (testable).
 * ARCADE : L1→L15, 3 Q/niveau, 3 vies/niveau, chrono strict, timeout = incorrect.
 * TRAINING : niveau libre, blocs de 3 infinis, chrono indicatif, pause, jamais de vie.
 */

export type Phase =
    | 'loading'
    | 'conflict'
    | 'question'
    | 'answering'
    | 'feedback'
    | 'levelDone'
    | 'levelFailed'
    | 'blockDone'
    | 'finishing'
    | 'finished'
    | 'error';

/** Verrou anti double-tap (07-§1). */
export const ANSWER_LOCK_MS = 400;

export interface Feedback extends AnswerOutcome {
    chosen: string | null;
    timedOut: boolean;
    /** Réponse en moins de 50 % du temps (pastille ⚡, 07-§2). */
    fast: boolean;
    timeMs: number;
}

export interface LevelStats {
    correct: number;
    answered: number;
    fast: number;
    timeMs: number;
}

export interface GameState {
    code: ExerciseCode;
    mode: SessionMode;
    offline: boolean;
    phase: Phase;
    error: string | null;
    errorCode: string | null;
    conflict: ActiveSession | null;
    sessionId: string | null;

    level: number;
    blockIndex: number;
    questions: GameQuestion[];
    qIndex: number;
    timeLimitMs: number;
    questionStartedAt: number;
    pausedAt: number | null;
    pausedMs: number;
    lastAnswerAt: number;

    lives: number;
    score: number;
    streak: number;
    maxStreak: number;
    correctCount: number;
    answeredCount: number;
    fastCount: number;
    totalTimeMs: number;
    level$: LevelStats;
    lastLevelBonus: number;
    levelFailures: number;
    blocksDone: number;
    /** Bilan des blocs d'entraînement (précision par bloc → « Prêt pour l'Arcade », 07-§5). */
    blocks: Array<LevelStats & { level: number }>;

    feedback: Feedback | null;
    result: CompleteResponse | null;
    trainingResult: StopResponse | null;
}

/** « Prêt pour l'Arcade » : ≥ 80 % sur les 2 derniers blocs du niveau courant (07-§5 READY_ARCADE). */
export function readyForArcade(blocks: GameState['blocks'], level: number): boolean {
    const last = blocks.slice(-2);
    return last.length === 2 && last.every((b) => b.level === level && b.answered > 0 && b.correct / b.answered >= 0.8);
}

export interface GameActions {
    start: (inputMode: InputMode) => Promise<void>;
    resumeConflict: () => Promise<void>;
    abandonConflict: (inputMode: InputMode) => Promise<void>;
    answer: (chosen: string, inputMode: InputMode) => Promise<void>;
    tick: (inputMode: InputMode) => void;
    next: () => void;
    nextLevel: () => Promise<void>;
    retryLevel: () => Promise<void>;
    continueBlock: () => Promise<void>;
    changeLevel: (level: number) => Promise<void>;
    pause: () => void;
    resume: () => void;
    stop: () => Promise<void>;
    abandon: () => Promise<void>;
    elapsedMs: () => number;
}

export type GameStore = StoreApi<GameState & GameActions>;

export interface GameConfig {
    code: ExerciseCode;
    mode: SessionMode;
    level: number;
    backend: GameBackend;
    now?: () => number;
}

const emptyLevel = (): LevelStats => ({ correct: 0, answered: 0, fast: 0, timeMs: 0 });

export function createGameStore(cfg: GameConfig): GameStore {
    const now = cfg.now ?? (() => Date.now());
    const backend = cfg.backend;

    return createStore<GameState & GameActions>((set, get) => {
        const fail = (e: unknown) => {
            set({ phase: 'error', error: errorMessage(e), errorCode: e instanceof ApiError ? e.code : null });
        };

        const load = async (level: number, blockIndex: number) => {
            set({ phase: 'loading', error: null });
            try {
                const batch = await backend.questions({ level, blockIndex });
                set({
                    level,
                    blockIndex,
                    questions: batch.questions,
                    qIndex: 0,
                    timeLimitMs: batch.timeLimitMs,
                    lives: cfg.mode === 'ARCADE' ? batch.lives : get().lives,
                    phase: 'question',
                    feedback: null,
                    questionStartedAt: now(),
                    pausedAt: null,
                    pausedMs: 0,
                    level$: emptyLevel(),
                });
            } catch (e) {
                fail(e);
            }
        };

        const startedFrom = async (res: { level: number; blockIndex: number; sessionId: string; resumed?: { score: number; streak: number } }) => {
            set({ sessionId: res.sessionId, score: res.resumed?.score ?? 0, streak: res.resumed?.streak ?? 0 });
            await load(res.level, res.blockIndex);
        };

        const elapsedMs = () => {
            const s = get();
            const end = s.pausedAt ?? now();
            return Math.max(0, end - s.questionStartedAt - s.pausedMs);
        };

        const submit = async (chosen: string, inputMode: InputMode, timedOut: boolean) => {
            const s = get();
            const question = s.questions[s.qIndex];
            if (!question) return;
            const timeMs = timedOut ? s.timeLimitMs : Math.min(elapsedMs(), cfg.mode === 'ARCADE' ? s.timeLimitMs : Number.MAX_SAFE_INTEGER);
            set({ phase: 'answering', lastAnswerAt: now() });
            try {
                const out = await backend.answer({ level: s.level, blockIndex: s.blockIndex, question, chosen, timeMs, inputMode });
                const fast = out.correct && timeMs < s.timeLimitMs / 2;
                const cur = get();
                const streak = out.correct ? (cfg.mode === 'ARCADE' ? out.streak : cur.streak + 1) : 0;
                const lives = cfg.mode === 'ARCADE' ? (out.lives ?? (out.correct ? cur.lives : cur.lives - 1)) : cur.lives;
                const score = cfg.mode === 'ARCADE' ? (out.score ?? cur.score + out.points) : cur.score + out.points;
                set({
                    phase: 'feedback',
                    feedback: { ...out, chosen: timedOut ? null : chosen, timedOut, fast, timeMs },
                    streak,
                    maxStreak: Math.max(cur.maxStreak, streak),
                    lives,
                    score,
                    correctCount: cur.correctCount + (out.correct ? 1 : 0),
                    answeredCount: cur.answeredCount + 1,
                    fastCount: cur.fastCount + (fast ? 1 : 0),
                    totalTimeMs: cur.totalTimeMs + timeMs,
                    level$: {
                        correct: cur.level$.correct + (out.correct ? 1 : 0),
                        answered: cur.level$.answered + 1,
                        fast: cur.level$.fast + (fast ? 1 : 0),
                        timeMs: cur.level$.timeMs + timeMs,
                    },
                });
            } catch (e) {
                fail(e);
            }
        };

        return {
            code: cfg.code,
            mode: cfg.mode,
            offline: backend.offline,
            phase: 'loading',
            error: null,
            errorCode: null,
            conflict: null,
            sessionId: null,
            level: cfg.mode === 'ARCADE' ? 1 : cfg.level,
            blockIndex: 0,
            questions: [],
            qIndex: 0,
            timeLimitMs: 10_000,
            questionStartedAt: 0,
            pausedAt: null,
            pausedMs: 0,
            lastAnswerAt: -Infinity,
            lives: 3,
            score: 0,
            streak: 0,
            maxStreak: 0,
            correctCount: 0,
            answeredCount: 0,
            fastCount: 0,
            totalTimeMs: 0,
            level$: emptyLevel(),
            lastLevelBonus: 0,
            levelFailures: 0,
            blocksDone: 0,
            blocks: [],
            feedback: null,
            result: null,
            trainingResult: null,

            elapsedMs,

            start: async (inputMode) => {
                set({ phase: 'loading', error: null });
                try {
                    const res = await backend.start({ code: cfg.code, mode: cfg.mode, level: cfg.level, inputMode });
                    await startedFrom(res);
                } catch (e) {
                    if (e instanceof ApiError && e.status === 409 && (e.code === 'SESSION_ACTIVE' || e.code === 'CONFLICT')) {
                        try {
                            const active = await backend.findActive(cfg.code, cfg.mode);
                            if (active) {
                                set({ phase: 'conflict', conflict: active });
                                return;
                            }
                        } catch {
                            // Repli : message d'erreur ci-dessous.
                        }
                    }
                    fail(e);
                }
            },

            resumeConflict: async () => {
                const active = get().conflict;
                if (!active) return;
                set({ conflict: null });
                await startedFrom(backend.resume(active));
            },

            abandonConflict: async (inputMode) => {
                const active = get().conflict;
                set({ conflict: null, phase: 'loading' });
                try {
                    if (active) await backend.abandonActive(active);
                    const res = await backend.start({ code: cfg.code, mode: cfg.mode, level: cfg.level, inputMode });
                    await startedFrom(res);
                } catch (e) {
                    fail(e);
                }
            },

            answer: async (chosen, inputMode) => {
                const s = get();
                if (s.phase !== 'question' || s.pausedAt !== null) return;
                if (now() - s.lastAnswerAt < ANSWER_LOCK_MS) return;
                await submit(chosen, inputMode, false);
            },

            tick: (inputMode) => {
                const s = get();
                if (cfg.mode !== 'ARCADE' || s.phase !== 'question') return;
                if (elapsedMs() >= s.timeLimitMs) void submit(TIMEOUT_CHOICE, inputMode, true);
            },

            next: () => {
                const s = get();
                if (s.phase !== 'feedback') return;
                if (cfg.mode === 'ARCADE' && s.lives <= 0) {
                    set({ phase: 'levelFailed', levelFailures: s.levelFailures + 1, streak: 0 });
                    return;
                }
                const lastOfLevel = s.qIndex >= Math.min(QUESTIONS_PER_LEVEL, s.questions.length) - 1;
                if (!lastOfLevel) {
                    set({ qIndex: s.qIndex + 1, phase: 'question', feedback: null, questionStartedAt: now(), pausedAt: null, pausedMs: 0 });
                    return;
                }
                if (cfg.mode === 'TRAINING') {
                    set({ phase: 'blockDone', blocksDone: s.blocksDone + 1, blocks: [...s.blocks, { ...s.level$, level: s.level }].slice(-10) });
                    return;
                }
                const bonus = arcadeLevelBonus(s.level, s.lives);
                // Bonus affiché à l'écran de fin de niveau ; le score faisant foi reste celui du serveur (recalcul 09-§4).
                set({ lastLevelBonus: bonus, levelFailures: 0 });
                if (s.level >= MAX_LEVEL) {
                    set({ phase: 'finishing' });
                    backend
                        .complete()
                        .then((result) => set({ phase: 'finished', result, score: result.score }))
                        .catch(fail);
                    return;
                }
                set({ phase: 'levelDone' });
            },

            nextLevel: async () => {
                const s = get();
                if (s.phase !== 'levelDone') return;
                await load(s.level + 1, 0);
            },

            retryLevel: async () => {
                const s = get();
                if (s.phase !== 'levelFailed') return;
                await load(s.level, 0);
            },

            continueBlock: async () => {
                const s = get();
                if (s.phase !== 'blockDone') return;
                await load(s.level, s.blockIndex + 1);
            },

            changeLevel: async (level) => {
                const s = get();
                if (s.phase !== 'blockDone' || level < 1 || level > MAX_LEVEL) return;
                set({ phase: 'loading' });
                try {
                    await backend.changeLevel(level);
                    await load(level, 0);
                } catch (e) {
                    fail(e);
                }
            },

            pause: () => {
                const s = get();
                if (cfg.mode !== 'TRAINING' || s.pausedAt !== null || s.phase !== 'question') return;
                set({ pausedAt: now() });
            },

            resume: () => {
                const s = get();
                if (s.pausedAt === null) return;
                set({ pausedMs: s.pausedMs + (now() - s.pausedAt), pausedAt: null });
            },

            stop: async () => {
                set({ phase: 'finishing' });
                try {
                    const trainingResult = await backend.stop();
                    set({ phase: 'finished', trainingResult });
                } catch (e) {
                    fail(e);
                }
            },

            abandon: async () => {
                try {
                    await backend.abandon();
                } catch {
                    // Abandon best effort : la session expirera côté serveur.
                }
            },
        };
    });
}
