import type { Prisma } from '@prisma/client';

export type Tx = Prisma.TransactionClient;

/** UTC : jour `YYYY-MM-DD` et bornes [début, fin[ du jour. */
export function utcDayBounds(at: Date): { day: string; start: Date; end: Date } {
    const start = new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate()));
    const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
    return { day: start.toISOString().slice(0, 10), start, end };
}

/**
 * Crédite de l'XP de façon atomique et recalcule le niveau joueur (07-§5 :
 * niveau = floor(sqrt(xp/100)) + 1) dans la même instruction SQL.
 */
export async function creditXp(tx: Tx, userId: string, amount: number): Promise<{ xp: number; level: number }> {
    const inc = Math.max(0, Math.floor(amount));
    const rows = await tx.$queryRaw<Array<{ xp: number; level: number }>>`
        UPDATE "User"
        SET "xp" = "xp" + ${inc},
            "level" = floor(sqrt(("xp" + ${inc})::float / 100))::int + 1
        WHERE "id" = ${userId}
        RETURNING "xp", "level"`;
    const row = rows[0];
    if (!row) throw new Error('utilisateur introuvable');
    return { xp: Number(row.xp), level: Number(row.level) };
}
