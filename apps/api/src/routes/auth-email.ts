import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { emailCodeSchema, emailVerifySchema, magicBodySchema } from '@ludoskul/shared';
import { pseudoGuard } from '../modules/auth/pseudo-guard.js';
import { getPrisma } from '../modules/auth/db.js';
import { OTP_VERIFY_PER_IP_PER_HOUR, OTP_VERIFY_PER_TARGET_PER_HOUR, errorBody, normalizeEmail, targetHash } from '../modules/auth/crypto.js';
import { consumeMagicToken, sendEmailCode, sendFailure, verifyEmailCode, type PendingRegistration } from '../modules/auth/otp.js';
import { authSchemas } from './auth-schemas.js';
import { issueSession } from '../modules/auth/session.js';
import { claimVerifiedEmail, createUserWithEmailIdentity, randomPseudoBase } from '../modules/auth/users.js';
import { HOUR_MS, enforceLimits } from '../modules/limits.js';

/**
 * BE-2.1 Email OTP code + verify + lien magique (08b-§4).
 * - POST email/code : toujours 200 générique (anti-énumération) ; 20 codes/h/IP.
 * - POST email/verify : 5 essais max (atomiques), 20/h/IP + 10/h/adresse ; fusion si email vérifié.
 *   Finalise aussi une inscription par mot de passe en attente (revue E1/M8).
 * - POST email/magic : one-shot, même TTL (lien reçu → page front → POST, jamais un GET qui pose un cookie).
 */

interface SignInOptions {
    pseudo?: string;
    attestation?: { ageConfirmed?: boolean; termsVersion?: string };
    registration?: PendingRegistration | null;
}

async function signInWithEmail(reply: FastifyReply, email: string, opts: SignInOptions = {}) {
    // Preuve fraîche de possession de l'email : un compte non vérifié est repris (mot de passe supprimé).
    const existing = await claimVerifiedEmail(email);
    const reg = opts.registration ?? null;
    const userId = existing
        ? existing.id
        : (
              await createUserWithEmailIdentity(email, reg?.pseudo ?? opts.pseudo ?? randomPseudoBase(), {
                  passwordHash: reg?.passwordHash ?? null,
                  birthYear: reg?.birthYear ?? null,
                  attestation: reg ? { ageConfirmed: reg.ageConfirmed, termsVersion: reg.termsVersion } : opts.attestation,
              })
          ).id;
    const prisma = getPrisma();
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const { accessToken, refreshExpiresAt } = await issueSession(reply, user.id);
    return {
        created: !existing,
        payload: {
            user: { id: user.id, pseudo: user.pseudo, level: user.level, xp: user.xp },
            accessToken,
            refreshExpiresAt,
            // Inscription d'une adresse déjà connue : connexion au compte existant, mot de passe inchangé.
            ...(existing && reg ? { alreadyRegistered: true } : {}),
        },
    };
}

/** 20 vérifications/h/IP et 10/h par cible (revue E2, 08b-§4). */
export async function limitOtpVerify(app: FastifyInstance, req: FastifyRequest, reply: FastifyReply, target: string): Promise<boolean> {
    return enforceLimits(
        app.limiter,
        reply,
        [
            { key: `otpv:ip:${req.ip}`, max: OTP_VERIFY_PER_IP_PER_HOUR, windowMs: HOUR_MS },
            { key: `otpv:t:${target}`, max: OTP_VERIFY_PER_TARGET_PER_HOUR, windowMs: HOUR_MS },
        ],
        'Trop d’essais de code. Réessaie dans une heure.',
    );
}

export async function emailOtpRoutes(app: FastifyInstance): Promise<void> {
    app.post('/api/auth/email/code', { schema: authSchemas.emailCode }, async (req, reply) => {
        const parsed = emailCodeSchema.safeParse(req.body);
        if (!parsed.success) {
            return reply.status(400).send(errorBody('VALIDATION_ERROR', 'Email invalide'));
        }
        if (!(await enforceLimits(app.limiter, reply, [{ key: `otpc:ip:${req.ip}`, max: OTP_VERIFY_PER_IP_PER_HOUR, windowMs: HOUR_MS }], 'Trop de codes demandés. Réessaie dans une heure.'))) {
            return reply;
        }
        const email = normalizeEmail(parsed.data.email);
        const result = await sendEmailCode(email, parsed.data.purpose);
        if ('status' in result) return sendFailure(reply, result);
        const body: { sent: boolean; expiresIn: number; resendIn: number; debug?: unknown } = {
            sent: true,
            expiresIn: result.expiresIn,
            resendIn: result.resendIn,
        };
        if (result.debug) body.debug = result.debug;
        return body;
    });

    app.post('/api/auth/email/verify', { schema: authSchemas.emailVerify, preValidation: pseudoGuard }, async (req, reply) => {
        const parsed = emailVerifySchema.safeParse(req.body);
        if (!parsed.success) {
            return reply.status(400).send(errorBody('VALIDATION_ERROR', 'Code ou email invalide'));
        }
        const email = normalizeEmail(parsed.data.email);
        if (!(await limitOtpVerify(app, req, reply, targetHash('email', email)))) return reply;
        const checked = await verifyEmailCode(email, parsed.data.code);
        if ('status' in checked) return sendFailure(reply, checked);
        const { created, payload } = await signInWithEmail(reply, email, {
            pseudo: parsed.data.pseudo,
            attestation: { ageConfirmed: parsed.data.ageConfirmed, termsVersion: parsed.data.termsVersion },
            registration: checked.registration,
        });
        return reply.status(created ? 201 : 200).send(payload);
    });

    app.post('/api/auth/email/magic', { schema: authSchemas.emailMagic }, async (req, reply) => {
        const parsed = magicBodySchema.safeParse(req.body);
        if (!parsed.success) {
            return reply.status(400).send(errorBody('VALIDATION_ERROR', 'Lien invalide'));
        }
        if (!(await enforceLimits(app.limiter, reply, [{ key: `magic:ip:${req.ip}`, max: OTP_VERIFY_PER_IP_PER_HOUR, windowMs: HOUR_MS }]))) {
            return reply;
        }
        const consumed = await consumeMagicToken(parsed.data.token);
        if ('status' in consumed) return sendFailure(reply, consumed);
        const { created, payload } = await signInWithEmail(reply, consumed.email, { registration: consumed.registration });
        return reply.status(created ? 201 : 200).send(payload);
    });
}
