import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { guestSchema, guestUpgradeSchema, type upgradeProofSchema } from '@ludoskul/shared';
import { pseudoGuard } from '../modules/auth/pseudo-guard.js';
import { z } from 'zod';
import { getPrisma } from '../modules/auth/db.js';
import { encryptTarget, errorBody, normalizeEmail, targetHash } from '../modules/auth/crypto.js';
import { issueSession, requireUserId } from '../modules/auth/session.js';
import { authSchemas } from './auth-schemas.js';
import { sendFailure, verifyEmailCode, type OtpFailure } from '../modules/auth/otp.js';
import { normalizePhone, phoneHash, verifyPhoneCode } from '../modules/phone/otp-phone.js';
import { verifyOAuthProof } from '../modules/oauth/provider.js';
import { attestationData, claimVerifiedEmail, ensureUniquePseudo } from '../modules/auth/users.js';
import { mergeGameData } from '../modules/game/merge.js';
import { HOUR_MS, enforceLimits } from '../modules/limits.js';
import { limitOtpVerify } from './auth-email.js';

/** Créations d'invités par IP et par heure (revue M7) ; ajustable pour une classe derrière un NAT. */
function guestPerIpPerHour(): number {
    const v = Number(process.env.GUEST_PER_IP_PER_HOUR);
    return Number.isFinite(v) && v > 0 ? v : 30;
}

type UpgradeProof = z.infer<typeof upgradeProofSchema>;
type UpgradeIdentity =
    | { provider: 'email'; providerSub: string; emailLower: string }
    | { provider: 'phone'; providerSub: string; phoneHashValue: string; phoneEncrypted: string }
    | { provider: 'google' | 'apple'; providerSub: string; emailLower: string | null };

async function resolveUpgradeProof(
    app: FastifyInstance,
    req: FastifyRequest,
    reply: FastifyReply,
    proof: UpgradeProof,
): Promise<{ targetUserId: string | null; identityData: UpgradeIdentity } | OtpFailure | { status: number; code: string; message: string } | 'limited'> {
    const prisma = getPrisma();
    if (proof.type === 'email') {
        const email = normalizeEmail(proof.email);
        if (!(await limitOtpVerify(app, req, reply, targetHash('email', email)))) return 'limited';
        const checked = await verifyEmailCode(email, proof.code);
        if ('status' in checked) return checked;
        // Preuve fraîche : un compte non vérifié portant cet email est repris (revue E1).
        const owner = await claimVerifiedEmail(email);
        return { targetUserId: owner?.id ?? null, identityData: { provider: 'email', providerSub: `email:${email}`, emailLower: email } };
    }
    if (proof.type === 'phone') {
        const e164 = normalizePhone(proof.phone);
        if (!e164) return { status: 400, code: 'PHONE_INVALID', message: 'Numéro invalide.' };
        const hash = phoneHash(e164);
        if (!(await limitOtpVerify(app, req, reply, hash))) return 'limited';
        const checked = await verifyPhoneCode(e164, proof.code);
        if ('status' in checked) return checked;
        const owner = await prisma.identity.findUnique({ where: { phoneHash: hash }, select: { userId: true } });
        return {
            targetUserId: owner?.userId ?? null,
            identityData: { provider: 'phone', providerSub: `phone:${hash.slice(0, 24)}`, phoneHashValue: hash, phoneEncrypted: encryptTarget(e164) },
        };
    }
    if (!(await enforceLimits(app.limiter, reply, [{ key: `otpv:ip:${req.ip}`, max: 20, windowMs: HOUR_MS }]))) return 'limited';
    const profile = await verifyOAuthProof(req, reply, proof.provider, proof.code, proof.state);
    if ('status' in profile) return profile;
    if (!profile.emailVerified) {
        return { status: 422, code: 'PROVIDER_ERROR', message: 'Preuve OAuth invalide. Réessaie.' };
    }
    const owner = await prisma.identity.findUnique({
        where: { provider_providerSub: { provider: proof.provider, providerSub: profile.sub } },
        select: { userId: true },
    });
    return {
        targetUserId: owner?.userId ?? null,
        identityData: {
            provider: proof.provider,
            providerSub: profile.sub,
            emailLower: profile.isRelay ? null : normalizeEmail(profile.email),
        },
    };
}

/**
 * BE-2.5 Invité + upgrade sans perte (08b-§4).
 * - POST guest : User guest=true + Device léger + tokens (guestToken = refresh).
 * - POST guest/upgrade (Bearer guest + preuve provider) : merge transactionnel
 *   (xp/sessions/answers/progress/badges réassignés, guest=false, Identity liée).
 *   Idempotent : 2e upgrade → 200 même user.
 */

export async function guestRoutes(app: FastifyInstance): Promise<void> {
    app.post('/api/auth/guest', { schema: authSchemas.guest, preValidation: pseudoGuard }, async (req, reply) => {
        const parsed = guestSchema.safeParse(req.body);
        if (!parsed.success) {
            return reply.status(400).send(errorBody('VALIDATION_ERROR', 'Pseudo invalide (3-16, lettres/chiffres/_/-)'));
        }
        if (!(await enforceLimits(app.limiter, reply, [{ key: `guest:ip:${req.ip}`, max: guestPerIpPerHour(), windowMs: HOUR_MS }], 'Trop de comptes invités créés depuis cette connexion. Réessaie plus tard.'))) {
            return reply;
        }
        const prisma = getPrisma();
        const pseudo = await ensureUniquePseudo(parsed.data.pseudo);
        // Invité : jamais dans le Top public (revue E5, données de mineurs possibles).
        const user = await prisma.user.create({ data: { pseudo, guest: true, rankingPublic: false }, select: { id: true, pseudo: true } });
        const { accessToken, refreshExpiresAt } = await issueSession(reply, user.id, 'invité');
        return reply.status(201).send({
            user: { id: user.id, pseudo: user.pseudo, guest: true },
            accessToken,
            refreshExpiresAt,
        });
    });

    app.post('/api/auth/guest/upgrade', { schema: authSchemas.guestUpgrade }, async (req, reply) => {
        const guestId = await requireUserId(req, reply);
        if (!guestId) return;
        const parsed = guestUpgradeSchema.safeParse(req.body);
        if (!parsed.success) {
            return reply.status(400).send(errorBody('VALIDATION_ERROR', 'Preuve de compte requise'));
        }
        const prisma = getPrisma();
        const guest = await prisma.user.findUnique({ where: { id: guestId } });
        if (!guest) {
            return reply.status(401).send(errorBody('UNAUTHORIZED', 'Session invité introuvable'));
        }
        if (!guest.guest) {
            const { accessToken, refreshExpiresAt } = await issueSession(reply, guest.id, 'appareil');
            return { upgraded: true, already: true, user: { id: guest.id, pseudo: guest.pseudo }, accessToken, refreshExpiresAt };
        }
        const proof = parsed.data.proof;
        const resolved = await resolveUpgradeProof(app, req, reply, proof);
        if (resolved === 'limited') return reply;
        if ('status' in resolved) return sendFailure(reply, resolved);
        const { targetUserId, identityData } = resolved;

        if (targetUserId && targetUserId !== guestId) {
            await mergeGuestIntoUser(guestId, targetUserId, identityData);
            const user = await prisma.user.findUniqueOrThrow({ where: { id: targetUserId } });
            const { accessToken, refreshExpiresAt } = await issueSession(reply, user.id);
            return { upgraded: true, user: { id: user.id, pseudo: user.pseudo }, accessToken, refreshExpiresAt };
        }
        const attested = attestationData({ ageConfirmed: parsed.data.ageConfirmed, termsVersion: parsed.data.termsVersion });
        await prisma.$transaction(async (tx) => {
            await tx.user.update({ where: { id: guestId }, data: { guest: false, ...attested } });
            if (identityData.provider === 'email') {
                await tx.user.update({ where: { id: guestId }, data: { email: identityData.emailLower } });
                await tx.identity.create({
                    data: {
                        userId: guestId,
                        provider: 'email',
                        providerSub: identityData.providerSub,
                        emailLower: identityData.emailLower,
                        emailVerifiedAt: new Date(),
                    },
                });
            } else if (identityData.provider === 'phone') {
                await tx.identity.create({
                    data: {
                        userId: guestId,
                        provider: 'phone',
                        providerSub: identityData.providerSub,
                        phoneHash: identityData.phoneHashValue,
                        phoneE164Encrypted: identityData.phoneEncrypted,
                        phoneVerifiedAt: new Date(),
                    },
                });
            } else {
                await tx.identity.create({
                    data: {
                        userId: guestId,
                        provider: identityData.provider,
                        providerSub: identityData.providerSub,
                        emailLower: identityData.emailLower,
                        emailVerifiedAt: new Date(),
                    },
                });
            }
        });
        const user = await prisma.user.findUniqueOrThrow({ where: { id: guestId } });
        const { accessToken, refreshExpiresAt } = await issueSession(reply, user.id);
        return { upgraded: true, user: { id: user.id, pseudo: user.pseudo }, accessToken, refreshExpiresAt };
    });
}

/** Merge guest → cible : réassigne tout en transaction, supprime le guest. */
export async function mergeGuestIntoUser(guestId: string, targetId: string, identityData: UpgradeIdentity | null): Promise<void> {
    const prisma = getPrisma();
    await prisma.$transaction(async (tx) => {
        // Jeu (sessions, classement, progression, badges, défis, XP) : fusion sans conflit d'unicité.
        await mergeGameData(tx, guestId, targetId);
        await tx.device.updateMany({ where: { userId: guestId }, data: { userId: targetId } });
        // Moyens de connexion de la source conservés sur le compte gardé (0 perte d'accès).
        await tx.identity.updateMany({ where: { userId: guestId }, data: { userId: targetId } });
        await tx.authRefresh.updateMany({ where: { userId: guestId }, data: { userId: targetId } });
        await tx.family.updateMany({ where: { parentUserId: guestId }, data: { parentUserId: targetId } });
        // Revue E4 : les profils enfants suivent le parent conservé (sinon supprimés en cascade avec la source).
        await tx.user.updateMany({ where: { parentId: guestId }, data: { parentId: targetId } });
        if (identityData?.provider === 'email') {
            const clash = await tx.identity.findUnique({ where: { emailLower: identityData.emailLower } });
            if (!clash) {
                await tx.identity.create({
                    data: {
                        userId: targetId,
                        provider: 'email',
                        providerSub: identityData.providerSub,
                        emailLower: identityData.emailLower,
                        emailVerifiedAt: new Date(),
                    },
                });
                await tx.user.update({ where: { id: targetId }, data: { email: identityData.emailLower } });
            }
        } else if (identityData?.provider === 'phone') {
            const clash = await tx.identity.findUnique({ where: { phoneHash: identityData.phoneHashValue } });
            if (!clash) {
                await tx.identity.create({
                    data: {
                        userId: targetId,
                        provider: 'phone',
                        providerSub: identityData.providerSub,
                        phoneHash: identityData.phoneHashValue,
                        phoneE164Encrypted: identityData.phoneEncrypted,
                        phoneVerifiedAt: new Date(),
                    },
                });
            }
        } else if (identityData) {
            const clash = await tx.identity.findUnique({
                where: { provider_providerSub: { provider: identityData.provider, providerSub: identityData.providerSub } },
            });
            if (!clash) {
                await tx.identity.create({
                    data: {
                        userId: targetId,
                        provider: identityData.provider,
                        providerSub: identityData.providerSub,
                        emailLower: identityData.emailLower,
                        emailVerifiedAt: new Date(),
                    },
                });
            }
        }
        await tx.user.delete({ where: { id: guestId } });
    });
}
