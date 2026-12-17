import type { Progress } from '@prisma/client';
import type { Tx } from './xp.js';

/**
 * Agrégats Progress 2 volets (08-§1, BE-6.1) : le training n'écrase jamais le volet arcade.
 */

function round1(n: number): number {
    return Math.round(n * 10) / 10;
}

export async function recordTrainingAnswer(tx: Tx, userId: string, exerciseId: string, level: number, correct: boolean, at: Date): Promise<void> {
    const existing = await tx.progress.findUnique({ where: { userId_exerciseId: { userId, exerciseId } } });
    if (!existing) {
        await tx.progress.create({
            data: {
                userId,
                exerciseId,
                trainingQuestions: 1,
                trainingAccuracy: correct ? 100 : 0,
                trainingLevelsPracticed: [level],
                lastTrainingAt: at,
                lastPlayed: at,
            },
        });
        return;
    }
    const n = existing.trainingQuestions;
    const accuracy = round1((existing.trainingAccuracy * n + (correct ? 100 : 0)) / (n + 1));
    const levels = [...new Set([...existing.trainingLevelsPracticed, level])].sort((a, b) => a - b);
    await tx.progress.update({
        where: { id: existing.id },
        data: {
            trainingQuestions: { increment: 1 },
            trainingAccuracy: accuracy,
            trainingLevelsPracticed: levels,
            lastTrainingAt: at,
            lastPlayed: at,
        },
    });
}

export interface ArcadeEnd {
    score: number;
    accuracy: number;
    maxLevel: number;
    /** 15/15 réussis (seules ces parties comptent pour le meilleur score, 09-§1). */
    completed: boolean;
    assisted: boolean;
    at: Date;
}

export async function recordArcadeEnd(tx: Tx, userId: string, exerciseId: string, end: ArcadeEnd): Promise<Progress> {
    const existing = await tx.progress.findUnique({ where: { userId_exerciseId: { userId, exerciseId } } });
    const eligible = end.completed && !end.assisted;
    if (!existing) {
        return tx.progress.create({
            data: {
                userId,
                exerciseId,
                bestScoreArcade: eligible ? end.score : 0,
                bestAccuracyArcade: eligible ? end.accuracy : 0,
                maxLevelArcade: end.maxLevel,
                totalSessionsArcade: 1,
                lastPlayed: end.at,
            },
        });
    }
    const better = eligible && end.score > existing.bestScoreArcade;
    return tx.progress.update({
        where: { id: existing.id },
        data: {
            totalSessionsArcade: { increment: 1 },
            maxLevelArcade: Math.max(existing.maxLevelArcade, end.maxLevel),
            bestScoreArcade: better ? end.score : existing.bestScoreArcade,
            bestAccuracyArcade: eligible ? Math.max(existing.bestAccuracyArcade, end.accuracy) : existing.bestAccuracyArcade,
            lastPlayed: end.at,
        },
    });
}

export function serializeProgress(p: Progress, exerciseCode: string): {
    exerciseCode: string;
    bestScoreArcade: number;
    bestAccuracyArcade: number;
    maxLevelArcade: number;
    totalSessionsArcade: number;
    trainingQuestions: number;
    trainingAccuracy: number;
    trainingLevelsPracticed: number[];
    lastPlayed: string | null;
    lastTrainingAt: string | null;
} {
    return {
        exerciseCode,
        bestScoreArcade: p.bestScoreArcade,
        bestAccuracyArcade: round1(p.bestAccuracyArcade),
        maxLevelArcade: p.maxLevelArcade,
        totalSessionsArcade: p.totalSessionsArcade,
        trainingQuestions: p.trainingQuestions,
        trainingAccuracy: round1(p.trainingAccuracy),
        trainingLevelsPracticed: p.trainingLevelsPracticed,
        lastPlayed: p.lastPlayed?.toISOString() ?? null,
        lastTrainingAt: p.lastTrainingAt?.toISOString() ?? null,
    };
}
