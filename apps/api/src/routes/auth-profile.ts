import type { FastifyInstance } from 'fastify';
import bcrypt from 'bcryptjs';
import type { Prisma } from '@prisma/client';
import { TERMS_VERSION, deleteMeSchema, patchMeSchema } from '@ludoskul/shared';
import { pseudoGuard } from '../modules/auth/pseudo-guard.js';
import { getPrisma } from '../modules/auth/db.js';
import { errorBody, normalizeEmail, targetHash } from '../modules/auth/crypto.js';
import { sendFailure, verifyEmailCode } from '../modules/auth/otp.js';
import { verifyOAuthProof } from '../modules/oauth/provider.js';
import { limitOtpVerify } from './auth-email.js';
import { requireUserId } from '../modules/auth/session.js';
import { authSchemas } from './auth-schemas.js';

/**
 * BE-2.9 Profil lecture/MAJ/suppression (08-§2, 08b-§5, 10-§3).
 * - GET me : profil + guest/rankingPublic/providers/devices/isChild.
 * - PATCH me : pseudo/avatar/country/theme/accessibility (+validation).
 * - DELETE me : vérification 2nd facteur (password|OTP|OAuth) + cascade +
 *   DeletedPseudo 30j + libération email/phone immédiate. Revue E3 : l'OTP doit viser un email
 *   d'une identité DE CE compte, l'OAuth un `sub` lié à CE compte ; un profil enfant est supprimé
 *   par son parent (`DELETE /api/family/children/:id`), jamais par lui-même.
 */

export async function profileRoutes(app: FastifyInstance): Promise<void> {
    app.get('/api/auth/me', { schema: authSchemas.me }, async (req, reply) => {
        const userId = await requireUserId(req, reply);
        if (!userId) return;
        const prisma = getPrisma();
        const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
        const identities = await prisma.identity.findMany({ where: { userId }, select: { provider: true } });
        const deviceCount = await prisma.device.count({ where: { userId, revokedAt: null } });
        return {
            id: user.id,
            email: user.email,
            pseudo: user.pseudo,
            avatarId: user.avatarId,
            country: user.country,
            xp: user.xp,
            level: user.level,
            theme: user.theme,
            accessibility: user.accessibility,
            guest: user.guest,
            rankingPublic: user.rankingPublic,
            isChild: user.isChild,
            providers: [...new Set(identities.map((i) => i.provider))],
            devices: deviceCount,
        };
    });

    app.patch('/api/auth/me', { schema: authSchemas.patchMe, preValidation: pseudoGuard }, async (req, reply) => {
        const userId = await requireUserId(req, reply);
        if (!userId) return;
        const parsed = patchMeSchema.safeParse(req.body);
        if (!parsed.success) {
            return reply.status(400).send(errorBody('VALIDATION_ERROR', 'Mise à jour invalide'));
        }
        const prisma = getPrisma();
        const current = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { isChild: true, guest: true, ageConfirmedAt: true } });
        // Classement public : jamais pour un enfant (choix du parent) ni un invité ; 15+ attesté uniquement (revue E5).
        const ranking: { ageConfirmedAt?: Date; termsVersion?: string; rankingPublic?: boolean } = {};
        if (parsed.data.ageConfirmed !== undefined || parsed.data.rankingPublic !== undefined) {
            if (current.isChild || current.guest) {
                return reply.status(403).send(errorBody('FORBIDDEN', 'Le classement public se règle par un parent (profil enfant) ou après création d’un compte.'));
            }
            if (parsed.data.ageConfirmed) {
                if (parsed.data.termsVersion !== TERMS_VERSION) {
                    return reply.status(400).send(errorBody('TERMS_OUTDATED', 'Les conditions d’utilisation ont changé : relis-les puis coche la case.'));
                }
                ranking.ageConfirmedAt = current.ageConfirmedAt ?? new Date();
                ranking.termsVersion = TERMS_VERSION;
                ranking.rankingPublic = parsed.data.rankingPublic ?? true;
            } else if (parsed.data.rankingPublic === true && !current.ageConfirmedAt) {
                return reply.status(403).send(errorBody('AGE_CONFIRMATION_REQUIRED', 'Confirme d’abord avoir 15 ans ou plus pour apparaître dans le classement public.'));
            } else if (parsed.data.rankingPublic !== undefined) {
                ranking.rankingPublic = parsed.data.rankingPublic;
            }
        }
        if (parsed.data.pseudo) {
            const clash =
                (await prisma.user.findFirst({ where: { pseudo: parsed.data.pseudo, id: { not: userId } }, select: { id: true } })) ??
                (await prisma.deletedPseudo.findUnique({ where: { pseudo: parsed.data.pseudo }, select: { id: true } }));
            if (clash) {
                return reply.status(409).send(errorBody('PSEUDO_TAKEN', 'Ce pseudo est déjà pris'));
            }
        }
        const user = await prisma.user.update({
            where: { id: userId },
            data: {
                pseudo: parsed.data.pseudo,
                avatarId: parsed.data.avatarId,
                country: parsed.data.country,
                theme: parsed.data.theme,
                accessibility: (parsed.data.accessibility ?? undefined) as Prisma.InputJsonValue | undefined,
                ...ranking,
            },
        });
        return {
            id: user.id,
            pseudo: user.pseudo,
            avatarId: user.avatarId,
            country: user.country,
            theme: user.theme,
            accessibility: user.accessibility,
            rankingPublic: user.rankingPublic,
        };
    });

    app.delete('/api/auth/me', { schema: authSchemas.deleteMe }, async (req, reply) => {
        const userId = await requireUserId(req, reply);
        if (!userId) return;
        const parsed = deleteMeSchema.safeParse(req.body ?? {});
        if (!parsed.success) {
            return reply.status(400).send(errorBody('VALIDATION_ERROR', 'Vérification requise pour supprimer ton compte'));
        }
        const prisma = getPrisma();
        const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
        if (user.isChild) {
            return reply.status(403).send(errorBody('FORBIDDEN', 'Demande à ton parent : il peut supprimer ton profil depuis son espace Famille.'));
        }
        if (user.guest) {
            // 08b-§5 : invité = purge immédiate, sans second facteur (il n'en a pas) ni réserve de pseudo.
            await prisma.user.delete({ where: { id: userId } });
            reply.clearCookie('refreshToken', { path: '/api/auth' });
            return reply.status(204).send();
        }
        let verified = false;
        if (parsed.data.password && user.passwordHash) {
            verified = await bcrypt.compare(parsed.data.password, user.passwordHash);
        } else if (parsed.data.otp) {
            const email = normalizeEmail(parsed.data.otp.email);
            // L'OTP doit prouver un email rattaché à CE compte (sinon : n'importe quelle adresse suffirait).
            const mine = await prisma.identity.findFirst({ where: { userId, emailLower: email }, select: { id: true } });
            if (mine) {
                if (!(await limitOtpVerify(app, req, reply, targetHash('email', email)))) return reply;
                const checked = await verifyEmailCode(email, parsed.data.otp.code);
                verified = !('status' in checked);
            }
        } else if (parsed.data.oauth) {
            const { provider, code, state } = parsed.data.oauth;
            const profile = await verifyOAuthProof(req, reply, provider, code, state);
            if ('status' in profile && profile.status !== 502) return sendFailure(reply, profile);
            if (!('status' in profile)) {
                const linked = await prisma.identity.findUnique({
                    where: { provider_providerSub: { provider, providerSub: profile.sub } },
                    select: { userId: true },
                });
                verified = linked?.userId === userId;
            }
        }
        if (!verified) {
            return reply.status(403).send(errorBody('FORBIDDEN', 'Vérification échouée. Suppression annulée.'));
        }
        await prisma.deletedPseudo.create({
            data: { pseudo: user.pseudo, expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) },
        });
        await prisma.user.delete({ where: { id: userId } });
        reply.clearCookie('refreshToken', { path: '/api/auth' });
        return reply.status(204).send();
    });
}
