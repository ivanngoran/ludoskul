import type { FastifyInstance } from 'fastify';
import {
    accuracyPercent,
    exerciseCodeParamsSchema,
    exerciseCodeSchema,
    exportQuerySchema,
    migrateSyncPayload,
    progressSyncSchema,
    type ExerciseCode,
} from '@ludoskul/shared';
import { decryptTarget, maskPhone } from '../modules/auth/crypto.js';
import { requireUserId } from '../modules/auth/session.js';
import { streakDays } from '../modules/game/activity.js';
import { BADGES, accountBadges, awardBadges } from '../modules/game/badges.js';
import { exerciseCodeOf, exerciseIdOf } from '../modules/game/catalog.js';
import { dailyStatus } from '../modules/game/daily.js';
import type { GameDeps } from '../modules/game/deps.js';
import { serializeProgress } from '../modules/game/progress.js';
import { optionalUserId, parseOr400, sendError, userRateLimit } from '../modules/http.js';
import { openApiSchemas } from './schemas.js';

/** Écart maximal accepté par synchronisation sur les compteurs training locaux (anti-gonflage). */
const SYNC_TRAINING_MAX_DELTA = 2000;

function round1(n: number): number {
    return Math.round(n * 10) / 10;
}

/** Plafonds des compteurs fun synchronisés (revue sécurité) : largement au-dessus d'un usage normal. */
export const COUNTER_MAX_PER_SYNC = 20;
export const COUNTER_MAX_PER_DAY = 50;

export async function progressRoutes(app: FastifyInstance, deps: GameDeps): Promise<void> {
    const { prisma } = deps;
    const perUser = userRateLimit(30, '1 minute');

    async function progressList(userId: string): Promise<Array<ReturnType<typeof serializeProgress>>> {
        const rows = await prisma.progress.findMany({ where: { userId }, include: { exercise: { select: { code: true, order: true } } } });
        return rows.sort((a, b) => a.exercise.order - b.exercise.order).map((p) => serializeProgress(p, p.exercise.code));
    }

    app.get('/api/progress', { schema: openApiSchemas.progressList, config: perUser }, async (req, reply) => {
        const userId = await requireUserId(req, reply);
        if (!userId) return reply;
        return { progress: await progressList(userId) };
    });

    app.get('/api/progress/:code', { schema: openApiSchemas.progressOne, config: perUser }, async (req, reply) => {
        const userId = await requireUserId(req, reply);
        if (!userId) return reply;
        const params = exerciseCodeParamsSchema.safeParse(req.params);
        const code = params.success ? exerciseCodeSchema.safeParse(params.data.code) : null;
        const exerciseId = code?.success ? await exerciseIdOf(code.data) : null;
        if (!code?.success || !exerciseId) return sendError(reply, 404, 'NOT_FOUND', 'Exercice inconnu');
        const p = await prisma.progress.findUnique({ where: { userId_exerciseId: { userId, exerciseId } } });
        // Jamais joué : volets vides (pas d'erreur, l'écran affiche « à découvrir »).
        return p
            ? serializeProgress(p, code.data)
            : {
                  exerciseCode: code.data,
                  bestScoreArcade: 0,
                  bestAccuracyArcade: 0,
                  maxLevelArcade: 0,
                  totalSessionsArcade: 0,
                  trainingQuestions: 0,
                  trainingAccuracy: 0,
                  trainingLevelsPracticed: [],
                  lastPlayed: null,
                  lastTrainingAt: null,
              };
    });

    app.get('/api/stats', { schema: openApiSchemas.stats, config: perUser }, async (req, reply) => {
        const userId = await requireUserId(req, reply);
        if (!userId) return reply;
        const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { xp: true, level: true } });
        // Parties arcade terminées et valides (abandons inclus dans le total, sessions invalidées exclues).
        const arcade = await prisma.session.findMany({
            where: { userId, mode: 'ARCADE', finishedAt: { not: null }, invalid: false },
            select: { exerciseId: true, score: true, accuracy: true, completed: true },
        });
        const training = await prisma.$queryRaw<Array<{ exerciseId: string; n: bigint; ok: bigint }>>`
            SELECT s."exerciseId", count(*) AS n, count(*) FILTER (WHERE a."correct") AS ok
            FROM "Answer" a JOIN "Session" s ON s."id" = a."sessionId"
            WHERE s."userId" = ${userId} AND a."mode" = 'TRAINING'
            GROUP BY s."exerciseId"`;
        const byId = new Map<string, { sessions: number; scoreSum: number; best: number; tq: number; tok: number }>();
        const slot = (id: string): { sessions: number; scoreSum: number; best: number; tq: number; tok: number } => {
            let v = byId.get(id);
            if (!v) {
                v = { sessions: 0, scoreSum: 0, best: 0, tq: 0, tok: 0 };
                byId.set(id, v);
            }
            return v;
        };
        for (const s of arcade) {
            const v = slot(s.exerciseId);
            v.sessions += 1;
            v.scoreSum += s.score;
            if (s.completed) v.best = Math.max(v.best, s.score);
        }
        for (const t of training) {
            const v = slot(t.exerciseId);
            v.tq += Number(t.n);
            v.tok += Number(t.ok);
        }
        const byExercise: Array<{
            code: ExerciseCode;
            sessionsArcade: number;
            avgScoreArcade: number;
            bestScoreArcade: number;
            trainingQuestions: number;
            avgAccuracyTraining: number;
        }> = [];
        for (const [exerciseId, v] of byId) {
            const code = await exerciseCodeOf(exerciseId);
            if (!code) continue;
            byExercise.push({
                code,
                sessionsArcade: v.sessions,
                avgScoreArcade: v.sessions ? round1(v.scoreSum / v.sessions) : 0,
                bestScoreArcade: v.best,
                trainingQuestions: v.tq,
                avgAccuracyTraining: accuracyPercent(v.tok, v.tq),
            });
        }
        byExercise.sort((a, b) => a.code.localeCompare(b.code));
        const totalTq = training.reduce((n, t) => n + Number(t.n), 0);
        const totalTok = training.reduce((n, t) => n + Number(t.ok), 0);
        const last = await prisma.session.findMany({
            where: { userId },
            orderBy: { createdAt: 'desc' },
            take: 50,
            include: { exercise: { select: { code: true } } },
        });
        return {
            totals: {
                sessionsArcade: arcade.length,
                completedArcade: arcade.filter((s) => s.completed).length,
                questionsTraining: totalTq,
                xp: user.xp,
                level: user.level,
                avgAccuracyArcade: arcade.length ? round1(arcade.reduce((n, s) => n + s.accuracy, 0) / arcade.length) : 0,
                avgAccuracyTraining: accuracyPercent(totalTok, totalTq),
                streakDays: await streakDays(prisma, userId),
                badges: await prisma.userBadge.count({ where: { userId } }),
            },
            byExercise,
            lastSessions: last.map((s) => ({
                id: s.id,
                exerciseCode: s.exercise.code,
                mode: s.mode,
                score: s.score,
                trainingScore: s.trainingScore,
                correct: s.correct,
                total: s.total,
                accuracy: s.accuracy,
                maxLevel: s.maxLevel,
                completed: s.completed,
                stopped: s.stopped,
                abandoned: s.abandoned,
                assisted: s.assisted,
                createdAt: s.createdAt.toISOString(),
                finishedAt: s.finishedAt?.toISOString() ?? null,
            })),
        };
    });

    // Référentiel 39 badges (07-§5) ; `earned` renseigné si Bearer valide (route publique sinon).
    app.get('/api/badges', { schema: openApiSchemas.badgeList }, async (req) => {
        const userId = await optionalUserId(req);
        const earned = userId
            ? new Map((await prisma.userBadge.findMany({ where: { userId } })).map((b) => [b.badgeCode, b.earnedAt.toISOString()]))
            : new Map<string, string>();
        return {
            badges: BADGES.map((b) => ({
                code: b.code,
                name: b.name,
                description: b.description,
                xpBonus: b.xpBonus,
                icon: b.icon,
                ...(b.requires ? { requires: b.requires } : {}),
                earned: earned.has(b.code),
                earnedAt: earned.get(b.code) ?? null,
            })),
        };
    });

    // 08b-§5 : sync idempotente — arcade = serveur gagne ; training/prefs/compteurs = fusion.
    app.put('/api/progress/sync', { schema: openApiSchemas.progressSync, config: perUser }, async (req, reply) => {
        const userId = await requireUserId(req, reply);
        if (!userId) return reply;
        const input = parseOr400(progressSyncSchema, req.body, reply);
        if (!input) return reply;
        const payload = migrateSyncPayload(input);
        const conflicts: Array<{ scope: 'arcade' | 'training' | 'prefs' | 'counters'; exerciseCode?: ExerciseCode; resolution: 'server' | 'merge' }> = [];
        const badges = await prisma.$transaction(async (tx) => {
            for (const item of payload.clientProgress) {
                const exerciseId = await exerciseIdOf(item.exerciseCode);
                if (!exerciseId) continue;
                const p = await tx.progress.findUnique({ where: { userId_exerciseId: { userId, exerciseId } } });
                const server = p ?? { bestScoreArcade: 0, maxLevelArcade: 0, totalSessionsArcade: 0, trainingQuestions: 0, trainingAccuracy: 0, trainingLevelsPracticed: [] as number[], lastTrainingAt: null };
                const arcadeDiffers =
                    (item.bestScoreArcade !== undefined && item.bestScoreArcade !== server.bestScoreArcade) ||
                    (item.maxLevelArcade !== undefined && item.maxLevelArcade !== server.maxLevelArcade) ||
                    (item.totalSessionsArcade !== undefined && item.totalSessionsArcade !== server.totalSessionsArcade);
                // Anti-triche : un score arcade ne vient jamais du client.
                if (arcadeDiffers) conflicts.push({ scope: 'arcade', exerciseCode: item.exerciseCode, resolution: 'server' });
                const clientTq = item.trainingQuestions ?? 0;
                const tq = Math.max(server.trainingQuestions, Math.min(clientTq, server.trainingQuestions + SYNC_TRAINING_MAX_DELTA));
                const levels = [...new Set([...server.trainingLevelsPracticed, ...(item.trainingLevelsPracticed ?? [])])].sort((a, b) => a - b);
                const accuracy = tq > server.trainingQuestions && item.trainingAccuracy !== undefined ? round1(item.trainingAccuracy) : server.trainingAccuracy;
                const clientAt = item.lastTrainingAt ? new Date(item.lastTrainingAt) : null;
                const lastTrainingAt = clientAt && (!server.lastTrainingAt || clientAt > server.lastTrainingAt) && clientAt <= new Date() ? clientAt : server.lastTrainingAt;
                const trainingChanged = tq !== server.trainingQuestions || levels.length !== server.trainingLevelsPracticed.length || lastTrainingAt !== server.lastTrainingAt;
                if (!trainingChanged) continue;
                conflicts.push({ scope: 'training', exerciseCode: item.exerciseCode, resolution: 'merge' });
                await tx.progress.upsert({
                    where: { userId_exerciseId: { userId, exerciseId } },
                    create: { userId, exerciseId, trainingQuestions: tq, trainingAccuracy: accuracy, trainingLevelsPracticed: levels, lastTrainingAt },
                    update: { trainingQuestions: tq, trainingAccuracy: accuracy, trainingLevelsPracticed: levels, lastTrainingAt },
                });
            }
            const user = await tx.user.findUniqueOrThrow({
                where: { id: userId },
                select: { theme: true, accessibility: true, prefsUpdatedAt: true, helpOpens: true, ttsPlays: true, countersDay: true, helpOpensDay: true, ttsPlaysDay: true },
            });
            if (payload.clientPrefs) {
                const at = new Date(payload.clientPrefs.updatedAt);
                if (!user.prefsUpdatedAt || (at > user.prefsUpdatedAt && at <= new Date(Date.now() + 60_000))) {
                    const current = typeof user.accessibility === 'object' && user.accessibility !== null && !Array.isArray(user.accessibility) ? user.accessibility : {};
                    await tx.user.update({
                        where: { id: userId },
                        data: {
                            theme: payload.clientPrefs.theme ?? user.theme,
                            accessibility: { ...current, ...(payload.clientPrefs.accessibility ?? {}) },
                            prefsUpdatedAt: at,
                        },
                    });
                    conflicts.push({ scope: 'prefs', resolution: 'merge' });
                } else {
                    conflicts.push({ scope: 'prefs', resolution: 'server' });
                }
            }
            if (payload.counters) {
                // Revue sécurité : valeurs client jamais reprises telles quelles (badges CURIOUS/LISTENER) —
                // progression plafonnée par synchronisation et par jour UTC.
                const day = new Date().toISOString().slice(0, 10);
                const sameDay = user.countersDay === day;
                const grant = (server: number, client: number | undefined, usedToday: number): number =>
                    Math.max(0, Math.min(Math.max(0, (client ?? 0) - server), COUNTER_MAX_PER_SYNC, COUNTER_MAX_PER_DAY - usedToday));
                const helpGain = grant(user.helpOpens, payload.counters.helpOpens, sameDay ? user.helpOpensDay : 0);
                const ttsGain = grant(user.ttsPlays, payload.counters.ttsPlays, sameDay ? user.ttsPlaysDay : 0);
                if (helpGain > 0 || ttsGain > 0) {
                    await tx.user.update({
                        where: { id: userId },
                        data: {
                            helpOpens: user.helpOpens + helpGain,
                            ttsPlays: user.ttsPlays + ttsGain,
                            countersDay: day,
                            helpOpensDay: (sameDay ? user.helpOpensDay : 0) + helpGain,
                            ttsPlaysDay: (sameDay ? user.ttsPlaysDay : 0) + ttsGain,
                        },
                    });
                    conflicts.push({ scope: 'counters', resolution: 'merge' });
                }
            }
            return awardBadges(tx, userId, await accountBadges(tx, userId));
        });
        const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { theme: true, accessibility: true, prefsUpdatedAt: true, helpOpens: true, ttsPlays: true } });
        const accessibility = typeof user.accessibility === 'object' && user.accessibility !== null && !Array.isArray(user.accessibility) ? user.accessibility : {};
        return {
            merged: {
                progress: await progressList(userId),
                prefs: { theme: user.theme, accessibility, updatedAt: user.prefsUpdatedAt?.toISOString() ?? null },
                counters: { helpOpens: user.helpOpens, ttsPlays: user.ttsPlays },
            },
            conflicts,
            badges,
        };
    });

    app.get('/api/daily', { schema: openApiSchemas.daily, config: perUser }, async (req, reply) => {
        const userId = await requireUserId(req, reply);
        if (!userId) return reply;
        return dailyStatus(userId);
    });

    // BE-6.4 / RGPD : export complet 1 clic, sans secret ni empreinte (hash, seed, sub fournisseur).
    app.get('/api/export', { schema: openApiSchemas.exportData, config: userRateLimit(5, '1 minute') }, async (req, reply) => {
        const userId = await requireUserId(req, reply);
        if (!userId) return reply;
        const query = parseOr400(exportQuerySchema, req.query, reply);
        if (!query) return reply;
        let targetId = userId;
        if (query.childId && query.childId !== userId) {
            const child = await prisma.user.findUnique({ where: { id: query.childId }, select: { parentId: true } });
            const family = await prisma.family.findUnique({ where: { childUserId: query.childId } });
            // Jamais 403 : un profil qui n'est pas son enfant « n'existe pas » pour lui (anti-IDOR).
            if (!child || (child.parentId !== userId && family?.parentUserId !== userId)) {
                return sendError(reply, 404, 'NOT_FOUND', 'Profil introuvable');
            }
            targetId = query.childId;
        }
        return exportUser(deps, targetId);
    });
}

async function exportUser(deps: GameDeps, userId: string): Promise<Record<string, unknown>> {
    const { prisma } = deps;
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const identities = await prisma.identity.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } });
    const devices = await prisma.device.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } });
    const asParent = await prisma.family.findMany({ where: { parentUserId: userId } });
    const asChild = await prisma.family.findMany({ where: { childUserId: userId } });
    const childPseudos = new Map(
        (await prisma.user.findMany({ where: { id: { in: asParent.map((f) => f.childUserId) } }, select: { id: true, pseudo: true } })).map((u) => [u.id, u.pseudo]),
    );
    const sessions = await prisma.session.findMany({
        where: { userId },
        orderBy: { createdAt: 'asc' },
        include: { exercise: { select: { code: true } }, answers: { orderBy: [{ level: 'asc' }, { blockIndex: 'asc' }, { questionIndex: 'asc' }] } },
    });
    const progress = await prisma.progress.findMany({ where: { userId }, include: { exercise: { select: { code: true } } } });
    const badges = await prisma.userBadge.findMany({ where: { userId }, orderBy: { earnedAt: 'asc' } });
    const rankings = await prisma.ranking.findMany({ where: { userId }, orderBy: { weekStart: 'asc' }, include: { exercise: { select: { code: true } } } });
    const daily = await prisma.dailyReward.findMany({ where: { userId }, orderBy: { day: 'asc' } });
    return {
        version: 'ludoskul-export-v1',
        exportedAt: new Date().toISOString(),
        profile: {
            id: user.id,
            email: user.email,
            pseudo: user.pseudo,
            avatarId: user.avatarId,
            country: user.country,
            xp: user.xp,
            level: user.level,
            theme: user.theme,
            accessibility: user.accessibility,
            birthYear: user.birthYear,
            isChild: user.isChild,
            rankingPublic: user.rankingPublic,
            guest: user.guest,
            helpOpens: user.helpOpens,
            ttsPlays: user.ttsPlays,
            createdAt: user.createdAt.toISOString(),
            updatedAt: user.updatedAt.toISOString(),
        },
        identities: identities.map((i) => {
            const phone = i.phoneE164Encrypted ? decryptTarget(i.phoneE164Encrypted) : null;
            return {
                provider: i.provider,
                email: i.emailLower,
                phone: phone ? maskPhone(phone) : null,
                emailVerifiedAt: i.emailVerifiedAt?.toISOString() ?? null,
                phoneVerifiedAt: i.phoneVerifiedAt?.toISOString() ?? null,
                createdAt: i.createdAt.toISOString(),
                lastUsedAt: i.lastUsedAt.toISOString(),
            };
        }),
        devices: devices.map((d) => ({
            label: d.label,
            createdAt: d.createdAt.toISOString(),
            lastSeenAt: d.lastSeenAt.toISOString(),
            revokedAt: d.revokedAt?.toISOString() ?? null,
        })),
        family: [
            ...asParent.map((f) => ({ role: 'parent', childPseudo: childPseudos.get(f.childUserId) ?? null, consentAt: f.consentAt.toISOString(), consentText: f.consentText })),
            ...asChild.map((f) => ({ role: 'child', consentAt: f.consentAt.toISOString(), consentText: f.consentText })),
        ],
        sessions: sessions.map((s) => ({
            id: s.id,
            exerciseCode: s.exercise.code,
            mode: s.mode,
            startLevel: s.startLevel,
            maxLevel: s.maxLevel,
            score: s.score,
            trainingScore: s.trainingScore,
            correct: s.correct,
            total: s.total,
            accuracy: s.accuracy,
            timeSpent: s.timeSpent,
            completed: s.completed,
            stopped: s.stopped,
            abandoned: s.abandoned,
            gameOver: s.gameOver,
            assisted: s.assisted,
            xpGained: s.xpGained,
            createdAt: s.createdAt.toISOString(),
            finishedAt: s.finishedAt?.toISOString() ?? null,
            answers: s.answers.map((a) => ({
                level: a.level,
                blockIndex: a.blockIndex,
                questionIndex: a.questionIndex,
                chosen: a.chosen,
                correct: a.correct,
                timedOut: a.timedOut,
                timeMs: a.timeMs,
                points: a.points,
                createdAt: a.createdAt.toISOString(),
            })),
        })),
        progress: progress.map((p) => serializeProgress(p, p.exercise.code)),
        badges: badges.map((b) => ({ code: b.badgeCode, earnedAt: b.earnedAt.toISOString() })),
        rankings: rankings.map((r) => ({
            exerciseCode: r.exercise.code,
            weekStart: r.weekStart.toISOString(),
            score: r.score,
            accuracy: r.accuracy,
            timeSpent: r.timeSpent,
            maxLevel: r.maxLevel,
            rank: r.rank,
            finishedAt: r.finishedAt.toISOString(),
        })),
        dailyRewards: daily.map((d) => ({ day: d.day, exerciseCode: d.exerciseCode, xp: d.xp })),
    };
}
