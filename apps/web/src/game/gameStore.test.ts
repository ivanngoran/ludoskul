import { describe, expect, it, vi } from 'vitest';
import { MAX_LEVEL, type ExerciseCode } from '@ludoskul/shared/catalog';
import { ApiError } from '../lib/api/client.js';
import type { ActiveSession, CompleteResponse, StopResponse } from '../lib/api/types.js';
import { LocalBackend, TIMEOUT_CHOICE, type AnswerInput, type AnswerOutcome, type GameBackend, type GameQuestion, type QuestionBatch } from './backend.js';
import { ANSWER_LOCK_MS, createGameStore, readyForArcade } from './gameStore.js';

/** Faux serveur : la bonne réponse est toujours la première option « A ». */
class FakeBackend implements GameBackend {
    readonly offline = false;
    lives = 3;
    score = 0;
    streak = 0;
    answers: AnswerInput[] = [];
    batches: Array<{ level: number; blockIndex: number }> = [];
    startError: unknown = null;
    active: ActiveSession | null = null;
    abandoned = 0;
    completed = 0;

    async start(p: { level: number; mode: 'ARCADE' | 'TRAINING' }) {
        if (this.startError) throw this.startError;
        return { sessionId: 's1', level: p.mode === 'ARCADE' ? 1 : p.level, blockIndex: 0 };
    }
    resume(s: ActiveSession) {
        return { sessionId: s.id, level: s.level, blockIndex: s.blockIndex, resumed: { score: s.score, streak: s.streak, correct: s.correct, total: s.total } };
    }
    async findActive() {
        return this.active;
    }
    async abandonActive() {
        this.abandoned += 1;
        this.startError = null;
    }
    async questions(p: { level: number; blockIndex: number }): Promise<QuestionBatch> {
        this.batches.push(p);
        this.lives = 3;
        const questions: GameQuestion[] = [0, 1, 2].map((i) => ({ index: i, hash: `h${p.level}-${p.blockIndex}-${i}`, prompt: `Q${i}`, options: ['A', 'B', 'C', 'D'], asset: null }));
        return { questions, timeLimitMs: 10_000, lives: 3 };
    }
    async answer(p: AnswerInput): Promise<AnswerOutcome> {
        this.answers.push(p);
        const correct = p.chosen === 'A';
        const points = correct ? 100 : 0;
        this.streak = correct ? this.streak + 1 : 0;
        if (!correct) this.lives -= 1;
        this.score += points;
        return { correct, correctAnswer: 'A', points, streak: this.streak, lives: this.lives, score: this.score, explanation: correct ? undefined : 'Parce que A.' };
    }
    async changeLevel() {}
    async complete(): Promise<CompleteResponse> {
        this.completed += 1;
        return { mode: 'ARCADE', score: this.score + 999, correct: 45, total: 45, accuracy: 100, xpGained: 120, badges: ['MARATHON'], ranking: { weekRank: 3 } };
    }
    async stop(): Promise<StopResponse> {
        return { mode: 'TRAINING', questions: this.answers.length, accuracy: 100, trainingScore: this.score, xpGained: 5, badges: [] };
    }
    async abandon() {}
}

function setup(mode: 'ARCADE' | 'TRAINING', level = 1) {
    let t = 1_000;
    const clock = { now: () => t, advance: (ms: number) => (t += ms) };
    const backend = new FakeBackend();
    const store = createGameStore({ code: 'ADD', mode, level, backend, now: clock.now });
    return { store, backend, clock };
}

/** Répond puis passe le verrou anti double-tap. */
async function play(s: ReturnType<typeof setup>, chosen: string) {
    s.clock.advance(ANSWER_LOCK_MS + 100);
    await s.store.getState().answer(chosen, 'mouse');
    s.store.getState().next();
}

describe('boucle de jeu — Arcade', () => {
    it('démarre au niveau 1 avec 3 vies et un chrono strict', async () => {
        const s = setup('ARCADE', 7);
        await s.store.getState().start('mouse');
        const st = s.store.getState();
        expect(st.phase).toBe('question');
        expect(st.level).toBe(1);
        expect(st.lives).toBe(3);
        expect(st.questions).toHaveLength(3);
        expect(st.questions[0]).not.toHaveProperty('answer');
    });

    it('bonne réponse : feedback, score serveur, série ; niveau terminé après 3 questions', async () => {
        const s = setup('ARCADE');
        await s.store.getState().start('touch');
        s.clock.advance(2_000);
        await s.store.getState().answer('A', 'touch');
        let st = s.store.getState();
        expect(st.phase).toBe('feedback');
        expect(st.feedback).toMatchObject({ correct: true, chosen: 'A', fast: true, timeMs: 2_000 });
        expect(st.score).toBe(100);
        expect(st.streak).toBe(1);
        expect(s.backend.answers[0]).toMatchObject({ inputMode: 'touch', timeMs: 2_000, level: 1, blockIndex: 0 });
        st.next();
        await play(s, 'A');
        await play(s, 'A');
        st = s.store.getState();
        expect(st.phase).toBe('levelDone');
        expect(st.lastLevelBonus).toBeGreaterThan(0);
        expect(st.score).toBe(300);
        await st.nextLevel();
        expect(s.store.getState()).toMatchObject({ phase: 'question', level: 2, qIndex: 0, lives: 3 });
    });

    it('verrou 400 ms : un double-tap ne compte qu’une réponse', async () => {
        const s = setup('ARCADE');
        await s.store.getState().start('mouse');
        s.clock.advance(1_000);
        await s.store.getState().answer('A', 'mouse');
        s.store.getState().next();
        s.clock.advance(ANSWER_LOCK_MS - 50);
        await s.store.getState().answer('A', 'mouse');
        expect(s.backend.answers).toHaveLength(1);
        expect(s.store.getState().phase).toBe('question');
        s.clock.advance(100);
        await s.store.getState().answer('A', 'mouse');
        expect(s.backend.answers).toHaveLength(2);
    });

    it('ignore une réponse pendant le feedback (pas de double envoi)', async () => {
        const s = setup('ARCADE');
        await s.store.getState().start('mouse');
        s.clock.advance(1_000);
        await s.store.getState().answer('B', 'mouse');
        s.clock.advance(1_000);
        await s.store.getState().answer('A', 'mouse');
        expect(s.backend.answers).toHaveLength(1);
    });

    it('temps écoulé : réponse TIMEOUT envoyée avec timeMs = limite, compte comme erreur', async () => {
        const s = setup('ARCADE');
        await s.store.getState().start('mouse');
        s.clock.advance(9_000);
        s.store.getState().tick('mouse');
        expect(s.backend.answers).toHaveLength(0);
        s.clock.advance(1_000);
        s.store.getState().tick('mouse');
        await vi.waitFor(() => expect(s.store.getState().phase).toBe('feedback'));
        expect(s.backend.answers[0]).toMatchObject({ chosen: TIMEOUT_CHOICE, timeMs: 10_000 });
        expect(s.store.getState().feedback).toMatchObject({ correct: false, timedOut: true, chosen: null, correctAnswer: 'A' });
        expect(s.store.getState().lives).toBe(2);
    });

    it('3 erreurs : niveau raté, on peut recommencer le niveau avec 3 vies', async () => {
        const s = setup('ARCADE');
        await s.store.getState().start('mouse');
        await play(s, 'B');
        await play(s, 'C');
        await play(s, 'D');
        const st = s.store.getState();
        expect(st.phase).toBe('levelFailed');
        expect(st.levelFailures).toBe(1);
        expect(st.streak).toBe(0);
        await st.retryLevel();
        expect(s.store.getState()).toMatchObject({ phase: 'question', level: 1, lives: 3 });
    });

    it('niveau 15 terminé : complete() et score final du serveur', async () => {
        const s = setup('ARCADE');
        await s.store.getState().start('mouse');
        for (let level = 1; level <= MAX_LEVEL; level++) {
            await play(s, 'A');
            await play(s, 'A');
            await play(s, 'A');
            if (level < MAX_LEVEL) await s.store.getState().nextLevel();
        }
        await vi.waitFor(() => expect(s.store.getState().phase).toBe('finished'));
        const st = s.store.getState();
        expect(s.backend.completed).toBe(1);
        expect(st.result?.badges).toEqual(['MARATHON']);
        expect(st.score).toBe(4500 + 999);
        expect(st.correctCount).toBe(45);
        expect(st.maxStreak).toBe(45);
    });

    it('pause interdite en Arcade', async () => {
        const s = setup('ARCADE');
        await s.store.getState().start('mouse');
        s.store.getState().pause();
        expect(s.store.getState().pausedAt).toBeNull();
    });

    it('409 SESSION_ACTIVE → écran Reprendre/Abandonner ; Reprendre garde le score', async () => {
        const s = setup('ARCADE');
        s.backend.startError = new ApiError(409, 'SESSION_ACTIVE', 'déjà en cours');
        s.backend.active = { id: 'old', exerciseCode: 'ADD', mode: 'ARCADE', level: 4, blockIndex: 0, score: 1234, streak: 2, lives: 3, correct: 9, total: 9 };
        await s.store.getState().start('mouse');
        expect(s.store.getState().phase).toBe('conflict');
        await s.store.getState().resumeConflict();
        expect(s.store.getState()).toMatchObject({ phase: 'question', level: 4, score: 1234, sessionId: 'old' });
    });

    it('409 → Abandonner puis nouvelle partie', async () => {
        const s = setup('ARCADE');
        s.backend.startError = new ApiError(409, 'SESSION_ACTIVE', 'déjà en cours');
        s.backend.active = { id: 'old', exerciseCode: 'ADD', mode: 'ARCADE', level: 4, blockIndex: 0, score: 1234, streak: 2, lives: 3, correct: 9, total: 9 };
        await s.store.getState().start('mouse');
        await s.store.getState().abandonConflict('mouse');
        expect(s.backend.abandoned).toBe(1);
        expect(s.store.getState()).toMatchObject({ phase: 'question', level: 1, score: 0, sessionId: 's1' });
    });

    it('erreur serveur → phase error avec message FR', async () => {
        const s = setup('ARCADE');
        s.backend.startError = new ApiError(0, 'NETWORK', 'Pas de connexion au serveur.');
        await s.store.getState().start('mouse');
        expect(s.store.getState()).toMatchObject({ phase: 'error', errorCode: 'NETWORK', error: 'Pas de connexion au serveur.' });
    });
});

describe('boucle de jeu — Entraînement', () => {
    it('blocs de 3 infinis, jamais de vies perdues, récap de bloc', async () => {
        const s = setup('TRAINING', 5);
        await s.store.getState().start('mouse');
        expect(s.store.getState().level).toBe(5);
        await play(s, 'B');
        await play(s, 'A');
        await play(s, 'A');
        let st = s.store.getState();
        expect(st.phase).toBe('blockDone');
        expect(st.lives).toBe(3);
        expect(st.blocks).toEqual([{ level: 5, correct: 2, answered: 3, fast: 2, timeMs: 1_500 }]);
        await st.continueBlock();
        st = s.store.getState();
        expect(st).toMatchObject({ phase: 'question', blockIndex: 1, level: 5 });
        expect(s.backend.batches.at(-1)).toEqual({ level: 5, blockIndex: 1 });
    });

    it('pause : le temps de pause n’est pas compté et on ne peut pas répondre', async () => {
        const s = setup('TRAINING', 2);
        await s.store.getState().start('mouse');
        s.clock.advance(1_000);
        s.store.getState().pause();
        s.clock.advance(30_000);
        await s.store.getState().answer('A', 'mouse');
        expect(s.backend.answers).toHaveLength(0);
        s.store.getState().resume();
        s.clock.advance(500);
        expect(s.store.getState().elapsedMs()).toBe(1_500);
        await s.store.getState().answer('A', 'mouse');
        expect(s.backend.answers[0]?.timeMs).toBe(1_500);
    });

    it('pas de timeout automatique (chrono indicatif)', async () => {
        const s = setup('TRAINING', 1);
        await s.store.getState().start('mouse');
        s.clock.advance(60_000);
        s.store.getState().tick('mouse');
        expect(s.backend.answers).toHaveLength(0);
        expect(s.store.getState().phase).toBe('question');
    });

    it('changer de niveau seulement entre deux blocs', async () => {
        const s = setup('TRAINING', 3);
        await s.store.getState().start('mouse');
        await s.store.getState().changeLevel(9);
        expect(s.store.getState().level).toBe(3);
        await play(s, 'A');
        await play(s, 'A');
        await play(s, 'A');
        await s.store.getState().changeLevel(9);
        expect(s.store.getState()).toMatchObject({ phase: 'question', level: 9, blockIndex: 0 });
    });

    it('Terminer : résultat d’entraînement', async () => {
        const s = setup('TRAINING', 3);
        await s.store.getState().start('mouse');
        await play(s, 'A');
        await s.store.getState().stop();
        expect(s.store.getState().phase).toBe('finished');
        expect(s.store.getState().trainingResult).toMatchObject({ mode: 'TRAINING', questions: 1 });
    });

    it('readyForArcade : 2 derniers blocs ≥ 80 % au même niveau', () => {
        const b = (level: number, correct: number) => ({ level, correct, answered: 3, fast: 0, timeMs: 0 });
        expect(readyForArcade([b(4, 3), b(4, 3)], 4)).toBe(true);
        expect(readyForArcade([b(4, 3), b(4, 2)], 4)).toBe(false);
        expect(readyForArcade([b(3, 3), b(4, 3)], 4)).toBe(false);
        expect(readyForArcade([b(4, 3)], 4)).toBe(false);
    });
});

describe('mode hors ligne (LocalBackend)', () => {
    it('Arcade refusée hors ligne', async () => {
        const store = createGameStore({ code: 'ADD', mode: 'ARCADE', level: 1, backend: new LocalBackend() });
        await store.getState().start('mouse');
        expect(store.getState()).toMatchObject({ phase: 'error', errorCode: 'OFFLINE_ARCADE' });
    });

    it('code inconnu sans générateur → « bientôt »', async () => {
        const store = createGameStore({ code: 'NOPE' as ExerciseCode, mode: 'TRAINING', level: 1, backend: new LocalBackend() });
        await store.getState().start('mouse');
        expect(store.getState().errorCode).toBe('NOT_PLAYABLE');
    });

    it('Entraînement local : questions générées, correction locale, réponses mises en file', async () => {
        const records: unknown[] = [];
        let t = 0;
        const backend = new LocalBackend((r) => records.push(r), 'local-test');
        const store = createGameStore({ code: 'ADD', mode: 'TRAINING', level: 4, backend, now: () => t });
        await store.getState().start('mouse');
        const st = store.getState();
        expect(st.offline).toBe(true);
        expect(st.questions).toHaveLength(3);
        const q = st.questions[0] as GameQuestion;
        expect(q.options.length).toBeGreaterThanOrEqual(2);
        expect(q).not.toHaveProperty('answer');
        t += 1_000;
        await store.getState().answer(q.options[0] as string, 'mouse');
        const fb = store.getState().feedback;
        expect(fb?.correctAnswer).toBeTruthy();
        expect(q.options).toContain(fb?.correctAnswer);
        expect(fb?.correct).toBe(q.options[0] === fb?.correctAnswer);
        expect(records).toHaveLength(1);
        expect(records[0]).toMatchObject({ exerciseCode: 'ADD', level: 4, blockIndex: 0, questionHash: q.hash, timeMs: 1_000 });
        await store.getState().stop();
        expect(store.getState().trainingResult).toMatchObject({ mode: 'TRAINING', questions: 1 });
    });

    it('même graine → mêmes questions (rejouable, sans tricher sur le hash)', async () => {
        const a = new LocalBackend(undefined, 'seed-x');
        const b = new LocalBackend(undefined, 'seed-x');
        await a.start({ code: 'TAB', mode: 'TRAINING', level: 6 });
        await b.start({ code: 'TAB', mode: 'TRAINING', level: 6 });
        const qa = await a.questions({ level: 6, blockIndex: 2 });
        const qb = await b.questions({ level: 6, blockIndex: 2 });
        expect(qa.questions.map((q) => q.hash)).toEqual(qb.questions.map((q) => q.hash));
        const other = await a.questions({ level: 6, blockIndex: 3 });
        expect(other.questions.map((q) => q.hash)).not.toEqual(qa.questions.map((q) => q.hash));
    });
});
