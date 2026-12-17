import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { DAILY_GOAL, DAILY_REWARD_XP, dailyChallengeFor, utcDateString } from '@ludoskul/shared';
import { buildApp } from './app.js';
import { signAccessToken } from './modules/auth/crypto.js';
import { mergeGameData } from './modules/game/merge.js';

/** BE-6 Progression/stats/sync/défi du jour + fusion invité (08b-§5, 07) — DB live. */

// Corps JSON des réponses (contrats vérifiés par les assertions, pas par le typage).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = any;

const dbReady = (process.env.DATABASE_URL ?? '').length > 0;
type App = Awaited<ReturnType<typeof buildApp>>;

function tag(): string {
    return Math.random().toString(36).slice(2, 8);
}

describe.runIf(dbReady)('Progression, défi du jour, sync, fusion', () => {
    let prisma: PrismaClient;
    let app: App;
    const userIds: string[] = [];

    beforeAll(async () => {
        process.env.JWT_SECRET ??= 'test-jwt-secret-32-chars-minimum-xxxx';
        process.env.JWT_REFRESH_SECRET ??= 'test-refresh-secret-32-chars-min-xxxx';
        process.env.REDIS_KEY_PREFIX = `test:prog:${tag()}:`;
        prisma = new PrismaClient();
        app = await buildApp();
    });

    afterAll(async () => {
        for (const id of userIds) await prisma.user.delete({ where: { id } }).catch(() => undefined);
        await app?.close();
        await prisma?.$disconnect();
    });

    async function user(): Promise<{ id: string; token: string }> {
        const created = await prisma.user.create({ data: { pseudo: `Pg_${tag()}` } });
        userIds.push(created.id);
        return { id: created.id, token: await signAccessToken(created.id) };
    }

    async function answers(userId: string, code: string, n: number, at: Date, mode: 'TRAINING' | 'ARCADE' = 'TRAINING'): Promise<void> {
        const exercise = await prisma.exercise.findUniqueOrThrow({ where: { code } });
        const s = await prisma.session.create({
            data: { userId, exerciseId: exercise.id, mode, seedBase: `seed-${tag()}`, startLevel: 3, finishedAt: at, stopped: true, createdAt: at },
        });
        for (let i = 0; i < n; i++) {
            await prisma.answer.create({
                data: { sessionId: s.id, mode, level: 3, blockIndex: Math.floor(i / 3), questionIndex: i % 3, questionHash: `h${i}`, chosen: '1', correct: true, timeMs: 2000, inputMode: 'touch', createdAt: at },
            });
        }
    }

    const get = async (token: string, url: string): Promise<{ status: number; body: Record<string, Json> }> => {
        const r = await app.inject({ method: 'GET', url, headers: { authorization: `Bearer ${token}` } });
        return { status: r.statusCode, body: r.json() };
    };
    const sync = async (token: string, payload: unknown): Promise<{ status: number; body: Record<string, Json> }> => {
        const r = await app.inject({ method: 'PUT', url: '/api/progress/sync', headers: { authorization: `Bearer ${token}` }, payload: payload as object });
        return { status: r.statusCode, body: r.json() };
    };

    it('défi du jour : objectif 9 réponses training, bonus XP crédité une seule fois ; série de jours UTC', async () => {
        const me = await user();
        const now = new Date();
        const challenge = dailyChallengeFor(utcDateString(now));
        const before = await get(me.token, '/api/daily');
        expect(before.status).toBe(200);
        expect(before.body).toMatchObject({ ...challenge, goal: DAILY_GOAL, progress: 0, done: false, rewardXp: DAILY_REWARD_XP, rewarded: false, streakDays: 0 });
        expect(challenge.level).toBeGreaterThanOrEqual(3);
        expect(challenge.level).toBeLessThanOrEqual(9);

        await answers(me.id, challenge.exerciseCode, 4, now);
        await answers(me.id, challenge.exerciseCode, 2, new Date(now.getTime() - 24 * 3600 * 1000));
        const partial = await get(me.token, '/api/daily');
        expect(partial.body).toMatchObject({ progress: 4, done: false, rewarded: false, streakDays: 2 });

        await answers(me.id, challenge.exerciseCode, 5, now);
        const done = await get(me.token, '/api/daily');
        expect(done.body).toMatchObject({ progress: DAILY_GOAL, done: true, rewarded: true, streakDays: 2 });
        const xp1 = (await prisma.user.findUniqueOrThrow({ where: { id: me.id } })).xp;
        expect(xp1).toBe(DAILY_REWARD_XP);
        await get(me.token, '/api/daily');
        await Promise.all([get(me.token, '/api/daily'), get(me.token, '/api/daily')]);
        expect((await prisma.user.findUniqueOrThrow({ where: { id: me.id } })).xp).toBe(xp1);
        expect(await prisma.dailyReward.count({ where: { userId: me.id } })).toBe(1);

        const stats = await get(me.token, '/api/stats');
        expect(stats.body.totals).toMatchObject({ streakDays: 2, questionsTraining: 11, xp: DAILY_REWARD_XP });
    });

    it('défi du jour : déterministe, toute la rotation du catalogue actif, niveaux 3→9', () => {
        const seen = new Set<string>();
        for (let d = 0; d < 400; d++) {
            const date = utcDateString(new Date(Date.UTC(2027, 0, 1) + d * 24 * 3600 * 1000));
            const c = dailyChallengeFor(date);
            expect(dailyChallengeFor(date)).toEqual(c);
            seen.add(c.exerciseCode);
        }
        expect(seen.size).toBe(44);
    });

    it('sync : arcade = serveur gagne ; training fusionné (max plafonné, union) ; prefs par updatedAt ; compteurs → badges', async () => {
        const me = await user();
        const t = new Date().toISOString();
        const first = await sync(me.token, {
            version: 'ludo:v1',
            at: t,
            clientProgress: [{ exerciseCode: 'ADD', bestScoreArcade: 99_999, maxLevelArcade: 15, trainingQuestions: 30, trainingAccuracy: 80, trainingLevelsPracticed: [2, 3] }],
            clientPrefs: { theme: 'nuit', accessibility: { dyslexiaFont: true }, updatedAt: t },
            counters: { helpOpens: 6, ttsPlays: 3 },
        });
        expect(first.status).toBe(200);
        expect(first.body.conflicts).toEqual(
            expect.arrayContaining([
                { scope: 'arcade', exerciseCode: 'ADD', resolution: 'server' },
                { scope: 'training', exerciseCode: 'ADD', resolution: 'merge' },
                { scope: 'prefs', resolution: 'merge' },
                { scope: 'counters', resolution: 'merge' },
            ]),
        );
        const add = first.body.merged.progress.find((p: { exerciseCode: string }) => p.exerciseCode === 'ADD');
        expect(add).toMatchObject({ bestScoreArcade: 0, maxLevelArcade: 0, trainingQuestions: 30, trainingAccuracy: 80, trainingLevelsPracticed: [2, 3] });
        expect(first.body.merged.prefs).toMatchObject({ theme: 'nuit', accessibility: { dyslexiaFont: true } });
        expect(first.body.merged.counters).toEqual({ helpOpens: 6, ttsPlays: 3 });
        expect(first.body.badges).toContain('CURIOUS');

        // Idempotente : même charge → aucun changement, aucun badge.
        const again = await sync(me.token, {
            version: 'ludo:v1',
            at: t,
            clientProgress: [{ exerciseCode: 'ADD', trainingQuestions: 30, trainingLevelsPracticed: [2, 3] }],
            clientPrefs: { theme: 'nuit', updatedAt: t },
            counters: { helpOpens: 6, ttsPlays: 3 },
        });
        expect(again.body.badges).toEqual([]);
        expect(again.body.conflicts).toEqual([{ scope: 'prefs', resolution: 'server' }]);

        // Prefs plus anciennes : le serveur gagne. Compteur training gonflé : plafonné.
        const old = await sync(me.token, {
            version: 'ludo:v1',
            at: t,
            clientProgress: [{ exerciseCode: 'ADD', trainingQuestions: 9_000_000 }],
            clientPrefs: { theme: 'doux', updatedAt: '2020-01-01T00:00:00.000Z' },
        });
        expect(old.body.merged.prefs.theme).toBe('nuit');
        expect(old.body.merged.progress.find((p: { exerciseCode: string }) => p.exerciseCode === 'ADD').trainingQuestions).toBe(2030);

        // Format local historique v0 migré.
        const v0 = await sync(me.token, { version: 'ludo:v0', at: t, clientProgress: { SUB: { trainingCount: 12, levels: [1] } } });
        expect(v0.status).toBe(200);
        expect(v0.body.merged.progress.find((p: { exerciseCode: string }) => p.exerciseCode === 'SUB')).toMatchObject({ trainingQuestions: 12, trainingLevelsPracticed: [1] });

        const one = await get(me.token, '/api/progress/SUB');
        expect(one.status).toBe(200);
        expect(one.body).toMatchObject({ exerciseCode: 'SUB', trainingQuestions: 12 });
        expect((await get(me.token, '/api/progress/TIME')).body).toMatchObject({ exerciseCode: 'TIME', trainingQuestions: 0, lastPlayed: null });
        expect((await get(me.token, '/api/progress/NOPE')).status).toBe(404);

        expect((await sync(me.token, { version: 'ludo:v1', at: t, hack: true })).status).toBe(400);
        expect((await sync(me.token, { version: 'ludo:v9', at: t })).status).toBe(400);
        const anon = await app.inject({ method: 'PUT', url: '/api/progress/sync', payload: { version: 'ludo:v1', at: t } });
        expect(anon.statusCode).toBe(401);
    });

    it('fusion invité → compte : classement, progression, badges, défi, XP sans conflit d’unicité', async () => {
        const guest = await user();
        const target = await user();
        const add = await prisma.exercise.findUniqueOrThrow({ where: { code: 'ADD' } });
        const week = new Date(Date.UTC(2025, 5, 2));
        await prisma.ranking.create({ data: { userId: guest.id, exerciseId: add.id, weekStart: week, score: 9000, accuracy: 90, timeSpent: 100 } });
        await prisma.ranking.create({ data: { userId: target.id, exerciseId: add.id, weekStart: week, score: 5000, accuracy: 90, timeSpent: 100 } });
        await prisma.progress.create({ data: { userId: guest.id, exerciseId: add.id, bestScoreArcade: 9000, maxLevelArcade: 15, trainingQuestions: 10, trainingAccuracy: 100, trainingLevelsPracticed: [1] } });
        await prisma.progress.create({ data: { userId: target.id, exerciseId: add.id, bestScoreArcade: 5000, maxLevelArcade: 9, trainingQuestions: 30, trainingAccuracy: 60, trainingLevelsPracticed: [4] } });
        await prisma.userBadge.create({ data: { userId: guest.id, badgeCode: 'FIRST_STEP', earnedAt: new Date('2025-01-01') } });
        await prisma.userBadge.create({ data: { userId: target.id, badgeCode: 'FIRST_STEP', earnedAt: new Date('2025-06-01') } });
        await prisma.dailyReward.create({ data: { userId: guest.id, day: '2025-06-02', exerciseCode: 'ADD', xp: 50 } });
        await prisma.dailyReward.create({ data: { userId: target.id, day: '2025-06-02', exerciseCode: 'ADD', xp: 50 } });
        await prisma.session.create({ data: { userId: guest.id, exerciseId: add.id, mode: 'ARCADE', seedBase: 'g', startLevel: 1 } });
        await prisma.session.create({ data: { userId: target.id, exerciseId: add.id, mode: 'ARCADE', seedBase: 't', startLevel: 1 } });
        await prisma.user.update({ where: { id: guest.id }, data: { xp: 400 } });

        await prisma.$transaction((tx) => mergeGameData(tx, guest.id, target.id));
        await prisma.user.delete({ where: { id: guest.id } });

        const ranking = await prisma.ranking.findMany({ where: { userId: target.id, weekStart: week } });
        expect(ranking).toEqual([expect.objectContaining({ score: 9000 })]);
        const progress = await prisma.progress.findFirstOrThrow({ where: { userId: target.id, exerciseId: add.id } });
        expect(progress).toMatchObject({ bestScoreArcade: 9000, maxLevelArcade: 15, trainingQuestions: 40, trainingAccuracy: 70, trainingLevelsPracticed: [1, 4] });
        const badge = await prisma.userBadge.findFirstOrThrow({ where: { userId: target.id, badgeCode: 'FIRST_STEP' } });
        expect(badge.earnedAt.toISOString()).toBe('2025-01-01T00:00:00.000Z');
        expect(await prisma.dailyReward.count({ where: { userId: target.id } })).toBe(1);
        expect(await prisma.session.count({ where: { userId: target.id, finishedAt: null, mode: 'ARCADE', exerciseId: add.id } })).toBe(1);
        expect(await prisma.session.count({ where: { userId: target.id } })).toBe(2);
        const merged = await prisma.user.findUniqueOrThrow({ where: { id: target.id } });
        expect(merged).toMatchObject({ xp: 400, level: 3 });
    });

    it('revue sécurité : compteurs helpOpens/ttsPlays plafonnés par sync (20) et par jour (50) — badges non « farmables »', async () => {
        const me = await user();
        const at = new Date().toISOString();
        const first = await sync(me.token, { version: 'ludo:v1', at, counters: { helpOpens: 1_000_000, ttsPlays: 1_000_000 } });
        expect(first.status).toBe(200);
        expect(first.body.merged.counters).toEqual({ helpOpens: 20, ttsPlays: 20 });
        let last = first;
        for (let i = 0; i < 4; i++) last = await sync(me.token, { version: 'ludo:v1', at, counters: { helpOpens: 1_000_000, ttsPlays: 1_000_000 } });
        expect(last.body.merged.counters).toEqual({ helpOpens: 50, ttsPlays: 50 });
        // Jour suivant (simulé) : le quota repart.
        await prisma.user.update({ where: { id: me.id }, data: { countersDay: '2000-01-01' } });
        const nextDay = await sync(me.token, { version: 'ludo:v1', at, counters: { helpOpens: 1_000_000 } });
        expect(nextDay.body.merged.counters).toMatchObject({ helpOpens: 70 });
    });
});
