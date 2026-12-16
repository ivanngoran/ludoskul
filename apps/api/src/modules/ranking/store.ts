import { createHmac, timingSafeEqual } from 'node:crypto';
import { Prisma, type PrismaClient } from '@prisma/client';
import type { ExerciseCode } from '@ludoskul/shared';
import { config } from '../../config.js';
import type { RedisHandle } from '../redis.js';
import type { Tx } from '../game/xp.js';

/**
 * Classement arcade (09) : Postgres = source de vérité (ordre total 09-§2, exclusion
 * `rankingPublic=false` du Top public), Redis ZSET `rank:{code}:{semaine}` (score×1e6 − temps)
 * pour le Top de la semaine courante, reconstruit depuis Postgres si incohérent, repli
 * Postgres automatique si Redis est indisponible. Pseudos uniquement, jamais email/téléphone.
 */

export type RankingPeriod = 'week' | 'month' | 'all';

export interface RankKey {
    userId: string;
    score: number;
    accuracy: number;
    timeSpent: number;
    finishedAt: Date;
}

export interface RankedRow extends RankKey {
    pseudo: string;
    avatarId: string;
    country: string | null;
}

export interface RankingEntry {
    rank: number;
    pseudo: string;
    avatarId: string;
    country: string | null;
    score: number;
    accuracy: number;
    timeSpent: number;
    isMe: boolean;
}

export interface MyRank {
    rank: number;
    score: number;
    accuracy: number;
    timeSpent: number;
    public: boolean;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Lundi 00:00:00 UTC de la semaine ISO de `at` (09-§1). */
export function weekStartOf(at: Date): Date {
    const d = Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate());
    const dow = (new Date(d).getUTCDay() + 6) % 7;
    return new Date(d - dow * DAY_MS);
}

export function isoDay(d: Date): string {
    return d.toISOString().slice(0, 10);
}

/** Ordre total 09-§2 : score DESC, accuracy DESC, timeSpent ASC, finishedAt ASC, userId ASC. */
export function compareRank(a: RankKey, b: RankKey): number {
    if (a.score !== b.score) return b.score - a.score;
    if (a.accuracy !== b.accuracy) return b.accuracy - a.accuracy;
    if (a.timeSpent !== b.timeSpent) return a.timeSpent - b.timeSpent;
    const fa = a.finishedAt.getTime();
    const fb = b.finishedAt.getTime();
    if (fa !== fb) return fa - fb;
    return a.userId < b.userId ? -1 : a.userId > b.userId ? 1 : 0;
}

/** Ex-aequo (même rang, competition ranking 1,2,2,4) : égalité sur les 4 critères de tri. */
export function sameRank(a: RankKey, b: RankKey): boolean {
    return a.score === b.score && a.accuracy === b.accuracy && a.timeSpent === b.timeSpent && a.finishedAt.getTime() === b.finishedAt.getTime();
}

/** Rangs competition ranking pour une liste déjà triée, à partir d'un rang/entrée précédents. */
export function assignRanks<T extends RankKey>(sorted: readonly T[], start: { index: number; prev: (RankKey & { rank: number }) | null }): Array<T & { rank: number }> {
    const out: Array<T & { rank: number }> = [];
    let prev = start.prev;
    sorted.forEach((row, i) => {
        const rank = prev && sameRank(prev, row) ? prev.rank : start.index + i + 1;
        const ranked = { ...row, rank };
        out.push(ranked);
        prev = ranked;
    });
    return out;
}

// ------------------------------------------------------------ Curseur signé (stable, non falsifiable)

interface CursorPayload {
    s: number;
    a: number;
    t: number;
    f: number;
    u: string;
    r: number;
    i: number;
}

function cursorMac(body: string): string {
    return createHmac('sha256', `ranking-cursor:${config.jwtSecret}`).update(body).digest('base64url').slice(0, 22);
}

export function encodeCursor(row: RankKey & { rank: number }, index: number): string {
    const payload: CursorPayload = { s: row.score, a: row.accuracy, t: row.timeSpent, f: row.finishedAt.getTime(), u: row.userId, r: row.rank, i: index };
    const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
    return `${body}.${cursorMac(body)}`;
}

export function decodeCursor(cursor: string): (RankKey & { rank: number; index: number }) | null {
    const [body, mac] = cursor.split('.');
    if (!body || !mac) return null;
    const expected = cursorMac(body);
    if (mac.length !== expected.length || !timingSafeEqual(Buffer.from(mac), Buffer.from(expected))) return null;
    try {
        const p = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as CursorPayload;
        if (typeof p.s !== 'number' || typeof p.u !== 'string' || typeof p.i !== 'number') return null;
        return { score: p.s, accuracy: p.a, timeSpent: p.t, finishedAt: new Date(p.f), userId: p.u, rank: p.r, index: p.i };
    } catch {
        return null;
    }
}

// ------------------------------------------------------------ SQL

export interface PeriodScope {
    exerciseId: string;
    period: RankingPeriod;
    /** Semaine (period=week) ou début de mois (period=month). */
    weekStart: Date | null;
}

export function monthRange(at: Date): { from: Date; to: Date } {
    return {
        from: new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), 1)),
        to: new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth() + 1, 1)),
    };
}

/** Meilleure entrée par utilisateur sur la période (week = ligne hebdo, month = meilleure semaine du mois, all = meilleure de tous les temps). */
function baseSql(scope: PeriodScope): Prisma.Sql {
    const cols = Prisma.sql`"userId", "score", "accuracy", "timeSpent", "finishedAt"`;
    if (scope.period === 'week') {
        return Prisma.sql`SELECT ${cols} FROM "Ranking" WHERE "exerciseId" = ${scope.exerciseId} AND "weekStart" = ${scope.weekStart}`;
    }
    const filter =
        scope.period === 'month' && scope.weekStart
            ? Prisma.sql`AND "weekStart" >= ${monthRange(scope.weekStart).from} AND "weekStart" < ${monthRange(scope.weekStart).to}`
            : Prisma.empty;
    return Prisma.sql`SELECT DISTINCT ON ("userId") ${cols} FROM "Ranking"
        WHERE "exerciseId" = ${scope.exerciseId} ${filter}
        ORDER BY "userId", "score" DESC, "accuracy" DESC, "timeSpent" ASC, "finishedAt" ASC`;
}

function afterSql(c: RankKey): Prisma.Sql {
    return Prisma.sql`(
        b."score" < ${c.score}
        OR (b."score" = ${c.score} AND b."accuracy" < ${c.accuracy})
        OR (b."score" = ${c.score} AND b."accuracy" = ${c.accuracy} AND b."timeSpent" > ${c.timeSpent})
        OR (b."score" = ${c.score} AND b."accuracy" = ${c.accuracy} AND b."timeSpent" = ${c.timeSpent} AND b."finishedAt" > ${c.finishedAt})
        OR (b."score" = ${c.score} AND b."accuracy" = ${c.accuracy} AND b."timeSpent" = ${c.timeSpent} AND b."finishedAt" = ${c.finishedAt} AND b."userId" > ${c.userId})
    )`;
}

function betterSql(c: RankKey): Prisma.Sql {
    return Prisma.sql`(
        b."score" > ${c.score}
        OR (b."score" = ${c.score} AND b."accuracy" > ${c.accuracy})
        OR (b."score" = ${c.score} AND b."accuracy" = ${c.accuracy} AND b."timeSpent" < ${c.timeSpent})
        OR (b."score" = ${c.score} AND b."accuracy" = ${c.accuracy} AND b."timeSpent" = ${c.timeSpent} AND b."finishedAt" < ${c.finishedAt})
    )`;
}

type RawRow = { userId: string; score: number; accuracy: number; timeSpent: number; finishedAt: Date; pseudo: string; avatarId: string; country: string | null };

function toRow(r: RawRow): RankedRow {
    return {
        userId: r.userId,
        score: Number(r.score),
        accuracy: Number(r.accuracy),
        timeSpent: Number(r.timeSpent),
        finishedAt: new Date(r.finishedAt),
        pseudo: r.pseudo,
        avatarId: r.avatarId,
        country: r.country,
    };
}

/** Page du Top public (Postgres), triée et paginée par curseur (score, accuracy, temps, date, userId). */
export async function pageFromPostgres(db: PrismaClient | Tx, scope: PeriodScope, limit: number, after: RankKey | null): Promise<RankedRow[]> {
    const rows = await db.$queryRaw<RawRow[]>`
        SELECT b."userId", b."score", b."accuracy", b."timeSpent", b."finishedAt", u."pseudo", u."avatarId", u."country"
        FROM (${baseSql(scope)}) b
        JOIN "User" u ON u."id" = b."userId"
        WHERE u."rankingPublic" = true ${after ? Prisma.sql`AND ${afterSql(after)}` : Prisma.empty}
        ORDER BY b."score" DESC, b."accuracy" DESC, b."timeSpent" ASC, b."finishedAt" ASC, b."userId" ASC
        LIMIT ${limit}`;
    return rows.map(toRow);
}

/** Jusqu'à `limit` entrées publiques juste AVANT `key` dans l'ordre total (bloc « moi ± 3 »). */
export async function beforeFromPostgres(db: PrismaClient | Tx, scope: PeriodScope, limit: number, key: RankKey): Promise<RankedRow[]> {
    const rows = await db.$queryRaw<RawRow[]>`
        SELECT b."userId", b."score", b."accuracy", b."timeSpent", b."finishedAt", u."pseudo", u."avatarId", u."country"
        FROM (${baseSql(scope)}) b
        JOIN "User" u ON u."id" = b."userId"
        WHERE u."rankingPublic" = true AND b."userId" <> ${key.userId} AND NOT ${afterSql(key)}
        ORDER BY b."score" ASC, b."accuracy" ASC, b."timeSpent" DESC, b."finishedAt" DESC, b."userId" DESC
        LIMIT ${limit}`;
    return rows.map(toRow).sort(compareRank);
}

/** Entrée de l'utilisateur sur la période (même s'il est privé). */
export async function myRow(db: PrismaClient | Tx, scope: PeriodScope, userId: string): Promise<(RankKey & { public: boolean }) | null> {
    const rows = await db.$queryRaw<Array<RawRow & { rankingPublic: boolean }>>`
        SELECT b."userId", b."score", b."accuracy", b."timeSpent", b."finishedAt", u."pseudo", u."avatarId", u."country", u."rankingPublic"
        FROM (${baseSql(scope)}) b JOIN "User" u ON u."id" = b."userId"
        WHERE b."userId" = ${userId}`;
    const r = rows[0];
    if (!r) return null;
    return { ...toRow(r), public: r.rankingPublic };
}

/** Rang = 1 + nombre d'entrées PUBLIQUES strictement meilleures (privé : rang visible pour soi seul). */
export async function rankOfKey(db: PrismaClient | Tx, scope: PeriodScope, key: RankKey): Promise<number> {
    const rows = await db.$queryRaw<Array<{ n: bigint }>>`
        SELECT count(*) AS n FROM (${baseSql(scope)}) b JOIN "User" u ON u."id" = b."userId"
        WHERE u."rankingPublic" = true AND b."userId" <> ${key.userId} AND ${betterSql(key)}`;
    return Number(rows[0]?.n ?? 0) + 1;
}

export async function myRank(db: PrismaClient | Tx, scope: PeriodScope, userId: string): Promise<MyRank | null> {
    const row = await myRow(db, scope, userId);
    if (!row) return null;
    const rank = await rankOfKey(db, scope, row);
    return { rank, score: row.score, accuracy: row.accuracy, timeSpent: row.timeSpent, public: row.public };
}

/** Upsert du meilleur score de la semaine (09-§1 : garde le meilleur selon l'ordre total). */
export async function upsertWeekBest(
    tx: Tx,
    input: { userId: string; exerciseId: string; weekStart: Date; score: number; accuracy: number; timeSpent: number; maxLevel: number; sessionId: string; finishedAt: Date },
): Promise<boolean> {
    const existing = await tx.ranking.findUnique({
        where: { userId_exerciseId_weekStart: { userId: input.userId, exerciseId: input.exerciseId, weekStart: input.weekStart } },
    });
    if (!existing) {
        await tx.ranking.create({ data: input });
        return true;
    }
    if (compareRank(input, existing) < 0) {
        await tx.ranking.update({
            where: { id: existing.id },
            data: { score: input.score, accuracy: input.accuracy, timeSpent: input.timeSpent, maxLevel: input.maxLevel, sessionId: input.sessionId, finishedAt: input.finishedAt },
        });
        return true;
    }
    return false;
}

// ------------------------------------------------------------ Redis ZSET (semaine)

export function zsetKey(code: ExerciseCode, weekStart: Date): string {
    return `rank:${code}:${isoDay(weekStart)}`;
}

/** Score composite 09-§5 : score×1e6 − temps (s). Départages fins recalculés à l'hydratation. */
export function composite(score: number, timeSpent: number): number {
    return score * 1e6 - Math.min(Math.max(0, timeSpent), 999_999);
}

export async function zsetAdd(redis: RedisHandle, code: ExerciseCode, weekStart: Date, userId: string, score: number, timeSpent: number): Promise<boolean> {
    const res = await redis.run(async (c) => {
        const key = zsetKey(code, weekStart);
        // Valeurs du meilleur Postgres (appelé seulement si l'upsert l'a amélioré) ; expiration 5 semaines.
        await c.zadd(key, composite(score, timeSpent), userId);
        await c.expire(key, 35 * 24 * 3600);
        return true;
    });
    return res === true;
}

async function rebuildZset(redis: RedisHandle, db: PrismaClient, code: ExerciseCode, exerciseId: string, weekStart: Date): Promise<boolean> {
    const rows = await db.ranking.findMany({ where: { exerciseId, weekStart }, select: { userId: true, score: true, timeSpent: true } });
    const res = await redis.run(async (c) => {
        const key = zsetKey(code, weekStart);
        const pipe = c.multi().del(key);
        for (const r of rows) pipe.zadd(key, composite(r.score, r.timeSpent), r.userId);
        pipe.expire(key, 35 * 24 * 3600);
        await pipe.exec();
        return true;
    });
    return res === true;
}

/**
 * Top de la semaine via Redis : candidats par ZREVRANGE (groupes de score complets),
 * hydratation Postgres (pseudos publics), tri exact 09-§2. `null` → repli Postgres.
 */
export async function topWeekFromRedis(redis: RedisHandle, db: PrismaClient, code: ExerciseCode, exerciseId: string, weekStart: Date, limit: number): Promise<RankedRow[] | null> {
    const key = zsetKey(code, weekStart);
    const card = await redis.run((c) => c.zcard(key));
    if (card === null) return null;
    const pgCount = await db.ranking.count({ where: { exerciseId, weekStart } });
    if (card !== pgCount) {
        if (!(await rebuildZset(redis, db, code, exerciseId, weekStart))) return null;
    }
    const collected = new Map<string, RankedRow>();
    let offset = 0;
    const batch = limit + 20;
    for (let guard = 0; guard < 50; guard++) {
        const chunk = await redis.run((c) => c.zrevrange(key, offset, offset + batch - 1, 'WITHSCORES'));
        if (chunk === null) return null;
        if (chunk.length === 0) break;
        const ids: string[] = [];
        const fetched = chunk.length / 2;
        let lastComposite = 0;
        for (let i = 0; i < chunk.length; i += 2) {
            ids.push(chunk[i] as string);
            lastComposite = Number(chunk[i + 1]);
        }
        offset += ids.length;
        // Complète le groupe de score de la borne : l'ordre exact (précision avant temps) peut différer.
        const groupScore = Math.ceil(lastComposite / 1e6);
        const rest = await redis.run((c) => c.zrevrangebyscore(key, `(${lastComposite}`, `(${groupScore * 1e6 - 1e6}`));
        if (rest === null) return null;
        ids.push(...rest);
        offset += rest.length;
        const rows = await db.ranking.findMany({
            where: { exerciseId, weekStart, userId: { in: ids }, user: { rankingPublic: true } },
            include: { user: { select: { pseudo: true, avatarId: true, country: true } } },
        });
        for (const r of rows) {
            collected.set(r.userId, {
                userId: r.userId,
                score: r.score,
                accuracy: r.accuracy,
                timeSpent: r.timeSpent,
                finishedAt: r.finishedAt,
                pseudo: r.user.pseudo,
                avatarId: r.user.avatarId,
                country: r.user.country,
            });
        }
        if (collected.size >= limit || fetched < batch) break;
    }
    return [...collected.values()].sort(compareRank).slice(0, limit);
}
