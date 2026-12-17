import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { io as connect, type Socket } from 'socket.io-client';
import type { AddressInfo } from 'node:net';
import { buildApp } from './app.js';
import { signAccessToken } from './modules/auth/crypto.js';
import { finalizeWeek } from './modules/ranking/service.js';
import { weekStartOf } from './modules/ranking/store.js';

/** BE-5 Classement (09) : tri + départages, profils privés, archive, curseur, Redis/repli, signalement, temps réel. */

const dbReady = (process.env.DATABASE_URL ?? '').length > 0;
type App = Awaited<ReturnType<typeof buildApp>>;

function tag(): string {
    return Math.random().toString(36).slice(2, 8);
}

describe.runIf(dbReady)('Classement mondial (09)', () => {
    let prisma: PrismaClient;
    let app: App;
    const userIds: string[] = [];
    const t0 = new Date();
    // Semaine d'archive isolée (lundi aléatoire de 2025) pour ce run.
    const archive = new Date(Date.UTC(2025, 0, 6) + 7 * 24 * 3600 * 1000 * Math.floor(Math.random() * 50));
    const archiveDay = archive.toISOString().slice(0, 10);
    const current = weekStartOf(new Date());
    let exerciseId = '';
    const u: Record<string, { id: string; pseudo: string; token: string }> = {};
    const usr = (key: string): { id: string; pseudo: string; token: string } => {
        const found = u[key];
        if (!found) throw new Error(`utilisateur ${key} manquant`);
        return found;
    };

    async function makeUser(key: string, opts: { rankingPublic?: boolean; isChild?: boolean } = {}): Promise<void> {
        const pseudo = `Rk${key}_${tag()}`.slice(0, 16);
        const user = await prisma.user.create({ data: { pseudo, rankingPublic: true, ...opts } });
        userIds.push(user.id);
        u[key] = { id: user.id, pseudo, token: await signAccessToken(user.id) };
    }

    async function row(key: string, weekStart: Date, score: number, accuracy: number, timeSpent: number, finishedAt: Date): Promise<void> {
        await prisma.ranking.create({ data: { userId: usr(key).id, exerciseId, weekStart, score, accuracy, timeSpent, maxLevel: 15, finishedAt } });
    }

    beforeAll(async () => {
        process.env.JWT_SECRET ??= 'test-jwt-secret-32-chars-minimum-xxxx';
        process.env.JWT_REFRESH_SECRET ??= 'test-refresh-secret-32-chars-min-xxxx';
        process.env.REDIS_KEY_PREFIX = `test:rank:${tag()}:`;
        prisma = new PrismaClient();
        app = await buildApp();
        exerciseId = (await prisma.exercise.findUniqueOrThrow({ where: { code: 'SUITE' } })).id;
        for (const k of ['u1', 'u2', 'u3', 'u4', 'u5', 'u7']) await makeUser(k);
        await makeUser('priv', { rankingPublic: false });
        const earlier = new Date(t0.getTime() - 3600_000);
        for (const week of [archive, current]) {
            await row('u5', week, 2000, 80, 300, t0);
            await row('u4', week, 1000, 95, 150, earlier);
            await row('u3', week, 1000, 95, 150, t0);
            await row('u2', week, 1000, 95, 200, t0);
            await row('u1', week, 1000, 90, 100, t0);
            await row('u7', week, 1000, 90, 100, t0);
            await row('priv', week, 5000, 100, 50, t0);
        }
        // Semaine antérieure moins bonne pour u5 (période « all » = meilleure entrée seulement).
        await row('u5', new Date(archive.getTime() - 7 * 24 * 3600 * 1000), 1500, 99, 10, t0);
    });

    afterAll(async () => {
        for (const id of userIds) await prisma.user.delete({ where: { id } }).catch(() => undefined);
        await prisma.rankingWeek.deleteMany({ where: { weekStart: archive } }).catch(() => undefined);
        await app?.close();
        await prisma?.$disconnect();
    });

    const tieOrder = (): string[] => {
        const tied = [usr('u1'), usr('u7')].sort((x, y) => (x.id < y.id ? -1 : 1)).map((x) => x.pseudo);
        return [usr('u5').pseudo, usr('u4').pseudo, usr('u3').pseudo, usr('u2').pseudo, ...tied];
    };

    it('ordre 09-§2 (score, précision, temps, date, id) + rangs ex æquo ; privé exclu du Top public', async () => {
        for (const url of [`/api/ranking/SUITE?weekStart=${archiveDay}`, '/api/ranking/SUITE']) {
            const res = await app.inject({ method: 'GET', url });
            expect(res.statusCode).toBe(200);
            const entries = res.json().entries as Array<{ pseudo: string; rank: number }>;
            expect(entries.map((e) => e.pseudo)).toEqual(tieOrder());
            expect(entries.map((e) => e.rank)).toEqual([1, 2, 3, 4, 5, 5]);
            expect(entries.some((e) => e.pseudo === usr('priv').pseudo)).toBe(false);
        }
    });

    it('curseur : pages enchaînées = ordre complet, rang ex æquo conservé à la frontière', async () => {
        const seen: Array<{ pseudo: string; rank: number }> = [];
        let cursor: string | null = null;
        for (let guard = 0; guard < 5; guard++) {
            const res: { statusCode: number; json: () => { entries: Array<{ pseudo: string; rank: number }>; nextCursor: string | null } } = await app.inject({ method: 'GET', url: `/api/ranking/SUITE?weekStart=${archiveDay}&limit=5${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}` });
            expect(res.statusCode).toBe(200);
            seen.push(...res.json().entries);
            cursor = res.json().nextCursor;
            if (!cursor) break;
        }
        expect(seen.map((e) => e.pseudo)).toEqual(tieOrder());
        expect(seen.map((e) => e.rank)).toEqual([1, 2, 3, 4, 5, 5]);
        const forged = await app.inject({ method: 'GET', url: `/api/ranking/SUITE?weekStart=${archiveDay}&cursor=AAAA` });
        expect(forged.statusCode).toBe(400);
    });

    it('/me : privé voit son rang « virtuel » (public:false) ; public voit moi ± 3', async () => {
        const priv = await app.inject({ method: 'GET', url: `/api/ranking/SUITE/me?weekStart=${archiveDay}`, headers: { authorization: `Bearer ${usr('priv').token}` } });
        expect(priv.statusCode).toBe(200);
        expect(priv.json().me).toMatchObject({ rank: 1, score: 5000, public: false });
        const mid = await app.inject({ method: 'GET', url: `/api/ranking/SUITE/me?weekStart=${archiveDay}`, headers: { authorization: `Bearer ${usr('u3').token}` } });
        expect(mid.json().me).toMatchObject({ rank: 3, public: true });
        const around = mid.json().around as Array<{ pseudo: string; isMe: boolean }>;
        expect(around.map((e) => e.pseudo)).toEqual(tieOrder().slice(0, 6));
        expect(around.find((e) => e.isMe)?.pseudo).toBe(usr('u3').pseudo);
        // Top public avec Bearer : `me` renseigné, entrée isMe marquée.
        const top = await app.inject({ method: 'GET', url: `/api/ranking/SUITE?weekStart=${archiveDay}`, headers: { authorization: `Bearer ${usr('u2').token}` } });
        expect(top.json().me).toMatchObject({ rank: 4 });
        expect(top.json().entries.find((e: { isMe: boolean }) => e.isMe).pseudo).toBe(usr('u2').pseudo);
        const anon = await app.inject({ method: 'GET', url: '/api/ranking/SUITE/me' });
        expect(anon.statusCode).toBe(401);
    });

    it('période all = meilleure entrée par joueur ; validations (exercice inconnu, semaine future/non lundi)', async () => {
        const all = await app.inject({ method: 'GET', url: '/api/ranking/SUITE?period=all&limit=100' });
        expect(all.statusCode).toBe(200);
        const mine = (all.json().entries as Array<{ pseudo: string; score: number }>).filter((e) => e.pseudo === usr('u5').pseudo);
        expect(mine).toEqual([expect.objectContaining({ score: 2000 })]);
        const month = await app.inject({ method: 'GET', url: '/api/ranking/SUITE?period=month' });
        expect(month.statusCode).toBe(200);
        expect((await app.inject({ method: 'GET', url: '/api/ranking/NOPE' })).statusCode).toBe(404);
        expect((await app.inject({ method: 'GET', url: '/api/ranking/SUITE?weekStart=2025-01-07' })).statusCode).toBe(400);
        expect((await app.inject({ method: 'GET', url: '/api/ranking/SUITE?weekStart=2099-01-05' })).statusCode).toBe(400);
        expect((await app.inject({ method: 'GET', url: '/api/ranking/SUITE?limit=500' })).statusCode).toBe(400);
    });

    it('enfant : rankingPublic forcé à false à la création (trigger SQL)', async () => {
        const child = await prisma.user.create({ data: { pseudo: `Kid_${tag()}`, isChild: true, rankingPublic: true } });
        userIds.push(child.id);
        expect(child.rankingPublic).toBe(false);
    });

    it('repli Postgres si Redis est indisponible : même Top ; /ready signale redis down sans bloquer', async () => {
        const saved = process.env.REDIS_URL;
        process.env.REDIS_URL = 'redis://127.0.0.1:6399';
        const degraded = await buildApp();
        try {
            const res = await degraded.inject({ method: 'GET', url: '/api/ranking/SUITE' });
            expect(res.statusCode).toBe(200);
            expect(res.json().entries.map((e: { pseudo: string }) => e.pseudo)).toEqual(tieOrder());
            const ready = await degraded.inject({ method: 'GET', url: '/ready' });
            expect(ready.statusCode).toBe(200);
            expect(ready.json()).toEqual({ ok: true, db: 'up', redis: 'down' });
        } finally {
            process.env.REDIS_URL = saved;
            await degraded.close();
        }
        const ok = await app.inject({ method: 'GET', url: '/ready' });
        expect(ok.json()).toEqual({ ok: true, db: 'up', redis: 'up' });
    });

    it('signalement : 202 stocké ; soi-même / pseudo inconnu → 404 ; motif invalide → 400', async () => {
        const auth = { authorization: `Bearer ${usr('u1').token}` };
        const res = await app.inject({ method: 'POST', url: '/api/ranking/SUITE/report', headers: auth, payload: { pseudo: usr('u2').pseudo, reason: 'score', comment: 'Score étonnant' } });
        expect(res.statusCode).toBe(202);
        expect(res.json()).toEqual({ received: true });
        const stored = await prisma.rankingReport.findFirstOrThrow({ where: { reporterId: usr('u1').id } });
        expect(stored).toMatchObject({ reportedUserId: usr('u2').id, exerciseId, reason: 'score', status: 'open' });
        expect((await app.inject({ method: 'POST', url: '/api/ranking/SUITE/report', headers: auth, payload: { pseudo: usr('u1').pseudo, reason: 'pseudo' } })).statusCode).toBe(404);
        expect((await app.inject({ method: 'POST', url: '/api/ranking/SUITE/report', headers: auth, payload: { pseudo: 'Nobody_zz', reason: 'pseudo' } })).statusCode).toBe(404);
        expect((await app.inject({ method: 'POST', url: '/api/ranking/SUITE/report', headers: auth, payload: { pseudo: usr('u2').pseudo, reason: 'spam' } })).statusCode).toBe(400);
        expect((await app.inject({ method: 'POST', url: '/api/ranking/SUITE/report', payload: { pseudo: usr('u2').pseudo, reason: 'score' } })).statusCode).toBe(401);
    });

    it('clôture hebdo : rangs figés + badges Top (privé inclus via rang virtuel), idempotente', async () => {
        expect(await finalizeWeek(prisma, archive)).toBe(true);
        expect(await finalizeWeek(prisma, archive)).toBe(false);
        const rows = await prisma.ranking.findMany({ where: { weekStart: archive, exerciseId }, select: { userId: true, rank: true } });
        const rankOf = (k: string): number | null | undefined => rows.find((r) => r.userId === usr(k).id)?.rank;
        expect(rankOf('u5')).toBe(1);
        expect(rankOf('u1')).toBe(5);
        expect(rankOf('u7')).toBe(5);
        expect(rankOf('priv')).toBe(1);
        const top1 = await prisma.userBadge.findMany({ where: { badgeCode: 'TOP_1', userId: { in: [usr('u5').id, usr('priv').id, usr('u4').id] } } });
        expect(top1.map((b) => b.userId).sort()).toEqual([usr('u5').id, usr('priv').id].sort());
    });

    it('socket.io /ranking : auth par accessToken, ranking:update à l’abonnement, refus sans jeton', async () => {
        await app.listen({ port: 0, host: '127.0.0.1' });
        const { port } = app.server.address() as AddressInfo;
        const url = `http://127.0.0.1:${port}/ranking`;
        const refused = await new Promise<string>((resolve) => {
            const s: Socket = connect(url, { transports: ['websocket'], auth: { token: 'nope' }, reconnection: false });
            s.on('connect_error', (e) => {
                s.close();
                resolve(e.message);
            });
            s.on('connect', () => {
                s.close();
                resolve('connected');
            });
        });
        expect(refused).toBe('UNAUTHORIZED');
        const payload = await new Promise<{ exerciseCode: string; top: Array<{ pseudo: string }>; me: { rank: number } | null }>((resolve, reject) => {
            const s: Socket = connect(url, { transports: ['websocket'], auth: { token: usr('u3').token }, reconnection: false });
            const timer = setTimeout(() => reject(new Error('timeout')), 5000);
            s.on('connect', () => s.emit('ranking:subscribe', { exerciseCode: 'SUITE' }));
            s.on('ranking:update', (p) => {
                clearTimeout(timer);
                s.close();
                resolve(p);
            });
            s.on('connect_error', (e) => reject(e));
        });
        expect(payload.exerciseCode).toBe('SUITE');
        expect(payload.top.map((e) => e.pseudo)).toEqual(tieOrder());
        expect(payload.me).toMatchObject({ rank: 3 });
        expect(JSON.stringify(payload)).not.toContain(usr('u3').id);
    });

    it('M3 : anti-abus socket — 1 abonnement/s, 3 classements max par socket, 5 connexions max par joueur', async () => {
        const address = app.server.address() as AddressInfo | null;
        if (!address) await app.listen({ port: 0, host: '127.0.0.1' });
        const { port } = app.server.address() as AddressInfo;
        const url = `http://127.0.0.1:${port}/ranking`;
        const token = usr('u4').token;
        const open = (): Promise<Socket> =>
            new Promise((resolve, reject) => {
                const s: Socket = connect(url, { transports: ['websocket'], auth: { token }, reconnection: false });
                s.on('connect', () => resolve(s));
                s.on('connect_error', (e) => reject(e));
            });
        const nextError = (s: Socket): Promise<{ code: string }> => new Promise((resolve) => s.once('ranking:error', resolve));
        const nextUpdate = (s: Socket): Promise<unknown> => new Promise((resolve) => s.once('ranking:update', resolve));
        const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

        const s1 = await open();
        const firstUpdate = nextUpdate(s1);
        s1.emit('ranking:subscribe', { exerciseCode: 'SUITE' });
        await firstUpdate;
        const tooFast = nextError(s1);
        s1.emit('ranking:subscribe', { exerciseCode: 'ADD' });
        expect((await tooFast).code).toBe('RATE_LIMITED');
        for (const code of ['ADD', 'SUB']) {
            await sleep(1050);
            const upd = nextUpdate(s1);
            s1.emit('ranking:subscribe', { exerciseCode: code });
            await upd;
        }
        await sleep(1050);
        const tooMany = nextError(s1);
        s1.emit('ranking:subscribe', { exerciseCode: 'MUL' });
        expect((await tooMany).code).toBe('TOO_MANY_SUBSCRIPTIONS');

        const extra: Socket[] = [];
        for (let i = 0; i < 4; i += 1) extra.push(await open());
        await expect(open()).rejects.toThrow('TOO_MANY_CONNECTIONS');
        for (const s of [s1, ...extra]) s.close();
        await sleep(100);
        const again = await open();
        again.close();
    }, 15_000);
});
