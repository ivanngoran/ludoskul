import { describe, expect, it } from 'vitest';
import {
    ARCADE_PERFECT_BONUS,
    accuracyPercent,
    arcadeLevelBonus,
    arcadeQuestionPoints,
    isFastAnswer,
    playerLevel,
    scoreArcadeRun,
    trainingXpWithCap,
    xpForPlayerLevel,
    xpFromArcadeScore,
    xpFromTrainingScore,
    type ArcadeAnswerRecord,
} from './scoring.js';
import { DAILY_MAX_LEVEL, DAILY_MIN_LEVEL, dailyChallengeFor, utcDateString, utcDayNumber } from './daily.js';
import { EXERCISES } from './constants/exercises.js';
import { answerSchema, createSessionSchema, migrateSyncPayload, progressSyncSchema, rankingQuerySchema } from './validators/index.js';

function run(levels: number, opts: { wrongAt?: Array<[number, number]>; timeMs?: number } = {}): ArcadeAnswerRecord[] {
    const out: ArcadeAnswerRecord[] = [];
    for (let level = 1; level <= levels; level++) {
        for (let i = 0; i < 3; i++) {
            const wrong = opts.wrongAt?.some(([l, q]) => l === level && q === i) ?? false;
            out.push({ level, questionIndex: i, correct: !wrong, timeMs: opts.timeMs ?? 1000 });
        }
    }
    return out;
}

describe('scoring 07-§3/§5', () => {
    it('exemple 07 : ADD L3, streak 2, reste 7.2s → 166 pts', () => {
        expect(arcadeQuestionPoints({ level: 3, streakBefore: 2, timeLeftMs: 7200, correct: true })).toBe(166);
        expect(arcadeQuestionPoints({ level: 3, streakBefore: 2, timeLeftMs: 7200, correct: false })).toBe(0);
    });

    it('bonus niveau L3 avec 2 vies = 260', () => {
        expect(arcadeLevelBonus(3, 2)).toBe(260);
    });

    it('bonus vitesse borné 0..50 même si temps négatif ou supérieur', () => {
        expect(arcadeQuestionPoints({ level: 1, streakBefore: 0, timeLeftMs: -500, correct: true })).toBe(100);
        expect(arcadeQuestionPoints({ level: 1, streakBefore: 0, timeLeftMs: 99999, correct: true })).toBe(150);
    });

    it('XP et niveau joueur', () => {
        expect(xpFromArcadeScore(12400)).toBe(1240);
        expect(xpFromTrainingScore(50_000)).toBe(200);
        expect(trainingXpWithCap(1000, 190)).toBe(10);
        expect(trainingXpWithCap(1000, 250)).toBe(0);
        expect(playerLevel(0)).toBe(1);
        expect(playerLevel(100)).toBe(2);
        expect(playerLevel(1600)).toBe(5);
        expect(playerLevel(8100)).toBe(10);
        expect(xpForPlayerLevel(5)).toBe(1600);
    });

    it('⚡ si correct en moins de 50 % du temps', () => {
        expect(isFastAnswer(1, 4999, true)).toBe(true);
        expect(isFastAnswer(1, 5000, true)).toBe(false);
        expect(isFastAnswer(1, 100, false)).toBe(false);
    });

    it('précision arrondie au dixième', () => {
        expect(accuracyPercent(41, 45)).toBe(91.1);
        expect(accuracyPercent(0, 0)).toBe(0);
    });
});

describe('scoreArcadeRun (recalcul serveur)', () => {
    it('45/45 : 15 niveaux, bonus parfait, série max 45', () => {
        const s = scoreArcadeRun(run(15));
        expect(s.finished).toBe(true);
        expect(s.levelFailed).toBe(false);
        expect(s.levelsCleared).toBe(15);
        expect(s.correct).toBe(45);
        expect(s.maxStreak).toBe(45);
        expect(s.perfectBonus).toBe(ARCADE_PERFECT_BONUS);
        const questions = s.points.reduce((a, b) => a + b, 0);
        const bonuses = s.levelBonuses.reduce((a, b) => a + b.bonus, 0);
        expect(s.score).toBe(questions + bonuses + ARCADE_PERFECT_BONUS);
        expect(s.fast).toBe(45);
    });

    it('3 erreurs au même niveau = niveau échoué, on réessaie (nouvelle tentative), score conservé', () => {
        const partial = scoreArcadeRun(run(2, { wrongAt: [[1, 0], [1, 1], [2, 0], [2, 1]] }));
        expect(partial.levelsCleared).toBe(2);
        expect(partial.level).toBe(3);
        expect(partial.lives).toBe(3);
        const over = scoreArcadeRun([
            ...run(1),
            { level: 2, questionIndex: 0, correct: false, timeMs: 9000 },
            { level: 2, questionIndex: 1, correct: false, timeMs: 9000 },
            { level: 2, questionIndex: 2, correct: false, timeMs: 9000 },
        ]);
        expect(over.levelFailed).toBe(true);
        expect(over.failures).toBe(1);
        expect(over.level).toBe(2);
        expect(over.attempt).toBe(1);
        expect(over.lives).toBe(3);
        expect(over.nextIndex).toBe(0);
        expect(over.levelsCleared).toBe(1);
        expect(over.streak).toBe(0);
        const scoreAfterFail = over.score;
        // Tentative 1 du niveau 2 réussie : le score continue de monter, niveau 3 débloqué.
        const retry = scoreArcadeRun([
            ...run(1),
            { level: 2, questionIndex: 0, correct: false, timeMs: 9000 },
            { level: 2, questionIndex: 1, correct: false, timeMs: 9000 },
            { level: 2, questionIndex: 2, correct: false, timeMs: 9000 },
            { level: 2, attempt: 1, questionIndex: 0, correct: true, timeMs: 2000 },
            { level: 2, attempt: 1, questionIndex: 1, correct: true, timeMs: 2000 },
            { level: 2, attempt: 1, questionIndex: 2, correct: true, timeMs: 2000 },
        ]);
        expect(retry.levelFailed).toBe(false);
        expect(retry.level).toBe(3);
        expect(retry.attempt).toBe(0);
        expect(retry.clearedAtAttempt[1]).toBe(1);
        expect(retry.score).toBeGreaterThan(scoreAfterFail);
        // Une réponse de l'ancienne tentative après l'échec est hors séquence.
        expect(() =>
            scoreArcadeRun([...run(1), ...[0, 1, 2].map((i) => ({ level: 2, questionIndex: i, correct: false, timeMs: 9000 })), { level: 2, questionIndex: 0, correct: true, timeMs: 1000 }]),
        ).toThrow();
    });

    it('série transverse et remise à 0 sur erreur', () => {
        const s = scoreArcadeRun(run(2, { wrongAt: [[1, 2]] }));
        expect(s.maxStreak).toBe(3);
        expect(s.streak).toBe(3);
        // L1 : 2 vies restantes → bonus 100 + 20 + 100.
        expect(s.levelBonuses[0]).toEqual({ level: 1, bonus: 220, livesLeft: 2 });
    });

    it('séquence invalide refusée', () => {
        expect(() => scoreArcadeRun([{ level: 2, questionIndex: 0, correct: true, timeMs: 1 }])).toThrow();
        expect(() =>
            scoreArcadeRun([
                { level: 1, questionIndex: 0, correct: true, timeMs: 1 },
                { level: 1, questionIndex: 2, correct: true, timeMs: 1 },
            ]),
        ).toThrow();
    });
});

describe('défi du jour', () => {
    it('déterministe, niveau 3-9, exercice actif', () => {
        const a = dailyChallengeFor('2026-12-16');
        expect(dailyChallengeFor('2026-12-16')).toEqual(a);
        expect(a.date).toBe('2026-12-16');
        expect(a.level).toBeGreaterThanOrEqual(DAILY_MIN_LEVEL);
        expect(a.level).toBeLessThanOrEqual(DAILY_MAX_LEVEL);
        expect(EXERCISES.some((e) => e.code === a.exerciseCode && e.isActive)).toBe(true);
    });

    it('parcourt tout le catalogue actif sur N jours et change chaque jour', () => {
        const active = EXERCISES.filter((e) => e.isActive);
        const seen = new Set<string>();
        let previous = '';
        const start = utcDayNumber('2027-01-01');
        for (let d = 0; d < active.length; d++) {
            const date = utcDateString(new Date((start + d) * 86_400_000));
            const c = dailyChallengeFor(date);
            expect(c.exerciseCode).not.toBe(previous);
            previous = c.exerciseCode;
            seen.add(c.exerciseCode);
        }
        expect(seen.size).toBe(active.length);
    });

    it('date invalide refusée', () => {
        expect(() => dailyChallengeFor('2026-02-30')).toThrow();
        expect(() => dailyChallengeFor('16/12/2026')).toThrow();
    });
});

describe('validateurs stricts (10-§2)', () => {
    it('champ inconnu refusé, keyboard accepté par la validation (rejet 422 en route)', () => {
        expect(createSessionSchema.safeParse({ exerciseCode: 'ADD', mode: 'ARCADE', inputMode: 'mouse', hack: 1 }).success).toBe(false);
        expect(createSessionSchema.safeParse({ exerciseCode: 'ADD', mode: 'ARCADE', inputMode: 'keyboard' }).success).toBe(true);
        expect(createSessionSchema.safeParse({ exerciseCode: 'NOPE', mode: 'ARCADE', inputMode: 'mouse' }).success).toBe(false);
    });

    it('réponse : chosen requis sauf timedOut', () => {
        const base = { level: 1, index: 0, questionHash: 'q_x', timeMs: 10, inputMode: 'mouse' };
        expect(answerSchema.safeParse(base).success).toBe(false);
        expect(answerSchema.safeParse({ ...base, timedOut: true }).success).toBe(true);
        expect(answerSchema.safeParse({ ...base, chosen: '3' }).success).toBe(true);
        expect(answerSchema.safeParse({ ...base, chosen: '3', index: 3 }).success).toBe(false);
    });

    it('ranking : limite ≤100 et période', () => {
        expect(rankingQuerySchema.parse({}).limit).toBe(100);
        expect(rankingQuerySchema.safeParse({ limit: '101' }).success).toBe(false);
        expect(rankingQuerySchema.safeParse({ period: 'year' }).success).toBe(false);
    });

    it('sync v0 migré en v1', () => {
        const parsed = progressSyncSchema.parse({
            version: 'ludo:v0',
            at: '2026-12-16T10:00:00Z',
            clientProgress: { ADD: { best: 1200, trainingCount: 30, levels: [2, 3] } },
        });
        const v1 = migrateSyncPayload(parsed);
        expect(v1.version).toBe('ludo:v1');
        expect(v1.clientProgress[0]).toMatchObject({ exerciseCode: 'ADD', bestScoreArcade: 1200, trainingQuestions: 30, trainingLevelsPracticed: [2, 3] });
    });
});
