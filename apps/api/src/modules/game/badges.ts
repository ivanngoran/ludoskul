import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PILOT_CODES, type ArcadeRunState, type ExerciseCode } from '@ludoskul/shared';
import { activeDays, consecutiveDays } from './activity.js';
import { creditXp, type Tx } from './xp.js';
import { exerciseCodeOf } from './catalog.js';

/**
 * 39 badges 07-§5 : attribution serveur uniquement (complete / stop / answers / sync / cron).
 * 1 badge = 1 fois par utilisateur, sauf Top hebdo (regagnable : XP recrédité, date mise à jour).
 * Heures (Tôt/Tard) et week-end évalués en UTC (fuseau des pays pilotes d'Afrique de l'Ouest).
 */

export interface BadgeDef {
    code: string;
    name: string;
    description: string;
    xpBonus: number;
    icon: string;
    requires?: string[];
}

const seedsDir = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'prisma', 'seeds');
export const BADGES: BadgeDef[] = JSON.parse(readFileSync(join(seedsDir, 'badges.json'), 'utf8')) as BadgeDef[];
const BY_CODE = new Map(BADGES.map((b) => [b.code, b]));
const REGAINABLE = new Set(['TOP_100', 'TOP_10', 'TOP_1']);

/** Attribue les badges éligibles non encore obtenus, crédite leur bonus XP, renvoie les nouveaux codes. */
export async function awardBadges(tx: Tx, userId: string, candidates: readonly string[], now = new Date()): Promise<string[]> {
    const codes = [...new Set(candidates)].filter((c) => BY_CODE.has(c));
    if (codes.length === 0) return [];
    const owned = await tx.userBadge.findMany({ where: { userId, badgeCode: { in: codes } }, select: { badgeCode: true } });
    const ownedSet = new Set(owned.map((o) => o.badgeCode));
    const fresh = codes.filter((c) => !ownedSet.has(c));
    const regained = codes.filter((c) => ownedSet.has(c) && REGAINABLE.has(c));
    if (fresh.length > 0) {
        await tx.userBadge.createMany({ data: fresh.map((badgeCode) => ({ userId, badgeCode, earnedAt: now })), skipDuplicates: true });
    }
    for (const code of regained) {
        await tx.userBadge.update({ where: { userId_badgeCode: { userId, badgeCode: code } }, data: { earnedAt: now } });
    }
    const awarded = [...fresh, ...regained];
    const xp = awarded.reduce((sum, c) => sum + (BY_CODE.get(c)?.xpBonus ?? 0), 0);
    if (xp > 0) await creditXp(tx, userId, xp);
    return awarded;
}

function hourBadges(now: Date): string[] {
    const h = now.getUTCHours();
    const out: string[] = [];
    if (h < 8) out.push('EARLY_BIRD');
    if (h >= 20) out.push('NIGHT_OWL');
    return out;
}

function streakBadges(streak: number): string[] {
    const out: string[] = [];
    if (streak >= 5) out.push('STREAK_5');
    if (streak >= 10) out.push('STREAK_10');
    return out;
}

/** Régularité 07-§5 : jours consécutifs avec ≥ 5 questions (tout mode). */
export async function regularityBadges(tx: Tx, userId: string, now = new Date()): Promise<string[]> {
    const run = consecutiveDays(await activeDays(tx, userId, 5, 31, now), now);
    const out: string[] = [];
    if (run >= 3) out.push('REGULAR_3');
    if (run >= 7) out.push('REGULAR_7');
    if (run >= 30) out.push('LOYAL_30');
    return out;
}

async function countOf(query: Promise<Array<{ n: bigint | number }>>): Promise<number> {
    const rows = await query;
    return Number(rows[0]?.n ?? 0);
}

export interface ArcadeAnswerContext {
    userId: string;
    sessionId: string;
    exerciseId: string;
    prev: ArcadeRunState;
    next: ArcadeRunState;
    /** Réponses de la session après la nouvelle réponse (niveau, tentative = blockIndex, index, correct, fast). */
    answers: ReadonlyArray<{ level: number; blockIndex: number; questionIndex: number; correct: boolean; fast: boolean }>;
    now: Date;
}

export async function arcadeAnswerBadges(tx: Tx, ctx: ArcadeAnswerContext): Promise<string[]> {
    const out = [...streakBadges(ctx.next.streak), ...hourBadges(ctx.now)];
    if (ctx.next.levelsCleared <= ctx.prev.levelsCleared) return out;
    const lvl = ctx.prev.level;
    // Réponses de la tentative qui a réussi chaque niveau (07-§4 : un niveau peut être réessayé).
    const winning = (l: number) => ctx.answers.filter((a) => a.level === l && a.blockIndex === (ctx.next.clearedAtAttempt[l - 1] ?? -1));
    const levelAnswers = winning(lvl);
    const flawless = (l: number): boolean => {
        const as = winning(l);
        return as.length === 3 && as.every((a) => a.correct);
    };
    out.push('FIRST_STEP');
    if (flawless(lvl)) out.push('FLAWLESS_LEVEL');
    if (levelAnswers.filter((a) => a.fast).length >= 3) out.push('SPEEDY');
    if (ctx.next.levelBonuses.at(-1)?.livesLeft === 1) out.push('SURVIVOR');
    const day = ctx.now.getUTCDay();
    if (day === 0 || day === 6) out.push('WEEKEND_WARRIOR');
    if (lvl >= 3 && flawless(lvl) && flawless(lvl - 1) && flawless(lvl - 2)) out.push('PERFECT_LEVEL_3');

    const explored = await tx.session.findMany({
        where: { userId: ctx.userId, mode: 'ARCADE', levelsCleared: { gte: 1 } },
        distinct: ['exerciseId'],
        select: { exerciseId: true },
    });
    if (explored.length >= 3) out.push('EXPLORER_3');
    const codes = new Set<ExerciseCode>();
    for (const e of explored) {
        const code = await exerciseCodeOf(e.exerciseId);
        if (code) codes.add(code);
    }
    if (PILOT_CODES.every((c) => codes.has(c))) out.push('EXPLORER_6');

    const flawlessLevels = await countOf(
        tx.$queryRaw<Array<{ n: bigint }>>`
            SELECT count(*) AS n FROM (
                SELECT a."sessionId", a."level", a."blockIndex"
                FROM "Answer" a JOIN "Session" s ON s."id" = a."sessionId"
                WHERE s."userId" = ${ctx.userId} AND a."mode" = 'ARCADE'
                GROUP BY 1, 2, 3
                HAVING count(*) = 3 AND bool_and(a."correct")
            ) t`,
    );
    if (flawlessLevels >= 5) out.push('FLAWLESS_5');
    const fastTotal = await countOf(
        tx.$queryRaw<Array<{ n: bigint }>>`
            SELECT count(*) AS n FROM "Answer" a JOIN "Session" s ON s."id" = a."sessionId"
            WHERE s."userId" = ${ctx.userId} AND a."mode" = 'ARCADE' AND a."fast" = true`,
    );
    if (fastTotal >= 10) out.push('SPEED_DEMON');
    // 07 COMEBACK : niveau réussi après 2 échecs (3e tentative ou plus).
    if ((ctx.next.clearedAtAttempt[lvl - 1] ?? 0) >= 2) out.push('COMEBACK');
    out.push(...(await regularityBadges(tx, ctx.userId, ctx.now)));
    return out;
}

export async function arcadeEndBadges(
    tx: Tx,
    ctx: { userId: string; completed: boolean; correct: number; total: number; now: Date },
): Promise<string[]> {
    const out: string[] = [];
    if (ctx.completed) {
        out.push('MARATHON');
        if (ctx.total === 45 && ctx.correct === 45) out.push('PERFECT');
        const done = await tx.session.findMany({
            where: { userId: ctx.userId, mode: 'ARCADE', completed: true },
            distinct: ['exerciseId'],
            select: { exerciseId: true },
        });
        const codes = new Set<string>();
        for (const d of done) {
            const code = await exerciseCodeOf(d.exerciseId);
            if (code) codes.add(code);
        }
        if (codes.size >= 3) out.push('MARATHON_3');
        for (const b of BADGES) {
            if (b.requires && b.requires.length > 0 && b.requires.every((c) => codes.has(c))) out.push(b.code);
        }
        const completedCount = await tx.session.count({ where: { userId: ctx.userId, mode: 'ARCADE', completed: true } });
        if (completedCount >= 10) out.push('FAITHFUL_10');
    }
    out.push(...(await regularityBadges(tx, ctx.userId, ctx.now)));
    return out;
}

export interface TrainingAnswerContext {
    userId: string;
    sessionId: string;
    streak: number;
    blockCompleted: boolean;
    blockIndex: number;
    level: number;
    now: Date;
}

/** Début de semaine ISO (lundi 00:00 UTC). */
export function isoWeekStart(at: Date): Date {
    const d = new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate()));
    const dow = (d.getUTCDay() + 6) % 7;
    return new Date(d.getTime() - dow * 24 * 60 * 60 * 1000);
}

export async function trainingAnswerBadges(tx: Tx, ctx: TrainingAnswerContext): Promise<string[]> {
    const out = [...streakBadges(ctx.streak), ...hourBadges(ctx.now)];
    if (!ctx.blockCompleted) return out;
    const weekCount = await countOf(
        tx.$queryRaw<Array<{ n: bigint }>>`
            SELECT count(*) AS n FROM "Answer" a JOIN "Session" s ON s."id" = a."sessionId"
            WHERE s."userId" = ${ctx.userId} AND a."mode" = 'TRAINING' AND a."createdAt" >= ${isoWeekStart(ctx.now)}`,
    );
    if (weekCount >= 50) out.push('WORKER');
    const total = await countOf(
        tx.$queryRaw<Array<{ n: bigint }>>`
            SELECT count(*) AS n FROM "Answer" a JOIN "Session" s ON s."id" = a."sessionId"
            WHERE s."userId" = ${ctx.userId} AND a."mode" = 'TRAINING'`,
    );
    if (total >= 100) out.push('TRAINING_100');
    if (total >= 500) out.push('TRAINING_500');
    // Blocs consécutifs de la session (blockIndex monotone) : PERSEVERANT (3 au même niveau), READY_ARCADE (2 à ≥ 80 %).
    const recent = await tx.answer.findMany({
        where: { sessionId: ctx.sessionId, blockIndex: { gte: ctx.blockIndex - 2, lte: ctx.blockIndex } },
        select: { blockIndex: true, level: true, correct: true },
    });
    const block = (b: number): { level: number | null; correct: number; total: number } => {
        const as = recent.filter((a) => a.blockIndex === b);
        const levels = new Set(as.map((a) => a.level));
        return { level: levels.size === 1 ? (as[0]?.level ?? null) : null, correct: as.filter((a) => a.correct).length, total: as.length };
    };
    const b0 = block(ctx.blockIndex);
    const b1 = block(ctx.blockIndex - 1);
    const b2 = block(ctx.blockIndex - 2);
    const sameLevel = (x: typeof b0): boolean => x.total === 3 && x.level === ctx.level;
    if (sameLevel(b0) && sameLevel(b1) && sameLevel(b2)) out.push('PERSEVERANT');
    if (sameLevel(b0) && sameLevel(b1) && (b0.correct + b1.correct) / 6 >= 0.8) out.push('READY_ARCADE');
    out.push(...(await regularityBadges(tx, ctx.userId, ctx.now)));
    return out;
}

/** Badges « compte » : MENTOR (2 enfants + consentement), CURIOUS (aide ×5), LISTENER (TTS ×10). */
export async function accountBadges(tx: Tx, userId: string): Promise<string[]> {
    const out: string[] = [];
    const user = await tx.user.findUnique({ where: { id: userId }, select: { helpOpens: true, ttsPlays: true } });
    if (!user) return out;
    if (user.helpOpens >= 5) out.push('CURIOUS');
    if (user.ttsPlays >= 10) out.push('LISTENER');
    const children = await tx.family.count({ where: { parentUserId: userId } });
    if (children >= 2) out.push('MENTOR');
    return out;
}
