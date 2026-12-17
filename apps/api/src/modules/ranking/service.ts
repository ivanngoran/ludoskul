import type { PrismaClient } from '@prisma/client';
import type { ExerciseCode } from '@ludoskul/shared';
import type { RedisHandle } from '../redis.js';
import { awardBadges } from '../game/badges.js';
import {
    assignRanks,
    compareRank,
    decodeCursor,
    encodeCursor,
    beforeFromPostgres,
    myRank,
    myRow,
    pageFromPostgres,
    sameRank,
    rankOfKey,
    topWeekFromRedis,
    weekStartOf,
    isoDay,
    type MyRank,
    type PeriodScope,
    type RankedRow,
    type RankingEntry,
    type RankingPeriod,
} from './store.js';

export interface RankingDeps {
    prisma: PrismaClient;
    redis: RedisHandle;
}

export interface RankingPage {
    exerciseCode: ExerciseCode;
    period: RankingPeriod;
    weekStart: string | null;
    entries: RankingEntry[];
    nextCursor: string | null;
    me: (MyRank & { delta: number | null }) | null;
}

export class RankingInputError extends Error {
    constructor(
        readonly code: string,
        message: string,
    ) {
        super(message);
    }
}

/** Résout la période demandée ; archive `weekStart` = lundi UTC passé uniquement (lecture seule). */
export function resolveScope(exerciseId: string, period: RankingPeriod, weekStartParam: string | undefined, now = new Date()): PeriodScope {
    const current = weekStartOf(now);
    if (weekStartParam) {
        const d = new Date(`${weekStartParam}T00:00:00.000Z`);
        if (Number.isNaN(d.getTime()) || isoDay(d) !== weekStartParam || d.getUTCDay() !== 1) {
            throw new RankingInputError('VALIDATION_ERROR', 'weekStart doit être un lundi (YYYY-MM-DD).');
        }
        if (d.getTime() > current.getTime()) {
            throw new RankingInputError('VALIDATION_ERROR', 'Cette semaine n’a pas encore commencé.');
        }
        return { exerciseId, period: 'week', weekStart: d };
    }
    if (period === 'week') return { exerciseId, period, weekStart: current };
    if (period === 'month') return { exerciseId, period, weekStart: now };
    return { exerciseId, period, weekStart: null };
}

function toEntry(row: RankedRow & { rank: number }, meId: string | null): RankingEntry {
    return {
        rank: row.rank,
        pseudo: row.pseudo,
        avatarId: row.avatarId,
        country: row.country,
        score: row.score,
        accuracy: row.accuracy,
        timeSpent: row.timeSpent,
        isMe: meId !== null && row.userId === meId,
    };
}

export async function listRanking(
    deps: RankingDeps,
    input: { code: ExerciseCode; exerciseId: string; scope: PeriodScope; limit: number; cursor?: string; meId: string | null; now?: Date },
): Promise<RankingPage> {
    const { scope, limit, meId } = input;
    let after: ReturnType<typeof decodeCursor> = null;
    if (input.cursor) {
        after = decodeCursor(input.cursor);
        if (!after) throw new RankingInputError('VALIDATION_ERROR', 'Curseur invalide.');
    }
    const isCurrentWeek = scope.period === 'week' && scope.weekStart?.getTime() === weekStartOf(input.now ?? new Date()).getTime();
    let rows: RankedRow[] | null = null;
    if (!after && isCurrentWeek && scope.weekStart) {
        rows = await topWeekFromRedis(deps.redis, deps.prisma, input.code, input.exerciseId, scope.weekStart, limit + 1);
    }
    rows ??= await pageFromPostgres(deps.prisma, scope, limit + 1, after);
    const hasMore = rows.length > limit;
    const page = rows.slice(0, limit).sort(compareRank);
    const ranked = assignRanks(page, { index: after ? after.index + 1 : 0, prev: after });
    const last = ranked.at(-1);
    const nextCursor = hasMore && last ? encodeCursor(last, (after ? after.index + 1 : 0) + ranked.length - 1) : null;

    const me = meId ? await myRankWithDelta(deps.prisma, scope, meId) : null;
    return {
        exerciseCode: input.code,
        period: scope.period,
        weekStart: scope.weekStart && scope.period === 'week' ? scope.weekStart.toISOString() : null,
        entries: ranked.map((r) => toEntry(r, meId)),
        nextCursor,
        me,
    };
}

/** Mon rang sur la période + évolution vs la semaine précédente (null si je n'ai pas joué). */
export async function myRankWithDelta(prisma: PrismaClient, scope: PeriodScope, meId: string): Promise<RankingPage['me']> {
    const mine = await myRank(prisma, scope, meId);
    if (!mine) return null;
    let delta: number | null = null;
    if (scope.period === 'week' && scope.weekStart) {
        const prevScope: PeriodScope = { ...scope, weekStart: new Date(scope.weekStart.getTime() - 7 * 24 * 3600 * 1000) };
        const prev = await myRank(prisma, prevScope, meId);
        delta = prev ? prev.rank - mine.rank : null;
    }
    return { ...mine, delta };
}

/** « Moi ± 3 » : 3 entrées publiques au-dessus, moi (même privé), 3 en dessous. */
export async function rankingAround(
    deps: RankingDeps,
    input: { scope: PeriodScope; meId: string },
): Promise<{ me: (MyRank & { delta: number | null }) | null; around: RankingEntry[] }> {
    const meRow = await myRow(deps.prisma, input.scope, input.meId);
    if (!meRow) return { me: null, around: [] };
    const rank = await rankOfKey(deps.prisma, input.scope, meRow);
    const above = await beforeFromPostgres(deps.prisma, input.scope, 3, meRow);
    const below = (await pageFromPostgres(deps.prisma, input.scope, 4, meRow)).filter((r) => r.userId !== input.meId).slice(0, 3);
    const withRank = async (r: RankedRow): Promise<RankedRow & { rank: number }> => ({ ...r, rank: await rankOfKey(deps.prisma, input.scope, r) });
    const meUser = await deps.prisma.user.findUniqueOrThrow({ where: { id: input.meId }, select: { pseudo: true, avatarId: true, country: true } });
    const meEntry: RankingEntry = {
        rank,
        pseudo: meUser.pseudo,
        avatarId: meUser.avatarId,
        country: meUser.country,
        score: meRow.score,
        accuracy: meRow.accuracy,
        timeSpent: meRow.timeSpent,
        isMe: true,
    };
    const aboveRanked = await Promise.all(above.map(withRank));
    const belowRanked = await Promise.all(below.map(withRank));
    return {
        me: { rank, score: meRow.score, accuracy: meRow.accuracy, timeSpent: meRow.timeSpent, public: meRow.public, delta: null },
        around: [...aboveRanked.map((r) => toEntry(r, input.meId)), meEntry, ...belowRanked.map((r) => toEntry(r, input.meId))],
    };
}

/**
 * Clôture hebdo (BE-5.4, lundi 00:00 UTC) : fige les rangs de la semaine, attribue les badges Top
 * (Top 100/10/#1, regagnables). Idempotent : `RankingWeek(weekStart)` unique.
 */
export async function finalizeWeek(prisma: PrismaClient, weekStart: Date): Promise<boolean> {
    const already = await prisma.rankingWeek.findUnique({ where: { weekStart } });
    if (already) return false;
    const rows = await prisma.ranking.findMany({ where: { weekStart }, include: { user: { select: { rankingPublic: true } } } });
    const byExercise = new Map<string, typeof rows>();
    for (const r of rows) byExercise.set(r.exerciseId, [...(byExercise.get(r.exerciseId) ?? []), r]);
    try {
        await prisma.$transaction(
            async (tx) => {
                await tx.rankingWeek.create({ data: { weekStart } });
                for (const list of byExercise.values()) {
                    const publicSorted = list.filter((r) => r.user.rankingPublic).sort(compareRank);
                    const ranked = assignRanks(publicSorted, { index: 0, prev: null });
                    // Privé (enfant) : rang « virtuel » = 1 + entrées publiques strictement meilleures.
                    const rankOf = (r: (typeof list)[number]): number =>
                        ranked.find((x) => x.userId === r.userId)?.rank ?? 1 + publicSorted.filter((p) => compareRank(p, r) < 0 && !sameRank(p, r)).length;
                    for (const r of list) {
                        const rank = rankOf(r);
                        await tx.ranking.update({ where: { id: r.id }, data: { rank } });
                        const badges: string[] = [];
                        if (rank <= 100) badges.push('TOP_100');
                        if (rank <= 10) badges.push('TOP_10');
                        if (rank === 1) badges.push('TOP_1');
                        if (badges.length) await awardBadges(tx, r.userId, badges);
                    }
                }
            },
            { timeout: 60_000 },
        );
    } catch (err) {
        // Course avec une autre instance : la clôture a déjà eu lieu.
        if ((err as { code?: string }).code === 'P2002') return false;
        throw err;
    }
    return true;
}

/** Cron léger : clôture la semaine précédente si besoin + purge des pseudos réservés expirés (30 j). */
export function startWeeklyJob(prisma: PrismaClient, intervalMs = 10 * 60 * 1000): () => void {
    const tick = async (): Promise<void> => {
        const previous = new Date(weekStartOf(new Date()).getTime() - 7 * 24 * 3600 * 1000);
        await finalizeWeek(prisma, previous).catch(() => false);
        await prisma.deletedPseudo.deleteMany({ where: { expiresAt: { lt: new Date() } } }).catch(() => undefined);
    };
    void tick();
    const timer = setInterval(() => void tick(), intervalMs);
    timer.unref();
    return () => clearInterval(timer);
}
