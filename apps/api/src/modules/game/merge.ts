import { compareRank } from '../ranking/store.js';
import { creditXp, type Tx } from './xp.js';

function round1(n: number): number {
    return Math.round(n * 10) / 10;
}

function maxDate(a: Date | null, b: Date | null): Date | null {
    if (!a) return b;
    if (!b) return a;
    return a > b ? a : b;
}

/**
 * Fusion des données de jeu d'un compte (invité) vers un autre (BE-2.10, 08b-§5) sans violer
 * les contraintes d'unicité : meilleur classement conservé, progression fusionnée (max/somme/union),
 * badges/défis dédoublonnés, XP créditée avec recalcul du niveau. À appeler dans une transaction.
 */
export async function mergeGameData(tx: Tx, fromId: string, toId: string, now = new Date()): Promise<void> {
    // 1 session active par (exercice, mode) : la partie invitée en conflit est close (abandon sauvegardé).
    const open = await tx.session.findMany({ where: { userId: fromId, finishedAt: null }, select: { id: true, exerciseId: true, mode: true } });
    for (const s of open) {
        const clash = await tx.session.count({ where: { userId: toId, exerciseId: s.exerciseId, mode: s.mode, finishedAt: null } });
        if (clash > 0) await tx.session.update({ where: { id: s.id }, data: { finishedAt: now, abandoned: true } });
    }
    await tx.session.updateMany({ where: { userId: fromId }, data: { userId: toId } });

    for (const r of await tx.ranking.findMany({ where: { userId: fromId } })) {
        const existing = await tx.ranking.findUnique({ where: { userId_exerciseId_weekStart: { userId: toId, exerciseId: r.exerciseId, weekStart: r.weekStart } } });
        if (!existing) {
            await tx.ranking.update({ where: { id: r.id }, data: { userId: toId } });
        } else if (compareRank({ ...r, userId: toId }, existing) < 0) {
            await tx.ranking.delete({ where: { id: existing.id } });
            await tx.ranking.update({ where: { id: r.id }, data: { userId: toId } });
        } else {
            await tx.ranking.delete({ where: { id: r.id } });
        }
    }

    for (const p of await tx.progress.findMany({ where: { userId: fromId } })) {
        const t = await tx.progress.findUnique({ where: { userId_exerciseId: { userId: toId, exerciseId: p.exerciseId } } });
        if (!t) {
            await tx.progress.update({ where: { id: p.id }, data: { userId: toId } });
            continue;
        }
        const tq = t.trainingQuestions + p.trainingQuestions;
        await tx.progress.update({
            where: { id: t.id },
            data: {
                bestScoreArcade: Math.max(t.bestScoreArcade, p.bestScoreArcade),
                bestAccuracyArcade: Math.max(t.bestAccuracyArcade, p.bestAccuracyArcade),
                maxLevelArcade: Math.max(t.maxLevelArcade, p.maxLevelArcade),
                totalSessionsArcade: t.totalSessionsArcade + p.totalSessionsArcade,
                trainingQuestions: tq,
                trainingAccuracy: tq ? round1((t.trainingAccuracy * t.trainingQuestions + p.trainingAccuracy * p.trainingQuestions) / tq) : 0,
                trainingLevelsPracticed: [...new Set([...t.trainingLevelsPracticed, ...p.trainingLevelsPracticed])].sort((a, b) => a - b),
                lastPlayed: maxDate(t.lastPlayed, p.lastPlayed),
                lastTrainingAt: maxDate(t.lastTrainingAt, p.lastTrainingAt),
            },
        });
        await tx.progress.delete({ where: { id: p.id } });
    }

    for (const b of await tx.userBadge.findMany({ where: { userId: fromId } })) {
        const t = await tx.userBadge.findUnique({ where: { userId_badgeCode: { userId: toId, badgeCode: b.badgeCode } } });
        if (!t) await tx.userBadge.update({ where: { id: b.id }, data: { userId: toId } });
        else {
            if (b.earnedAt < t.earnedAt) await tx.userBadge.update({ where: { id: t.id }, data: { earnedAt: b.earnedAt } });
            await tx.userBadge.delete({ where: { id: b.id } });
        }
    }

    for (const d of await tx.dailyReward.findMany({ where: { userId: fromId } })) {
        const t = await tx.dailyReward.findUnique({ where: { userId_day: { userId: toId, day: d.day } } });
        if (!t) await tx.dailyReward.update({ where: { id: d.id }, data: { userId: toId } });
        else await tx.dailyReward.delete({ where: { id: d.id } });
    }

    for (const x of await tx.trainingXpDay.findMany({ where: { userId: fromId } })) {
        const t = await tx.trainingXpDay.findUnique({ where: { userId_exerciseId_day: { userId: toId, exerciseId: x.exerciseId, day: x.day } } });
        if (!t) await tx.trainingXpDay.update({ where: { id: x.id }, data: { userId: toId } });
        else {
            await tx.trainingXpDay.update({ where: { id: t.id }, data: { xp: t.xp + x.xp } });
            await tx.trainingXpDay.delete({ where: { id: x.id } });
        }
    }

    await tx.rankingReport.updateMany({ where: { reporterId: fromId }, data: { reporterId: toId } });
    await tx.rankingReport.updateMany({ where: { reportedUserId: fromId }, data: { reportedUserId: toId } });

    const from = await tx.user.findUniqueOrThrow({ where: { id: fromId }, select: { xp: true, helpOpens: true, ttsPlays: true } });
    const to = await tx.user.findUniqueOrThrow({ where: { id: toId }, select: { helpOpens: true, ttsPlays: true } });
    await tx.user.update({
        where: { id: toId },
        data: { helpOpens: Math.max(from.helpOpens, to.helpOpens), ttsPlays: Math.max(from.ttsPlays, to.ttsPlays) },
    });
    await creditXp(tx, toId, from.xp);
}
