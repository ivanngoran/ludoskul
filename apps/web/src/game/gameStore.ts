import { createStore, type StoreApi } from 'zustand/vanilla';
import { MAX_LEVEL, QUESTIONS_PER_LEVEL, type ExerciseCode, type InputMode, type SessionMode } from '@ludoskul/shared/catalog';
import { ApiError, errorMessage } from '../lib/api/client.js';
import type { ActiveSession, CompleteResponse } from '../lib/api/types.js';
import { activeSessionIdOf, type AnswerOutcome, type GameBackend, type GameQuestion, type StartResult, type TrainingResult } from './backend.js';

/**
 * Boucle de jeu (07-§1) sous forme de machine à états, indépendante de React (testable).
 * ARCADE : L1→L15, 3 Q/niveau, 3 vies/niveau, chrono strict, timeout = incorrect. Le serveur fait foi :
 * fin de niveau (`levelCompleted`), niveau échoué (`levelFailed` → nouvelle tentative, 07-§4), fin (`finished`).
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
    /** Niveau suivant annoncé par le serveur (écran « niveau réussi »). */
    nextLevelToPlay: number | null;
    /** Tentative à rejouer après un niveau échoué (arcade). */
    retryAttempt: number;
    /** Bloc suivant (entraînement), donné par le serveur. */
    nextBlockIndex: number;
    levelFailures: number;
    blocksDone: number;
    /** Bilan des blocs d'entraînement (précision par bloc → « Prêt pour l'Arcade », 07-§5). */
    blocks: Array<LevelStats & { level: number }>;

    feedback: Feedback | null;
    result: CompleteResponse | null;
    trainingResult: TrainingResult | null;
    /** Badges gagnés en cours de partie, à afficher en toast puis vider (`takeBadges`). */
    newBadges: string[];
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
    takeBadges: () => string[];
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
    const arcade = cfg.mode === 'ARCADE';

    return createStore<GameState & GameActions>((set, get) => {
        const fail = (e: unknown) => {
            set({ phase: 'error', error: errorMessage(e), errorCode: e instanceof ApiError ? e.code : null });
        };

        const finish = async () => {
            set({ phase: 'finishing' });
            try {
                const result = await backend.complete();
                set({ phase: 'finished', result, score: result.score });
            } catch (e) {
                fail(e);
            }
        };

        const load = async (level: number, blockIndex: number, depth = 0): Promise<void> => {
            set({ phase: 'loading', error: null });
            try {
                const batch = await backend.questions({ level, blockIndex });
                const nextIndex = Math.max(0, batch.nextIndex);
                // Bloc d'entraînement déjà répondu en entier (rechargement entre deux blocs) : on passe au suivant.
                if (nextIndex >= batch.questions.length && !arcade && depth === 0) {
                    await load(batch.level, batch.blockIndex + 1, depth + 1);
                    return;
                }
                set({
                    level: batch.level,
                    blockIndex: batch.blockIndex,
                    nextBlockIndex: batch.blockIndex + 1,
                    retryAttempt: batch.blockIndex,
                    questions: batch.questions,
                    // Reprise : on commence à la première question non répondue (sinon 409 ALREADY_ANSWERED).
                    qIndex: Math.min(nextIndex, Math.max(0, batch.questions.length - 1)),
                    timeLimitMs: batch.timeLimitMs,
                    lives: arcade ? batch.lives : get().lives,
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

        const startedFrom = async (res: StartResult) => {
            const r = res.resumed;
            set({
                sessionId: res.sessionId,
                score: r?.score ?? 0,
                streak: r?.streak ?? 0,
                correctCount: r?.correct ?? 0,
                answeredCount: r?.total ?? 0,
                lives: arcade && r ? r.lives : 3,
            });
            if (res.awaitingComplete) {
                await finish();
                return;
            }
            await load(res.level, res.blockIndex);
        };

        const elapsedMs = () => {
            const s = get();
            const end = s.pausedAt ?? now();
            return Math.max(0, end - s.questionStartedAt - s.pausedMs);
        };

        const submit = async (chosen: string | null, inputMode: InputMode, timedOut: boolean) => {
            const s = get();
            const question = s.questions[s.qIndex];
            if (!question) return;
            const timeMs = timedOut ? s.timeLimitMs : Math.min(elapsedMs(), arcade ? s.timeLimitMs : Number.MAX_SAFE_INTEGER);
            set({ phase: 'answering', lastAnswerAt: now() });
            try {
                const out = await backend.answer({ level: s.level, blockIndex: s.blockIndex, question, chosen, timedOut, timeMs, inputMode });
                const fast = out.correct && timeMs < s.timeLimitMs / 2;
                const cur = get();
                const streak = out.correct ? (arcade ? out.streak : cur.streak + 1) : 0;
                // Niveau échoué : le serveur a déjà remis 3 vies pour la tentative suivante ; on affiche 0 jusqu'au réessai.
                const lives = arcade ? (out.levelFailed ? 0 : (out.lives ?? (out.correct ? cur.lives : cur.lives - 1))) : cur.lives;
                const score = arcade ? (out.score ?? cur.score + out.points) : (out.trainingScore ?? cur.score + out.points);
                set({
                    phase: 'feedback',
                    feedback: { ...out, chosen: out.timedOut ? null : chosen, timedOut: out.timedOut || timedOut, fast, timeMs },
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
                    newBadges: out.badges.length ? [...cur.newBadges, ...out.badges] : cur.newBadges,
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
            level: arcade ? 1 : cfg.level,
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
            nextLevelToPlay: null,
            retryAttempt: 0,
            nextBlockIndex: 1,
            levelFailures: 0,
            blocksDone: 0,
            blocks: [],
            feedback: null,
            result: null,
            trainingResult: null,
            newBadges: [],

            elapsedMs,

            takeBadges: () => {
                const b = get().newBadges;
                if (b.length) set({ newBadges: [] });
                return b;
            },

            start: async (inputMode) => {
                set({ phase: 'loading', error: null });
                try {
                    const res = await backend.start({ code: cfg.code, mode: cfg.mode, level: cfg.level, inputMode });
                    await startedFrom(res);
                } catch (e) {
                    if (e instanceof ApiError && e.status === 409 && (e.code === 'SESSION_ACTIVE' || e.code === 'CONFLICT')) {
                        try {
                            const active = await backend.findActive(cfg.code, cfg.mode, activeSessionIdOf(e));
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
                if (!arcade || s.phase !== 'question') return;
                if (elapsedMs() >= s.timeLimitMs) void submit(null, inputMode, true);
            },

            next: () => {
                const s = get();
                const fb = s.feedback;
                if (s.phase !== 'feedback' || !fb) return;
                if (arcade) {
                    if (fb.levelFailed) {
                        set({ phase: 'levelFailed', levelFailures: s.levelFailures + 1, streak: 0, retryAttempt: fb.attempt ?? s.blockIndex + 1 });
                        return;
                    }
                    if (fb.finished) {
                        set({ lastLevelBonus: fb.levelBonus ?? 0, levelFailures: 0 });
                        void finish();
                        return;
                    }
                    if (fb.levelCompleted) {
                        // Bonus de niveau calculé par le serveur (07-§3), score déjà à jour.
                        set({ phase: 'levelDone', lastLevelBonus: fb.levelBonus ?? 0, nextLevelToPlay: fb.nextLevel ?? Math.min(MAX_LEVEL, s.level + 1), levelFailures: 0 });
                        return;
                    }
                } else if (fb.blockCompleted) {
                    set({
                        phase: 'blockDone',
                        nextBlockIndex: fb.nextBlockIndex ?? s.blockIndex + 1,
                        blocksDone: s.blocksDone + 1,
                        blocks: [...s.blocks, { ...s.level$, level: s.level }].slice(-10),
                    });
                    return;
                }
                const lastOfBlock = s.qIndex >= Math.min(QUESTIONS_PER_LEVEL, s.questions.length) - 1;
                if (lastOfBlock) {
                    // Le serveur n'a annoncé ni fin de niveau ni échec : on resynchronise sur son état.
                    void load(s.level, s.blockIndex);
                    return;
                }
                set({ qIndex: s.qIndex + 1, phase: 'question', feedback: null, questionStartedAt: now(), pausedAt: null, pausedMs: 0 });
            },

            nextLevel: async () => {
                const s = get();
                if (s.phase !== 'levelDone') return;
                await load(s.nextLevelToPlay ?? s.level + 1, 0);
            },

            retryLevel: async () => {
                const s = get();
                if (s.phase !== 'levelFailed') return;
                // Nouvelle tentative : le serveur sert de NOUVELLES questions (même difficulté), vies à 3.
                await load(s.level, s.retryAttempt);
            },

            continueBlock: async () => {
                const s = get();
                if (s.phase !== 'blockDone') return;
                await load(s.level, s.nextBlockIndex);
            },

            changeLevel: async (level) => {
                const s = get();
                if (s.phase !== 'blockDone' || level < 1 || level > MAX_LEVEL) return;
                set({ phase: 'loading' });
                try {
                    const res = await backend.changeLevel(level);
                    await load(res.level, res.blockIndex);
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
