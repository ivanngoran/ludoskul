import { Prisma } from '@prisma/client';
import { createId } from '@paralleldrive/cuid2';
import { DAILY_GOAL, DAILY_REWARD_XP, dailyChallengeFor, type DailyChallenge } from '@ludoskul/shared';
import { getPrisma } from '../auth/db.js';
import { streakDays } from './activity.js';
import { exerciseIdOf } from './catalog.js';
import { creditXp, utcDayBounds } from './xp.js';

/**
 * Défi du jour (récréatif) : objectif = 9 réponses training sur l'exercice du jour UTC,
 * ou une partie arcade terminée dessus (15/15 ou game over, pas un abandon).
 * Bonus XP crédité une seule fois (unicité DailyReward(userId, day)).
 */
export interface DailyStatus extends DailyChallenge {
    goal: number;
    progress: number;
    done: boolean;
    rewardXp: number;
    rewarded: boolean;
    streakDays: number;
}

export async function dailyStatus(userId: string, now = new Date()): Promise<DailyStatus> {
    const prisma = getPrisma();
    const { day, start, end } = utcDayBounds(now);
    const challenge = dailyChallengeFor(day);
    const exerciseId = await exerciseIdOf(challenge.exerciseCode);
    let answers = 0;
    let arcadeDone = false;
    if (exerciseId) {
        const rows = await prisma.$queryRaw<Array<{ n: bigint }>>`
            SELECT count(*) AS n FROM "Answer" a JOIN "Session" s ON s."id" = a."sessionId"
            WHERE s."userId" = ${userId} AND s."exerciseId" = ${exerciseId} AND a."mode" = 'TRAINING'
              AND a."createdAt" >= ${start} AND a."createdAt" < ${end}`;
        answers = Number(rows[0]?.n ?? 0);
        arcadeDone =
            (await prisma.session.count({
                where: {
                    userId,
                    exerciseId,
                    mode: 'ARCADE',
                    abandoned: false,
                    finishedAt: { gte: start, lt: end },
                    OR: [{ completed: true }, { gameOver: true }],
                },
            })) > 0;
    }
    const done = arcadeDone || answers >= DAILY_GOAL;
    let rewarded = (await prisma.dailyReward.count({ where: { userId, day } })) > 0;
    if (done && !rewarded) {
        try {
            await prisma.$transaction(async (tx) => {
                await tx.dailyReward.create({ data: { id: createId(), userId, day, exerciseCode: challenge.exerciseCode, xp: DAILY_REWARD_XP } });
                await creditXp(tx, userId, DAILY_REWARD_XP);
            });
        } catch (err) {
            // Course concurrente : un autre appel a déjà crédité le bonus (unicité userId+day).
            if (!(err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002')) throw err;
        }
        rewarded = true;
    }
    return {
        ...challenge,
        goal: DAILY_GOAL,
        progress: done ? DAILY_GOAL : Math.min(answers, DAILY_GOAL),
        done,
        rewardXp: DAILY_REWARD_XP,
        rewarded,
        streakDays: await streakDays(prisma, userId, now),
    };
}
