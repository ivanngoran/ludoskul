import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { Redis } from 'ioredis';
import {
    EXERCISES,
    arcadeSeed,
    generateQuestions,
    hasGenerator,
    scoreArcadeRun,
    trainingSeed,
    xpFromArcadeScore,
    sha256Hex,
    type ExerciseCode,
} from '@ludoskul/shared';
import { buildApp } from './app.js';
import { pseudoTail } from './test/helpers.js';

/**
 * BE-3 → BE-6 : sessions persistées + anti-triche + XP/badges (07, 08-§3, 09-§4) — DB live.
 * Les bonnes réponses sont recalculées ici depuis le seed SECRET lu en base (le client ne l'a jamais).
 */

// Corps JSON des réponses (contrats vérifiés par les assertions, pas par le typage).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = any;

/** Accès indexé sûr (tests) : échoue explicitement au lieu d'une assertion non nulle. */
function must<T>(value: T | undefined | null, what = 'valeur'): T {
    if (value === undefined || value === null) throw new Error(`${what} manquante`);
    return value;
}

const dbReady = (process.env.DATABASE_URL ?? '').length > 0;
type App = Awaited<ReturnType<typeof buildApp>>;
interface Question {
    index: number;
    hash: string;
    prompt: string;
    options: string[];
    answer?: string;
}

function uniq(prefix: string): string {
    return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

describe.runIf(dbReady)('Sessions de jeu persistées + anti-triche', () => {
    let prisma: PrismaClient;
    let app: App;
    const userIds: string[] = [];

    beforeAll(async () => {
        process.env.JWT_SECRET ??= 'test-jwt-secret-32-chars-minimum-xxxx';
        process.env.JWT_REFRESH_SECRET ??= 'test-refresh-secret-32-chars-min-xxxx';
        process.env.REDIS_KEY_PREFIX = `test:${uniq('game')}:`;
        prisma = new PrismaClient();
        app = await buildApp();
    });

    afterAll(async () => {
        for (const id of userIds) await prisma.user.delete({ where: { id } }).catch(() => undefined);
        await app?.close();
        await prisma?.$disconnect();
    });

    /**
     * Joueur invité. Revue E5 : un invité n'est jamais public au classement ; `public: true` simule
     * un compte ayant attesté 15+ (cas nominal des tests de classement).
     */
    async function guest(opts: { public?: boolean } = { public: true }): Promise<{ id: string; token: string; pseudo: string }> {
        const pseudo = `G_${pseudoTail(8)}`;
        const res = await app.inject({ method: 'POST', url: '/api/auth/guest', payload: { pseudo } });
        expect(res.statusCode).toBe(201);
        const id = res.json().user.id as string;
        userIds.push(id);
        expect((await prisma.user.findUniqueOrThrow({ where: { id } })).rankingPublic).toBe(false);
        if (opts.public) await prisma.user.update({ where: { id }, data: { rankingPublic: true, ageConfirmedAt: new Date(), termsVersion: 'v1' } });
        return { id, token: res.json().accessToken as string, pseudo: res.json().user.pseudo as string };
    }

    async function call(token: string, method: 'GET' | 'POST' | 'PUT', url: string, payload?: unknown): Promise<{ status: number; body: Record<string, Json> }> {
        const res = await app.inject({ method, url, headers: { authorization: `Bearer ${token}` }, ...(payload === undefined ? {} : { payload: payload as object }) });
        return { status: res.statusCode, body: res.json() };
    }

    async function create(token: string, exerciseCode: ExerciseCode, mode: 'ARCADE' | 'TRAINING', level?: number): Promise<string> {
        const res = await call(token, 'POST', '/api/sessions', { exerciseCode, mode, inputMode: 'mouse', ...(level ? { level } : {}) });
        expect(res.status).toBe(201);
        return res.body.sessionId as string;
    }

    /** Bonnes réponses du bloc, depuis le seed secret (accès DB réservé au test). */
    async function truth(sessionId: string, level: number, block = 0): Promise<Array<{ hash: string; answer: string; options: string[] }>> {
        const s = await prisma.session.findUniqueOrThrow({ where: { id: sessionId }, include: { exercise: { select: { code: true } } } });
        const code = s.exercise.code as ExerciseCode;
        // Arcade : `block` = tentative du niveau (nouveau seed après un échec, 07-§4) ; par défaut la tentative en cours.
        const attempt = s.mode === 'ARCADE' && s.level === level ? s.blockIndex : block;
        const base = arcadeSeed(s.seedBase, code, level);
        const seed = s.mode === 'ARCADE' ? (attempt === 0 ? base : sha256Hex(`${base}:retry:${attempt}`)) : trainingSeed(s.seedBase, code, level, block);
        return generateQuestions(code, level, seed);
    }

    function wrongOf(q: { answer: string; options: string[] }): string {
        const w = q.options.find((o) => o !== q.answer);
        if (!w) throw new Error('pas de mauvaise option');
        return w;
    }

    async function answer(token: string, sessionId: string, body: Record<string, unknown>): Promise<{ status: number; body: Record<string, Json> }> {
        return call(token, 'POST', `/api/sessions/${sessionId}/answers`, { inputMode: 'mouse', timeMs: 1500, ...body });
    }

    /** Joue un niveau arcade : `wrong` = index des questions ratées volontairement. */
    /** Temps de réponse humain : 1,5 s ± variation déterministe (sinon l'heuristique « trop régulier » se déclenche). */
    function humanTime(level: number, index: number): number {
        return 1500 + (((level * 3 + index) * 97) % 1200) - 600;
    }

    async function playArcadeLevel(token: string, sessionId: string, level: number, wrong: number[] = [], fixedTimeMs?: number): Promise<Array<Record<string, Json>>> {
        const served = await call(token, 'GET', `/api/sessions/${sessionId}/questions?level=${level}`);
        expect(served.status).toBe(200);
        const real = await truth(sessionId, level);
        const out: Array<Record<string, Json>> = [];
        for (let i = served.body.nextIndex as number; i < 3; i++) {
            const q = must(real[i]);
            const timeMs = fixedTimeMs ?? humanTime(level, i);
            const res = await answer(token, sessionId, { level, index: i, questionHash: q.hash, chosen: wrong.includes(i) ? wrongOf(q) : q.answer, timeMs });
            expect(res.status).toBe(200);
            out.push(res.body);
            if (res.body.levelFailed) break;
        }
        return out;
    }

    it('arcade complète 15/15 : score recalculé serveur, XP, badges, classement + ZSET Redis', async () => {
        const u = await guest();
        const id = await create(u.token, 'ADD', 'ARCADE');
        let last: Record<string, Json> = {};
        for (let level = 1; level <= 15; level++) {
            const results = await playArcadeLevel(u.token, id, level);
            last = must(results.at(-1));
            expect(last.levelCompleted).toBe(true);
        }
        expect(last.finished).toBe(true);
        expect(last.nextLevel).toBeNull();
        const records = Array.from({ length: 45 }, (_, i) => ({ level: Math.floor(i / 3) + 1, questionIndex: i % 3, correct: true, timeMs: humanTime(Math.floor(i / 3) + 1, i % 3) }));
        const expected = scoreArcadeRun(records);
        // Plus de questions une fois les 15 niveaux réussis : il reste à valider.
        const more = await call(u.token, 'GET', `/api/sessions/${id}/questions`);
        expect(more.status).toBe(409);

        const done = await call(u.token, 'POST', `/api/sessions/${id}/complete`, {});
        expect(done.status).toBe(200);
        expect(done.body).toMatchObject({ mode: 'ARCADE', score: expected.score, correct: 45, total: 45, accuracy: 100, underReview: false });
        expect(done.body.xpGained).toBe(xpFromArcadeScore(expected.score));
        expect(done.body.badges).toEqual(expect.arrayContaining(['MARATHON', 'PERFECT']));
        expect(done.body.ranking).toMatchObject({ exerciseCode: 'ADD', weekScore: expected.score, public: true });
        expect(done.body.ranking.weekRank).toBeGreaterThanOrEqual(1);

        const user = await prisma.user.findUniqueOrThrow({ where: { id: u.id } });
        expect(user.xp).toBeGreaterThanOrEqual(done.body.xpGained);
        expect(user.level).toBe(Math.floor(Math.sqrt(user.xp / 100)) + 1);
        const again = await call(u.token, 'POST', `/api/sessions/${id}/complete`, {});
        expect(again.status).toBe(409);

        const top = await app.inject({ method: 'GET', url: '/api/ranking/ADD?limit=100' });
        expect(top.statusCode).toBe(200);
        expect(top.json().entries.some((e: { pseudo: string }) => e.pseudo === u.pseudo)).toBe(true);
        // Aucune donnée personnelle hors pseudo/avatar/pays.
        expect(Object.keys(top.json().entries[0]).sort()).toEqual(['accuracy', 'avatarId', 'country', 'isMe', 'pseudo', 'rank', 'score', 'timeSpent']);
        const me = await call(u.token, 'GET', '/api/ranking/ADD/me');
        expect(me.status).toBe(200);
        expect(me.body.me).toMatchObject({ rank: done.body.ranking.weekRank, score: expected.score, public: true });
        expect(me.body.around.some((e: { isMe: boolean }) => e.isMe)).toBe(true);

        const redis = new Redis(process.env.REDIS_URL ?? 'redis://localhost:6379', { lazyConnect: true });
        await redis.connect();
        const keys = await redis.keys(`${process.env.REDIS_KEY_PREFIX}rank:ADD:*`);
        expect(keys.length).toBe(1);
        expect(await redis.zscore(must(keys[0]), u.id)).not.toBeNull();
        await redis.del(...keys);
        await redis.quit();

        const progress = await call(u.token, 'GET', '/api/progress');
        expect(progress.body.progress.find((p: { exerciseCode: string }) => p.exerciseCode === 'ADD')).toMatchObject({
            bestScoreArcade: expected.score,
            maxLevelArcade: 15,
            totalSessionsArcade: 1,
        });
        const list = await call(u.token, 'GET', '/api/exercises');
        expect(list.body.exercises.find((e: { code: string }) => e.code === 'ADD').bestScoreArcade).toBe(expected.score);
        const badges = await call(u.token, 'GET', '/api/badges');
        expect(badges.body.badges.find((b: { code: string }) => b.code === 'MARATHON')).toMatchObject({ earned: true });
    }, 120_000);

    it('heuristiques 09-§4 : run « bot » (45/45 en < 600 ms) mis en revue, hors classement ; partie assistée hors Top', async () => {
        const bot = await guest();
        const id = await create(bot.token, 'TIME', 'ARCADE');
        for (let level = 1; level <= 15; level++) await playArcadeLevel(bot.token, id, level, [], 300);
        const done = await call(bot.token, 'POST', `/api/sessions/${id}/complete`, {});
        expect(done.status).toBe(200);
        expect(done.body).toMatchObject({ underReview: true, ranking: null, correct: 45 });
        expect((await prisma.session.findUniqueOrThrow({ where: { id } })).flagged).toBe(true);
        expect(await prisma.ranking.count({ where: { userId: bot.id } })).toBe(0);

        const kid = await guest();
        const sid = await create(kid.token, 'TIME', 'ARCADE');
        for (let level = 1; level <= 15; level++) await playArcadeLevel(kid.token, sid, level, level === 4 ? [1] : []);
        const assisted = await call(kid.token, 'POST', `/api/sessions/${sid}/complete`, { assisted: true });
        expect(assisted.status).toBe(200);
        expect(assisted.body).toMatchObject({ underReview: false, ranking: null, correct: 44 });
        expect(await prisma.ranking.count({ where: { userId: kid.id } })).toBe(0);
        // Meilleur score perso réservé aux parties non assistées (09-§1).
        expect((await prisma.progress.findFirstOrThrow({ where: { userId: kid.id } })).bestScoreArcade).toBe(0);
    }, 120_000);

    it('arcade niveau échoué à 0 vie : on réessaie le niveau avec de nouvelles questions, score conservé, COMEBACK', async () => {
        const u = await guest();
        const id = await create(u.token, 'TAB', 'ARCADE');
        await playArcadeLevel(u.token, id, 1);
        const firstTry = await truth(id, 2);
        const results = await playArcadeLevel(u.token, id, 2, [0, 1, 2]);
        const last = must(results.at(-1));
        expect(last).toMatchObject({ levelFailed: true, attempt: 1, lives: 3, finished: false, correct: false });
        expect(typeof last.correctAnswer).toBe('string');
        const scoreAfterFail = last.score as number;
        let s = await prisma.session.findUniqueOrThrow({ where: { id } });
        expect(s.finishedAt).toBeNull();
        expect(s.blockIndex).toBe(1);
        // L'ancienne tentative est refusée ; la nouvelle a un autre seed.
        const stale = await answer(u.token, id, { level: 2, index: 0, questionHash: must(firstTry[0]).hash, chosen: must(firstTry[0]).answer });
        expect(stale.status).toBe(422);
        const retry = await truth(id, 2);
        expect(retry.map((q) => q.hash)).not.toEqual(firstTry.map((q) => q.hash));
        // Deuxième échec puis réussite à la 3e tentative → COMEBACK.
        await playArcadeLevel(u.token, id, 2, [0, 1, 2]);
        const won = await playArcadeLevel(u.token, id, 2);
        const end = must(won.at(-1));
        expect(end).toMatchObject({ levelCompleted: true, levelFailed: false, nextLevel: 3, lives: 3 });
        expect(end.score as number).toBeGreaterThan(scoreAfterFail);
        expect(end.badges).toContain('COMEBACK');
        s = await prisma.session.findUniqueOrThrow({ where: { id } });
        expect(s).toMatchObject({ level: 3, blockIndex: 0, levelsCleared: 2 });
        // Abandon : progression partielle sauvegardée, jamais classée.
        const ab = await call(u.token, 'POST', `/api/sessions/${id}/abandon`, {});
        expect(ab.status).toBe(200);
        expect(await prisma.ranking.count({ where: { userId: u.id } })).toBe(0);
        await create(u.token, 'TAB', 'ARCADE');
    });

    it('training multi-blocs + changement de niveau + stop : XP réduite, jamais de vie ni de classement', async () => {
        const u = await guest();
        const id = await create(u.token, 'ADD', 'TRAINING', 2);
        for (const block of [0, 1]) {
            const served = await call(u.token, 'GET', `/api/sessions/${id}/questions?level=2&block=${block}`);
            expect(served.status).toBe(200);
            expect(served.body).toMatchObject({ mode: 'TRAINING', indicative: true, blockIndex: block, lives: 0 });
            const real = await truth(id, 2, block);
            for (let i = 0; i < 3; i++) {
                const res = await answer(u.token, id, { level: 2, blockIndex: block, index: i, questionHash: must(real[i]).hash, chosen: i === 1 ? wrongOf(must(real[i])) : must(real[i]).answer, timeMs: 30_000 });
                expect(res.status).toBe(200);
                expect(res.body.mode).toBe('TRAINING');
                if (i === 2) expect(res.body).toMatchObject({ blockCompleted: true, nextBlockIndex: block + 1 });
            }
        }
        const changed = await call(u.token, 'POST', `/api/sessions/${id}/training-level`, { level: 4 });
        expect(changed.status).toBe(200);
        expect(changed.body).toMatchObject({ level: 4, blockIndex: 2 });
        const served = await call(u.token, 'GET', `/api/sessions/${id}/questions?level=4&block=2`);
        expect(served.status).toBe(200);
        const real = await truth(id, 4, 2);
        await answer(u.token, id, { level: 4, blockIndex: 2, index: 0, questionHash: must(real[0]).hash, chosen: must(real[0]).answer });
        // Changement de niveau interdit au milieu d'un bloc.
        const mid = await call(u.token, 'POST', `/api/sessions/${id}/training-level`, { level: 5 });
        expect(mid.status).toBe(409);
        expect(mid.body.error.code).toBe('BLOCK_IN_PROGRESS');
        const stop = await call(u.token, 'POST', `/api/sessions/${id}/stop`, {});
        expect(stop.status).toBe(200);
        expect(stop.body).toMatchObject({ mode: 'TRAINING', questions: 7, correct: 5 });
        expect(stop.body.xpGained).toBe(Math.min(Math.floor(stop.body.trainingScore / 50), 200));
        const after = await answer(u.token, id, { level: 4, blockIndex: 2, index: 1, questionHash: must(real[1]).hash, chosen: must(real[1]).answer });
        expect(after.status).toBe(409);
        const progress = await prisma.progress.findFirstOrThrow({ where: { userId: u.id } });
        expect(progress.trainingQuestions).toBe(7);
        expect(progress.trainingLevelsPracticed).toEqual([2, 4]);
        expect(progress.bestScoreArcade).toBe(0);
        expect(await prisma.ranking.count({ where: { userId: u.id } })).toBe(0);
        const stats = await call(u.token, 'GET', '/api/stats');
        expect(stats.status).toBe(200);
        expect(stats.body.totals).toMatchObject({ questionsTraining: 7, sessionsArcade: 0, streakDays: 1 });
        expect(stats.body.lastSessions[0]).toMatchObject({ id, mode: 'TRAINING', stopped: true });
    });

    it('reprise : 1 session active par exo/mode (409 + id), état et réponses déjà données restitués sans fuite', async () => {
        const u = await guest();
        const id = await create(u.token, 'SUB', 'ARCADE');
        const first = await call(u.token, 'GET', `/api/sessions/${id}/questions?level=1`);
        expect(first.status).toBe(200);
        // Jamais la réponse ni l'explication avant d'avoir répondu ; seed exposé = empreinte opaque.
        for (const q of first.body.questions as Question[]) {
            expect(q).not.toHaveProperty('answer');
            expect(q).not.toHaveProperty('explanation');
            expect(q.options).toHaveLength(4);
        }
        const secret = await prisma.session.findUniqueOrThrow({ where: { id } });
        expect(JSON.stringify(first.body)).not.toContain(secret.seedBase);
        expect(first.body.seed).not.toBe(arcadeSeed(secret.seedBase, 'SUB', 1));
        const real = await truth(id, 1);
        const res = await answer(u.token, id, { level: 1, index: 0, questionHash: must(real[0]).hash, chosen: wrongOf(must(real[0])) });
        expect(res.body).toMatchObject({ correct: false, lives: 2, correctAnswer: must(real[0]).answer });

        const dup = await call(u.token, 'POST', '/api/sessions', { exerciseCode: 'SUB', mode: 'ARCADE', inputMode: 'touch' });
        expect(dup.status).toBe(409);
        expect(dup.body.error).toMatchObject({ code: 'SESSION_ACTIVE', details: { activeSessionId: id } });
        const active = await call(u.token, 'GET', '/api/sessions/active');
        expect(active.body.sessions).toEqual([expect.objectContaining({ id, exerciseCode: 'SUB', mode: 'ARCADE', level: 1, nextIndex: 1, lives: 2 })]);
        const resumed = await call(u.token, 'GET', `/api/sessions/${id}/questions`);
        expect(resumed.body).toMatchObject({ nextIndex: 1, lives: 2 });
        expect(resumed.body.answered).toEqual([expect.objectContaining({ index: 0, correct: false, correctAnswer: must(real[0]).answer })]);
        expect(resumed.body.questions.map((q: Question) => q.hash)).toEqual(first.body.questions.map((q: Question) => q.hash));

        const abandon = await call(u.token, 'POST', `/api/sessions/${id}/abandon`, {});
        expect(abandon.status).toBe(200);
        expect(abandon.body).toMatchObject({ mode: 'ARCADE', saved: true });
        expect((await call(u.token, 'GET', '/api/sessions/active')).body.sessions).toEqual([]);
    });

    it('anti-triche : hash, doublon, saut de niveau, ordre, chrono client et serveur, option inventée, clavier', async () => {
        const u = await guest();
        const id = await create(u.token, 'ADD', 'ARCADE');
        const real = await truth(id, 1);
        const notServed = await answer(u.token, id, { level: 1, index: 0, questionHash: must(real[0]).hash, chosen: must(real[0]).answer });
        expect(notServed.status).toBe(422);
        expect(notServed.body.error).toMatchObject({ code: 'ANSWER_REJECTED', details: { reason: 'QUESTIONS_NOT_SERVED' } });
        await call(u.token, 'GET', `/api/sessions/${id}/questions?level=1`);

        const reasons = async (body: Record<string, unknown>): Promise<string> => {
            const r = await answer(u.token, id, body);
            expect(r.status).toBe(422);
            expect(r.body.error.code).toBe('ANSWER_REJECTED');
            return r.body.error.details.reason as string;
        };
        expect(await reasons({ level: 1, index: 0, questionHash: 'f'.repeat(16), chosen: must(real[0]).answer })).toBe('HASH_MISMATCH');
        expect(await reasons({ level: 1, index: 0, questionHash: must(real[0]).hash, chosen: '999999' })).toBe('INVALID_OPTION');
        expect(await reasons({ level: 2, index: 0, questionHash: must(real[0]).hash, chosen: must(real[0]).answer })).toBe('LEVEL_MISMATCH');
        expect(await reasons({ level: 1, index: 2, questionHash: must(real[2]).hash, chosen: must(real[2]).answer })).toBe('OUT_OF_ORDER');
        expect(await reasons({ level: 1, index: 0, questionHash: must(real[0]).hash, chosen: must(real[0]).answer, timeMs: 11_001 })).toBe('TIME_EXPIRED');
        const locked = await call(u.token, 'GET', `/api/sessions/${id}/questions?level=2`);
        expect(locked.status).toBe(409);
        expect(locked.body.error.code).toBe('LEVEL_LOCKED');
        const kb = await answer(u.token, id, { level: 1, index: 0, questionHash: must(real[0]).hash, chosen: must(real[0]).answer, inputMode: 'keyboard' });
        expect(kb.status).toBe(422);
        expect(kb.body.error.code).toBe('KEYBOARD_NOT_ALLOWED');
        const extra = await answer(u.token, id, { level: 1, index: 0, questionHash: must(real[0]).hash, chosen: must(real[0]).answer, correct: true });
        expect(extra.status).toBe(400);
        expect(extra.body.error.code).toBe('VALIDATION_ERROR');

        const ok = await answer(u.token, id, { level: 1, index: 0, questionHash: must(real[0]).hash, chosen: must(real[0]).answer, timeMs: 1200 });
        expect(ok.status).toBe(200);
        expect(ok.body).toMatchObject({ correct: true, lives: 3, streak: 1 });
        const twice = await answer(u.token, id, { level: 1, index: 0, questionHash: must(real[0]).hash, chosen: must(real[0]).answer });
        expect(twice.status).toBe(409);
        expect(twice.body.error.code).toBe('ALREADY_ANSWERED');

        // Chrono serveur : question distribuée il y a 20 s, le client prétend 1 s → rejet.
        await prisma.session.update({ where: { id }, data: { servedAt: new Date(Date.now() - 20_000) } });
        expect(await reasons({ level: 1, index: 1, questionHash: must(real[1]).hash, chosen: must(real[1]).answer, timeMs: 1000 })).toBe('TIME_EXPIRED');
        // Temps retenu jamais plus court que le temps serveur (moins la marge d'interface).
        await prisma.session.update({ where: { id }, data: { servedAt: new Date(Date.now() - 9_000) } });
        const slow = await answer(u.token, id, { level: 1, index: 1, questionHash: must(real[1]).hash, chosen: must(real[1]).answer, timeMs: 100 });
        expect(slow.status).toBe(200);
        const stored = await prisma.answer.findFirstOrThrow({ where: { sessionId: id, questionIndex: 1 } });
        expect(stored.timeMs).toBeGreaterThanOrEqual(4_900);
        expect(slow.body.fast).toBe(false);
        // Temps écoulé déclaré (timedOut) : compté faux, une vie en moins (bonus niveau = 2 vies), pas de rejet ;
        // le niveau suivant repart avec 3 vies (07).
        const timeout = await answer(u.token, id, { level: 1, index: 2, questionHash: must(real[2]).hash, timedOut: true, timeMs: 10_000 });
        expect(timeout.status).toBe(200);
        expect(timeout.body).toMatchObject({ correct: false, timedOut: true, lives: 3, levelCompleted: true, nextLevel: 2, levelBonus: 100 + 1 * 20 + 2 * 50 });

        // Le score n'est jamais lu depuis le client : une partie arcade non finie ne se valide pas.
        const early = await call(u.token, 'POST', `/api/sessions/${id}/complete`, {});
        expect(early.status).toBe(409);
        expect(early.body.error.code).toBe('SESSION_INCOMPLETE');
        const forged = await call(u.token, 'POST', `/api/sessions/${id}/complete`, { score: 999_999 });
        expect(forged.status).toBe(400);

        const kbCreate = await call(u.token, 'POST', '/api/sessions', { exerciseCode: 'ADD', mode: 'ARCADE', inputMode: 'keyboard' });
        expect(kbCreate.status).toBe(422);
        expect(kbCreate.body.error.code).toBe('KEYBOARD_NOT_ALLOWED');
        const unavailable = EXERCISES.find((e) => !hasGenerator(e.code));
        if (unavailable) {
            const r = await call(u.token, 'POST', '/api/sessions', { exerciseCode: unavailable.code, mode: 'TRAINING', inputMode: 'touch' });
            expect(r.status).toBe(503);
            expect(r.body.error.code).toBe('EXERCISE_UNAVAILABLE');
        }
        const arcadeLevel = await call(u.token, 'POST', '/api/sessions', { exerciseCode: 'SUB', mode: 'ARCADE', inputMode: 'mouse', level: 7 });
        expect(arcadeLevel.status).toBe(400);
    });

    it('IDOR : la session et l’export d’un autre joueur sont introuvables (404, jamais 403)', async () => {
        const a = await guest();
        const b = await guest();
        const id = await create(a.token, 'ADD', 'TRAINING', 1);
        await call(a.token, 'GET', `/api/sessions/${id}/questions`);
        const real = await truth(id, 1);
        for (const [method, url, payload] of [
            ['GET', `/api/sessions/${id}/questions`, undefined],
            ['POST', `/api/sessions/${id}/answers`, { level: 1, index: 0, questionHash: must(real[0]).hash, chosen: must(real[0]).answer, timeMs: 1000, inputMode: 'mouse' }],
            ['POST', `/api/sessions/${id}/training-level`, { level: 3 }],
            ['POST', `/api/sessions/${id}/stop`, {}],
            ['POST', `/api/sessions/${id}/abandon`, {}],
            ['POST', `/api/sessions/${id}/complete`, {}],
        ] as const) {
            const r = await call(b.token, method, url, payload);
            expect(r.status).toBe(404);
            expect(r.body.error.code).toBe('NOT_FOUND');
        }
        expect((await call(b.token, 'GET', '/api/sessions/active')).body.sessions).toEqual([]);
        const foreign = await call(b.token, 'GET', `/api/export?childId=${a.id}`);
        expect(foreign.status).toBe(404);
        const own = await call(b.token, 'GET', '/api/export');
        expect(own.status).toBe(200);
        expect(JSON.stringify(own.body)).not.toContain(id);
        // Rien n'a été modifié côté A.
        expect(await prisma.answer.count({ where: { sessionId: id } })).toBe(0);

        const res = await answer(a.token, id, { level: 1, index: 0, questionHash: must(real[0]).hash, chosen: must(real[0]).answer });
        expect(res.status).toBe(200);
        const exp = await call(a.token, 'GET', '/api/export');
        expect(exp.status).toBe(200);
        expect(exp.body).toMatchObject({ version: 'ludoskul-export-v1', profile: { id: a.id, pseudo: a.pseudo } });
        expect(exp.body.sessions[0]).toMatchObject({ id, exerciseCode: 'ADD', mode: 'TRAINING' });
        const raw = JSON.stringify(exp.body);
        const secret = await prisma.session.findUniqueOrThrow({ where: { id } });
        for (const forbidden of [secret.seedBase, must(real[0]).hash, 'seedBase', 'questionHash', 'passwordHash', 'refreshTokenHash', 'tokenHash', 'providerSub', 'phoneHash']) {
            expect(raw).not.toContain(forbidden);
        }
    });

    it('requêtes sans Bearer → 401 ; id inconnu → 404', async () => {
        for (const url of ['/api/sessions/active', '/api/progress', '/api/stats', '/api/daily', '/api/export']) {
            const r = await app.inject({ method: 'GET', url });
            expect(r.statusCode).toBe(401);
        }
        const u = await guest();
        const r = await call(u.token, 'GET', '/api/sessions/does-not-exist/questions');
        expect(r.status).toBe(404);
    });
});

describe.runIf(dbReady)('Limites par route (08-§7)', () => {
    it('POST /api/sessions arcade : 10/min/utilisateur → 429 RATE_LIMITED FR', async () => {
        process.env.JWT_SECRET ??= 'test-jwt-secret-32-chars-minimum-xxxx';
        process.env.RATE_LIMIT_MAX = '1000';
        const prisma = new PrismaClient();
        const app = await buildApp();
        let userId = '';
        try {
            const g = await app.inject({ method: 'POST', url: '/api/auth/guest', payload: { pseudo: uniq('Rl').slice(0, 16) } });
            userId = g.json().user.id as string;
            const token = g.json().accessToken as string;
            const codes: number[] = [];
            for (let i = 0; i < 11; i++) {
                const r = await app.inject({
                    method: 'POST',
                    url: '/api/sessions',
                    headers: { authorization: `Bearer ${token}` },
                    payload: { exerciseCode: 'ADD', mode: 'ARCADE', inputMode: 'mouse' },
                });
                codes.push(r.statusCode);
                if (r.statusCode === 429) expect(r.json().error.code).toBe('RATE_LIMITED');
            }
            expect(codes[0]).toBe(201);
            expect(codes.slice(1, 10).every((c) => c === 409)).toBe(true);
            expect(codes[10]).toBe(429);
            // Training a son propre compteur (20/min).
            const t = await app.inject({
                method: 'POST',
                url: '/api/sessions',
                headers: { authorization: `Bearer ${token}` },
                payload: { exerciseCode: 'ADD', mode: 'TRAINING', inputMode: 'mouse' },
            });
            expect(t.statusCode).toBe(201);
        } finally {
            delete process.env.RATE_LIMIT_MAX;
            if (userId) await prisma.user.delete({ where: { id: userId } }).catch(() => undefined);
            await app.close();
            await prisma.$disconnect();
        }
    });
});
