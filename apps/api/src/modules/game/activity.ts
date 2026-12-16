import type { Tx } from './xp.js';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Jours UTC (`YYYY-MM-DD`, du plus récent au plus ancien) avec au moins `minAnswers` réponses. */
export async function activeDays(tx: Tx, userId: string, minAnswers: number, sinceDays: number, now = new Date()): Promise<string[]> {
    const since = new Date(now.getTime() - sinceDays * DAY_MS);
    const rows = await tx.$queryRaw<Array<{ d: Date }>>`
        SELECT date_trunc('day', a."createdAt") AS d
        FROM "Answer" a
        JOIN "Session" s ON s."id" = a."sessionId"
        WHERE s."userId" = ${userId} AND a."createdAt" >= ${since}
        GROUP BY 1
        HAVING count(*) >= ${minAnswers}
        ORDER BY 1 DESC`;
    return rows.map((r) => new Date(r.d).toISOString().slice(0, 10));
}

/**
 * Série de jours consécutifs se terminant aujourd'hui (ou hier si rien encore aujourd'hui :
 * la série reste « vivante » jusqu'à minuit UTC).
 */
export function consecutiveDays(days: readonly string[], now = new Date()): number {
    const set = new Set(days);
    const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    const key = (ms: number): string => new Date(ms).toISOString().slice(0, 10);
    let cursor = set.has(key(today)) ? today : today - DAY_MS;
    let count = 0;
    while (set.has(key(cursor))) {
        count += 1;
        cursor -= DAY_MS;
    }
    return count;
}

/** `streakDays` (défi du jour, stats) : jours UTC consécutifs avec au moins une réponse. */
export async function streakDays(tx: Tx, userId: string, now = new Date()): Promise<number> {
    return consecutiveDays(await activeDays(tx, userId, 1, 400, now), now);
}
