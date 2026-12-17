import { randomBytes } from 'node:crypto';
import { Prisma, type Answer, type Session } from '@prisma/client';
import { createId } from '@paralleldrive/cuid2';
import {
    ARCADE_TOLERANCE_MS,
    accuracyPercent,
    arcadeSeed,
    generateQuestions,
    hasGenerator,
    isFastAnswer,
    scoreArcadeRun,
    sha256Hex,
    timeLimitForLevel,
    trainingQuestionPoints,
    trainingSeed,
    trainingXpWithCap,
    xpFromArcadeScore,
    type ArcadeAnswerRecord,
    type ArcadeRunState,
    type ExerciseCode,
    type GeneratedQuestion,
} from '@ludoskul/shared';
import { getPrisma } from '../auth/db.js';
import { accountBadges, arcadeAnswerBadges, arcadeEndBadges, awardBadges, regularityBadges, trainingAnswerBadges } from './badges.js';
import { exerciseByCode, exerciseCodeOf, exerciseIdOf } from './catalog.js';
import { recordArcadeEnd, recordTrainingAnswer } from './progress.js';
import { creditXp, utcDayBounds, type Tx } from './xp.js';
import { upsertWeekBest, weekStartOf } from '../ranking/store.js';

/**
 * Sessions de jeu persistées (BE-4.x, 08-§3, 07). Le serveur fait foi :
 * - questions générées depuis un seed SECRET (`seedBase` jamais exposé : la bonne réponse ne peut pas
 *   être recalculée côté client, 09-§4 couche 1) ;
 * - état (vies, série, score, niveau) recalculé depuis `Answer[]` à chaque réponse (couche 2) ;
 * - chrono arcade contrôlé avec l'heure serveur de distribution des questions.
 */

export class GameError extends Error {
    constructor(
        readonly status: number,
        readonly code: string,
        message: string,
        readonly details?: unknown,
    ) {
        super(message);
    }
}

/**
 * Marge serveur entre l'heure de service et la réponse (revue « chrono arcade ») : 1,5 s de réseau/rendu
 * PLUS le temps d'interface réellement imposé par le front avant la question (GameView) — intro de niveau
 * 1 s, feedback auto 1,2 s (bonne réponse) ou 2,5 s (erreur). Plus de marge fixe de 4 s exploitable.
 */
export const NETWORK_GRACE_MS = 1500;
export const LEVEL_INTRO_MS = 1000;
export const FEEDBACK_CORRECT_MS = 1200;
export const FEEDBACK_WRONG_MS = 2500;
/** Marge maximale possible (compatibilité : borne haute utilisée par les tests). */
export const UI_GRACE_MS = NETWORK_GRACE_MS + FEEDBACK_WRONG_MS;

export function arcadeGraceMs(previous: { correct: boolean } | null): number {
    if (!previous) return NETWORK_GRACE_MS + LEVEL_INTRO_MS;
    return NETWORK_GRACE_MS + (previous.correct ? FEEDBACK_CORRECT_MS : FEEDBACK_WRONG_MS);
}

/**
 * Heuristique anti-robot : des temps de réponse quasi identiques (coefficient de variation < 8 % sur
 * ≥ 15 réponses) ne sont pas humains → session `flagged` (revue humaine 09-§4), jamais bannie automatiquement.
 */
export function tooRegular(timesMs: readonly number[]): boolean {
    const t = timesMs.filter((v) => v > 0);
    if (t.length < 15) return false;
    const mean = t.reduce((a, b) => a + b, 0) / t.length;
    if (mean <= 0) return false;
    const variance = t.reduce((a, b) => a + (b - mean) ** 2, 0) / t.length;
    return Math.sqrt(variance) / mean < 0.08;
}
const MAX_TRAINING_TIME_MS = 3_600_000;
const FARM_ANSWERS_PER_HOUR = 500;

type Mode = 'ARCADE' | 'TRAINING';
type SessionWithCode = Session & { code: ExerciseCode };

export interface SessionState {
    id: string;
    exerciseCode: ExerciseCode;
    mode: Mode;
    level: number;
    blockIndex: number;
    nextIndex: number;
    score: number;
    trainingScore: number;
    streak: number;
    lives: number;
    correct: number;
    total: number;
    levelsCleared: number;
    awaitingComplete: boolean;
    createdAt: string;
}

function round1(n: number): number {
    return Math.round(n * 10) / 10;
}

/**
 * Seed d'un bloc. Arcade : `block` = tentative du niveau (0 = première) ; une nouvelle tentative après un échec
 * régénère les questions avec un nouveau seed, même difficulté (07-§4).
 */
function seedFor(s: SessionWithCode, level: number, block: number): string {
    if (s.mode === 'TRAINING') return trainingSeed(s.seedBase, s.code, level, block);
    const base = arcadeSeed(s.seedBase, s.code, level);
    return block === 0 ? base : sha256Hex(`${base}:retry:${block}`);
}

/** Empreinte publique du bloc (affichage/debug) : ne permet pas de retrouver le seed. */
function publicSeed(seed: string): string {
    return sha256Hex(`public:${seed}`).slice(0, 16);
}

function questionsFor(s: SessionWithCode, level: number, block: number): GeneratedQuestion[] {
    return generateQuestions(s.code, level, seedFor(s, level, block));
}

function arcadeRecords(answers: readonly Answer[]): ArcadeAnswerRecord[] {
    return answers
        .filter((a) => a.mode === 'ARCADE')
        .map((a) => ({ level: a.level, attempt: a.blockIndex, questionIndex: a.questionIndex, correct: a.correct, timeMs: a.timeMs }));
}

async function withCode(s: Session): Promise<SessionWithCode> {
    const code = await exerciseCodeOf(s.exerciseId);
    if (!code) throw new GameError(503, 'EXERCISE_UNAVAILABLE', 'Cet exercice n’est pas disponible pour le moment.');
    return { ...s, code };
}

/** Session de l'utilisateur, sinon 404 (jamais 403 : on ne révèle pas l'existence d'une session d'autrui). */
async function loadOwned(db: Tx, id: string, userId: string, lock = false): Promise<SessionWithCode> {
    if (lock) await db.$queryRaw`SELECT 1 FROM "Session" WHERE "id" = ${id} FOR UPDATE`;
    const s = await db.session.findUnique({ where: { id } });
    if (!s || s.userId !== userId) throw new GameError(404, 'NOT_FOUND', 'Session introuvable');
    return withCode(s);
}

function assertOpen(s: Session): void {
    if (s.finishedAt) throw new GameError(409, 'SESSION_FINISHED', 'Cette partie est terminée. Lance une nouvelle partie !');
}

async function stateOf(db: Tx, s: SessionWithCode): Promise<SessionState> {
    // Arcade : blockIndex = tentative en cours du niveau (07-§4).
    const block = s.blockIndex;
    const nextIndex = await db.answer.count({ where: { sessionId: s.id, level: s.level, blockIndex: block } });
    return {
        id: s.id,
        exerciseCode: s.code,
        mode: s.mode,
        level: s.level,
        blockIndex: block,
        nextIndex: s.mode === 'ARCADE' && s.levelsCleared >= 15 ? 3 : nextIndex,
        score: s.score,
        trainingScore: s.trainingScore,
        streak: s.streak,
        lives: s.mode === 'ARCADE' ? s.lives : 0,
        correct: s.correct,
        total: s.total,
        levelsCleared: s.levelsCleared,
        awaitingComplete: s.mode === 'ARCADE' && s.levelsCleared >= 15 && !s.finishedAt,
        createdAt: s.createdAt.toISOString(),
    };
}

// ------------------------------------------------------------------ Création / reprise

export async function createSession(
    userId: string,
    body: { exerciseCode: ExerciseCode; mode: Mode; level?: number; inputMode: 'mouse' | 'touch' | 'keyboard' },
): Promise<SessionState & { startLevel: number; timeLimit: number }> {
    if (body.inputMode === 'keyboard') {
        throw new GameError(422, 'KEYBOARD_NOT_ALLOWED', 'Le jeu se joue à la souris ou au doigt.');
    }
    const meta = exerciseByCode(body.exerciseCode);
    const exerciseId = meta?.isActive && hasGenerator(body.exerciseCode) ? await exerciseIdOf(body.exerciseCode) : null;
    if (!meta || !exerciseId) {
        throw new GameError(503, 'EXERCISE_UNAVAILABLE', 'Cet exercice arrive bientôt ! Choisis-en un autre en attendant.');
    }
    if (body.mode === 'ARCADE' && body.level !== undefined && body.level !== 1) {
        throw new GameError(400, 'VALIDATION_ERROR', 'L’arcade commence toujours au niveau 1.');
    }
    const startLevel = body.mode === 'ARCADE' ? 1 : (body.level ?? 1);
    const prisma = getPrisma();
    const created = await prisma.$transaction(async (tx) => {
        // 1 session active par (utilisateur, exercice, mode) : verrou transactionnel anti-course.
        await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtext(${`session:${userId}:${body.exerciseCode}:${body.mode}`}))`;
        const active = await tx.session.findFirst({
            where: { userId, exerciseId, mode: body.mode, finishedAt: null },
            select: { id: true },
        });
        if (active) {
            throw new GameError(409, 'SESSION_ACTIVE', 'Une partie est déjà en cours : reprends-la ou abandonne-la.', { activeSessionId: active.id });
        }
        return tx.session.create({
            data: {
                id: createId(),
                userId,
                exerciseId,
                mode: body.mode,
                seedBase: randomBytes(32).toString('hex'),
                startLevel,
                level: startLevel,
                maxLevel: startLevel,
                inputMode: body.inputMode,
            },
        });
    });
    const s = await withCode(created);
    return { ...(await stateOf(prisma, s)), startLevel, timeLimit: timeLimitForLevel(startLevel) };
}

export async function activeSessions(userId: string): Promise<SessionState[]> {
    const prisma = getPrisma();
    const rows = await prisma.session.findMany({ where: { userId, finishedAt: null }, orderBy: { createdAt: 'desc' }, take: 100 });
    const out: SessionState[] = [];
    for (const r of rows) out.push(await stateOf(prisma, await withCode(r)));
    return out;
}

// ------------------------------------------------------------------ Questions

export async function getQuestions(userId: string, id: string, query: { level?: number; block?: number }, now = new Date()): Promise<{
    mode: Mode;
    level: number;
    blockIndex: number;
    timeLimit: number;
    indicative: boolean;
    seed: string;
    lives: number;
    nextIndex: number;
    answered: Array<{ index: number; correct: boolean; timedOut: boolean; chosen: string | null; correctAnswer: string; explanation: string | null }>;
    questions: Array<Omit<GeneratedQuestion, 'answer' | 'explanation'>>;
    serverTime: string;
}> {
    const prisma = getPrisma();
    const s = await loadOwned(prisma, id, userId);
    assertOpen(s);
    if (s.mode === 'ARCADE' && s.levelsCleared >= 15) {
        throw new GameError(409, 'SESSION_FINISHED', 'Bravo, les 15 niveaux sont réussis : valide ton score !');
    }
    const level = query.level ?? s.level;
    if (level !== s.level) {
        throw new GameError(409, 'LEVEL_LOCKED', s.mode === 'ARCADE' ? 'Termine d’abord le niveau en cours.' : 'Change de niveau entre deux blocs.');
    }
    const block = query.block ?? s.blockIndex;
    if (block !== s.blockIndex) {
        throw new GameError(409, 'BLOCK_LOCKED', 'Ce bloc de questions n’est pas disponible.');
    }
    const seed = seedFor(s, level, block);
    const generated = generateQuestions(s.code, level, seed);
    const done = await prisma.answer.findMany({ where: { sessionId: s.id, level, blockIndex: block }, orderBy: { questionIndex: 'asc' } });
    const firstServe = s.servedLevel !== level || s.servedBlock !== block || !s.servedAt;
    // Arcade : un rechargement ne relance pas le chrono de la question en cours (anti-triche).
    if (firstServe || s.mode === 'TRAINING') {
        await prisma.session.update({ where: { id: s.id }, data: { servedAt: now, servedLevel: level, servedBlock: block } });
    }
    return {
        mode: s.mode,
        level,
        blockIndex: block,
        timeLimit: timeLimitForLevel(level),
        indicative: s.mode === 'TRAINING',
        seed: publicSeed(seed),
        lives: s.mode === 'ARCADE' ? s.lives : 0,
        nextIndex: done.length,
        answered: done.map((a) => {
            const q = generated[a.questionIndex];
            return {
                index: a.questionIndex,
                correct: a.correct,
                timedOut: a.timedOut,
                chosen: a.timedOut ? null : a.chosen,
                correctAnswer: q?.answer ?? '',
                explanation: q?.explanation ?? null,
            };
        }),
        // JAMAIS `answer` ni `explanation` avant la réponse (08-§3).
        questions: generated.map((q) => {
            const { answer, explanation, ...rest } = q;
            void answer;
            void explanation;
            return rest;
        }),
        serverTime: now.toISOString(),
    };
}

// ------------------------------------------------------------------ Changement de niveau training

export async function changeTrainingLevel(userId: string, id: string, level: number): Promise<{ level: number; blockIndex: number; seed: string }> {
    const prisma = getPrisma();
    return prisma.$transaction(async (tx) => {
        const s = await loadOwned(tx, id, userId, true);
        assertOpen(s);
        if (s.mode !== 'TRAINING') throw new GameError(409, 'MODE_MISMATCH', 'Le changement de niveau est réservé à l’entraînement.');
        const inBlock = await tx.answer.count({ where: { sessionId: s.id, level: s.level, blockIndex: s.blockIndex } });
        if (inBlock > 0 && inBlock < 3) {
            throw new GameError(409, 'BLOCK_IN_PROGRESS', 'Termine d’abord ce bloc de 3 questions.');
        }
        // blockIndex monotone : un retour sur un niveau déjà joué donne de nouvelles questions.
        const blockIndex = inBlock === 3 ? s.blockIndex + 1 : s.blockIndex;
        const updated = await tx.session.update({
            where: { id: s.id },
            data: { level, blockIndex, maxLevel: Math.max(s.maxLevel, level), servedLevel: null, servedBlock: null, servedAt: null },
        });
        return { level, blockIndex, seed: publicSeed(seedFor({ ...updated, code: s.code }, level, blockIndex)) };
    });
}

// ------------------------------------------------------------------ Réponses

export interface AnswerInput {
    level: number;
    blockIndex?: number;
    index: number;
    questionHash: string;
    chosen?: string;
    timedOut?: boolean;
    timeMs: number;
    inputMode: 'mouse' | 'touch' | 'keyboard';
}

function reject(reason: string, message: string): GameError {
    return new GameError(422, 'ANSWER_REJECTED', message, { reason });
}

export async function submitAnswer(userId: string, id: string, body: AnswerInput, now = new Date()): Promise<Record<string, unknown>> {
    if (body.inputMode === 'keyboard') {
        throw new GameError(422, 'KEYBOARD_NOT_ALLOWED', 'Le jeu se joue à la souris ou au doigt.');
    }
    const prisma = getPrisma();
    return prisma.$transaction(
        async (tx) => {
            const s = await loadOwned(tx, id, userId, true);
            assertOpen(s);
            const answers = await tx.answer.findMany({ where: { sessionId: s.id }, orderBy: [{ level: 'asc' }, { blockIndex: 'asc' }, { questionIndex: 'asc' }] });
            const arcade = s.mode === 'ARCADE';
            let prev: ArcadeRunState | null = null;
            let expectedIndex: number;
            let block = s.blockIndex;
            if (arcade) {
                prev = scoreArcadeRun(arcadeRecords(answers));
                if (prev.finished) throw new GameError(409, 'SESSION_FINISHED', 'Cette partie est terminée.');
                if (body.level !== prev.level) throw reject('LEVEL_MISMATCH', 'Ce niveau n’est pas le niveau en cours.');
                block = prev.attempt;
                if (body.blockIndex !== undefined && body.blockIndex !== block) throw reject('BLOCK_MISMATCH', 'Cette tentative n’est pas la tentative en cours.');
                expectedIndex = prev.nextIndex;
            } else {
                if (body.level !== s.level) throw reject('LEVEL_MISMATCH', 'Ce niveau n’est pas le niveau en cours.');
                if ((body.blockIndex ?? s.blockIndex) !== s.blockIndex) throw reject('BLOCK_MISMATCH', 'Ce bloc n’est pas le bloc en cours.');
                expectedIndex = answers.filter((a) => a.level === s.level && a.blockIndex === s.blockIndex).length;
            }
            if (answers.some((a) => a.level === body.level && a.blockIndex === block && a.questionIndex === body.index)) {
                throw new GameError(409, 'ALREADY_ANSWERED', 'Tu as déjà répondu à cette question.');
            }
            if (body.index !== expectedIndex) throw reject('OUT_OF_ORDER', 'Réponds aux questions dans l’ordre.');
            if (!s.servedAt || s.servedLevel !== body.level || s.servedBlock !== block) {
                throw reject('QUESTIONS_NOT_SERVED', 'Charge d’abord les questions.');
            }
            const question = questionsFor(s, body.level, block)[body.index];
            if (!question || question.hash !== body.questionHash) throw reject('HASH_MISMATCH', 'Question inconnue ou expirée.');
            const timedOut = body.timedOut === true;
            if (!timedOut && (body.chosen === undefined || !question.options.includes(body.chosen))) {
                throw reject('INVALID_OPTION', 'Cette réponse ne fait pas partie des propositions.');
            }
            const limitMs = timeLimitForLevel(body.level) * 1000;
            const elapsed = Math.max(0, now.getTime() - s.servedAt.getTime());
            let effective: number;
            if (arcade) {
                const previous = body.index === 0 ? null : (answers.find((a) => a.level === body.level && a.blockIndex === block && a.questionIndex === body.index - 1) ?? null);
                const grace = arcadeGraceMs(previous);
                if (!timedOut && (body.timeMs > limitMs + ARCADE_TOLERANCE_MS || elapsed > limitMs + ARCADE_TOLERANCE_MS + grace)) {
                    throw reject('TIME_EXPIRED', 'Temps écoulé pour cette question.');
                }
                // Temps retenu : jamais plus court que le temps serveur (moins la marge d'interface).
                effective = timedOut ? limitMs : Math.min(limitMs + ARCADE_TOLERANCE_MS, Math.max(body.timeMs, elapsed - grace));
            } else {
                effective = Math.min(body.timeMs, MAX_TRAINING_TIME_MS);
            }
            const correct = !timedOut && body.chosen === question.answer;
            const fast = isFastAnswer(body.level, effective, correct);
            const base = {
                correctAnswer: question.answer,
                explanation: question.explanation ?? null,
                level: body.level,
                index: body.index,
                fast,
            };

            if (arcade && prev) {
                const next = scoreArcadeRun([...arcadeRecords(answers), { level: body.level, attempt: block, questionIndex: body.index, correct, timeMs: effective }]);
                const points = next.points.at(-1) ?? 0;
                await tx.answer.create({
                    data: {
                        id: createId(),
                        sessionId: s.id,
                        mode: 'ARCADE',
                        level: body.level,
                        blockIndex: block,
                        questionIndex: body.index,
                        questionHash: body.questionHash,
                        chosen: timedOut ? '' : (body.chosen ?? ''),
                        correct,
                        timeMs: effective,
                        inputMode: body.inputMode,
                        points,
                        fast,
                        timedOut,
                    },
                });
                const levelCompleted = next.levelsCleared > prev.levelsCleared;
                const timeSpent = round1(s.timeSpent + effective / 1000);
                await tx.session.update({
                    where: { id: s.id },
                    data: {
                        level: next.level,
                        blockIndex: next.attempt,
                        lives: next.lives,
                        streak: next.streak,
                        maxStreak: next.maxStreak,
                        levelsCleared: next.levelsCleared,
                        score: next.score,
                        correct: next.correct,
                        total: next.total,
                        accuracy: accuracyPercent(next.correct, next.total),
                        timeSpent,
                        maxLevel: Math.max(s.maxLevel, next.level),
                        servedAt: now,
                    },
                });
                const all = await tx.answer.findMany({ where: { sessionId: s.id }, select: { level: true, blockIndex: true, questionIndex: true, correct: true, fast: true } });
                const candidates = await arcadeAnswerBadges(tx, { userId, sessionId: s.id, exerciseId: s.exerciseId, prev, next, answers: all, now });
                const badges = await awardBadges(tx, userId, candidates, now);
                return {
                    mode: 'ARCADE',
                    correct,
                    timedOut,
                    points,
                    streak: next.streak,
                    lives: next.lives,
                    score: next.score,
                    ...base,
                    levelCompleted,
                    levelBonus: levelCompleted ? (next.levelBonuses.at(-1)?.bonus ?? 0) : 0,
                    nextLevel: levelCompleted && !next.finished ? next.level : null,
                    // 07-§4 : niveau échoué → « Réessayer le niveau » (nouvelle tentative, vies remises à 3).
                    levelFailed: next.levelFailed,
                    attempt: next.attempt,
                    finished: next.finished,
                    badges,
                };
            }

            // TRAINING : jamais de vie ni de rejet temporel (07-§1b).
            const trainingPoints = correct ? trainingQuestionPoints(body.level, limitMs - effective) : 0;
            const streak = correct ? s.streak + 1 : 0;
            const blockCompleted = body.index === 2;
            const blockAnswers = answers.filter((a) => a.level === s.level && a.blockIndex === s.blockIndex);
            await tx.answer.create({
                data: {
                    id: createId(),
                    sessionId: s.id,
                    mode: 'TRAINING',
                    level: body.level,
                    blockIndex: s.blockIndex,
                    questionIndex: body.index,
                    questionHash: body.questionHash,
                    chosen: timedOut ? '' : (body.chosen ?? ''),
                    correct,
                    timeMs: effective,
                    inputMode: body.inputMode,
                    points: trainingPoints,
                    fast,
                    timedOut,
                },
            });
            const total = s.total + 1;
            const correctCount = s.correct + (correct ? 1 : 0);
            const updated = await tx.session.update({
                where: { id: s.id },
                data: {
                    trainingScore: { increment: trainingPoints },
                    correct: correctCount,
                    total,
                    accuracy: accuracyPercent(correctCount, total),
                    timeSpent: round1(s.timeSpent + effective / 1000),
                    streak,
                    maxStreak: Math.max(s.maxStreak, streak),
                    blockIndex: blockCompleted ? s.blockIndex + 1 : s.blockIndex,
                    servedAt: now,
                },
            });
            await recordTrainingAnswer(tx, userId, s.exerciseId, body.level, correct, now);
            const candidates = await trainingAnswerBadges(tx, {
                userId,
                sessionId: s.id,
                streak,
                blockCompleted,
                blockIndex: s.blockIndex,
                level: body.level,
                now,
            });
            const badges = await awardBadges(tx, userId, candidates, now);
            const blockCorrect = blockAnswers.filter((a) => a.correct).length + (correct ? 1 : 0);
            return {
                mode: 'TRAINING',
                correct,
                trainingPoints,
                trainingScore: updated.trainingScore,
                streakLocal: streak,
                tip: question.explanation ?? (correct ? 'Bien joué !' : `Presque ! La réponse est ${question.answer}.`),
                ...base,
                blockIndex: s.blockIndex,
                blockCompleted,
                blockAccuracy: blockCompleted ? accuracyPercent(blockCorrect, 3) : null,
                nextBlockIndex: updated.blockIndex,
                badges,
            };
        },
        { timeout: 20_000 },
    );
}

// ------------------------------------------------------------------ Fins de partie

export interface CompleteResult {
    sessionId: string;
    code: ExerciseCode;
    exerciseId: string;
    score: number;
    correct: number;
    total: number;
    accuracy: number;
    timeSpent: number;
    xpGained: number;
    playerLevel: number;
    badges: string[];
    eligible: boolean;
    finishedAt: Date;
    maxLevel: number;
}

/** Heuristiques 09-§4 couche 3 : mise en revue humaine (jamais de bannissement automatique). */
async function suspicious(tx: Tx, s: SessionWithCode, state: ArcadeRunState, answers: readonly Answer[], now: Date): Promise<boolean> {
    const avg = answers.reduce((sum, a) => sum + a.timeMs, 0) / Math.max(1, answers.length);
    const totalMs = answers.reduce((sum, a) => sum + a.timeMs, 0);
    if (avg < 600 && accuracyPercent(state.correct, state.total) > 95) return true;
    if (state.correct === 45 && totalMs < 60_000) return true;
    if (tooRegular(answers.filter((a) => !a.timedOut).map((a) => a.timeMs))) return true;
    const lastHour = await tx.session.count({
        where: { userId: s.userId, exerciseId: s.exerciseId, mode: 'ARCADE', createdAt: { gte: new Date(now.getTime() - 3600_000) } },
    });
    return lastHour > 20;
}

export async function completeSession(
    userId: string,
    id: string,
    assistedInput: boolean,
    now = new Date(),
): Promise<CompleteResult & { underReview: boolean; assisted: boolean; rankingChanged: boolean }> {
    const prisma = getPrisma();
    const result = await prisma.$transaction(
        async (tx) => {
            const s = await loadOwned(tx, id, userId, true);
            if (s.mode !== 'ARCADE') throw new GameError(409, 'MODE_MISMATCH', 'La validation de score est réservée à l’arcade.');
            assertOpen(s);
            const answers = await tx.answer.findMany({ where: { sessionId: s.id } });
            let state: ArcadeRunState;
            try {
                state = scoreArcadeRun(arcadeRecords(answers));
            } catch {
                state = scoreArcadeRun([]);
            }
            if (!state.finished) throw new GameError(409, 'SESSION_INCOMPLETE', 'Termine les 15 niveaux pour valider ton score.');
            if (state.score !== s.score || state.correct !== s.correct) {
                // 09-§4 couche 2 : score enregistré ≠ recalcul → session invalidée (hors transaction annulée).
                return { invalid: true as const, sessionId: s.id };
            }
            const flagged = await suspicious(tx, s, state, answers, now);
            const assisted = assistedInput || s.assisted;
            const xpGained = xpFromArcadeScore(state.score);
            const { level } = await creditXp(tx, userId, xpGained);
            const accuracy = accuracyPercent(state.correct, state.total);
            await tx.session.update({
                where: { id: s.id },
                data: { completed: true, finishedAt: now, xpGained, assisted, flagged, maxLevel: 15 },
            });
            await recordArcadeEnd(tx, userId, s.exerciseId, { score: state.score, accuracy, maxLevel: 15, completed: true, assisted, at: now });
            const candidates = await arcadeEndBadges(tx, { userId, completed: true, correct: state.correct, total: state.total, now });
            candidates.push(...(await accountBadges(tx, userId)));
            const badges = await awardBadges(tx, userId, candidates, now);
            const after = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { level: true } });
            const eligible = !assisted && !flagged && !s.offline && !s.keyboard;
            // 09-§1 : seules les parties arcade complètes, non assistées, non suspectes entrent au classement.
            const rankingChanged = eligible
                ? await upsertWeekBest(tx, {
                      userId,
                      exerciseId: s.exerciseId,
                      weekStart: weekStartOf(now),
                      score: state.score,
                      accuracy,
                      timeSpent: s.timeSpent,
                      maxLevel: 15,
                      sessionId: s.id,
                      finishedAt: now,
                  })
                : false;
            return {
                invalid: false as const,
                rankingChanged,
                sessionId: s.id,
                code: s.code,
                exerciseId: s.exerciseId,
                score: state.score,
                correct: state.correct,
                total: state.total,
                accuracy,
                timeSpent: s.timeSpent,
                xpGained,
                playerLevel: Math.max(level, after.level),
                badges,
                eligible,
                underReview: flagged,
                assisted,
                finishedAt: now,
                maxLevel: 15,
            };
        },
        { timeout: 20_000 },
    );
    if (result.invalid) {
        await prisma.session.update({ where: { id: result.sessionId }, data: { invalid: true, finishedAt: now } });
        throw new GameError(409, 'SESSION_INVALID', 'Score en vérification, reviens bientôt !');
    }
    return result;
}

async function finishTraining(tx: Tx, s: SessionWithCode, userId: string, now: Date, flag: 'stopped' | 'abandoned'): Promise<{ xpGained: number; playerLevel: number; badges: string[] }> {
    const { day } = utcDayBounds(now);
    const ledger = await tx.trainingXpDay.findUnique({ where: { userId_exerciseId_day: { userId, exerciseId: s.exerciseId, day } } });
    const recent = await tx.$queryRaw<Array<{ n: bigint }>>`
        SELECT count(*) AS n FROM "Answer" a JOIN "Session" x ON x."id" = a."sessionId"
        WHERE x."userId" = ${userId} AND a."mode" = 'TRAINING' AND a."createdAt" >= ${new Date(now.getTime() - 3600_000)}`;
    // 07-§9 : > 500 questions training/h → XP 0 + log (écrêtage, jamais de ban).
    const farming = Number(recent[0]?.n ?? 0) > FARM_ANSWERS_PER_HOUR;
    const xpGained = farming ? 0 : trainingXpWithCap(s.trainingScore, ledger?.xp ?? 0);
    if (xpGained > 0) {
        await tx.trainingXpDay.upsert({
            where: { userId_exerciseId_day: { userId, exerciseId: s.exerciseId, day } },
            create: { id: createId(), userId, exerciseId: s.exerciseId, day, xp: xpGained },
            update: { xp: { increment: xpGained } },
        });
    }
    const { level } = await creditXp(tx, userId, xpGained);
    await tx.session.update({
        where: { id: s.id },
        data: { finishedAt: now, xpGained, stopped: flag === 'stopped', abandoned: flag === 'abandoned', flagged: farming },
    });
    const candidates = [...(await regularityBadges(tx, userId, now)), ...(await accountBadges(tx, userId))];
    const badges = await awardBadges(tx, userId, candidates, now);
    return { xpGained, playerLevel: level, badges };
}

export async function stopSession(userId: string, id: string, now = new Date()): Promise<{
    mode: 'TRAINING';
    questions: number;
    correct: number;
    accuracy: number;
    trainingScore: number;
    xpGained: number;
    playerLevel: number;
    badges: string[];
    farming: boolean;
}> {
    const prisma = getPrisma();
    return prisma.$transaction(
        async (tx) => {
            const s = await loadOwned(tx, id, userId, true);
            if (s.mode !== 'TRAINING') throw new GameError(409, 'MODE_MISMATCH', 'L’arrêt est réservé à l’entraînement (en arcade : abandonner).');
            assertOpen(s);
            const done = await finishTraining(tx, s, userId, now, 'stopped');
            const after = await tx.session.findUniqueOrThrow({ where: { id: s.id }, select: { flagged: true } });
            return {
                mode: 'TRAINING' as const,
                questions: s.total,
                correct: s.correct,
                accuracy: accuracyPercent(s.correct, s.total),
                trainingScore: s.trainingScore,
                ...done,
                farming: after.flagged,
            };
        },
        { timeout: 20_000 },
    );
}

export async function abandonSession(userId: string, id: string, now = new Date()): Promise<{ mode: Mode; maxLevel: number; saved: true; xpGained: number; badges: string[] }> {
    const prisma = getPrisma();
    return prisma.$transaction(
        async (tx) => {
            const s = await loadOwned(tx, id, userId, true);
            assertOpen(s);
            if (s.mode === 'TRAINING') {
                const done = await finishTraining(tx, s, userId, now, 'abandoned');
                return { mode: s.mode, maxLevel: s.maxLevel, saved: true as const, xpGained: done.xpGained, badges: done.badges };
            }
            // 07-§4 : abandon arcade = progression partielle sauvegardée, jamais classé.
            const xpGained = xpFromArcadeScore(s.score);
            await creditXp(tx, userId, xpGained);
            await tx.session.update({ where: { id: s.id }, data: { abandoned: true, finishedAt: now, xpGained } });
            await recordArcadeEnd(tx, userId, s.exerciseId, {
                score: s.score,
                accuracy: accuracyPercent(s.correct, s.total),
                maxLevel: s.maxLevel,
                completed: false,
                assisted: s.assisted,
                at: now,
            });
            const badges = await awardBadges(tx, userId, await regularityBadges(tx, userId, now), now);
            return { mode: s.mode, maxLevel: s.maxLevel, saved: true as const, xpGained, badges };
        },
        { timeout: 20_000 },
    );
}

export function isUniqueViolation(err: unknown): boolean {
    return err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002';
}
