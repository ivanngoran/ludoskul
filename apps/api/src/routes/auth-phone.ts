import type { FastifyInstance } from 'fastify';
import { parsePhoneNumberWithError } from 'libphonenumber-js';
import { phoneCodeSchema, phoneVerifySchema } from '@ludoskul/shared';
import { pseudoGuard } from '../modules/auth/pseudo-guard.js';
import { getPrisma } from '../modules/auth/db.js';
import { encryptTarget, errorBody } from '../modules/auth/crypto.js';
import { sendFailure } from '../modules/auth/otp.js';
import { issueSession } from '../modules/auth/session.js';
import { authSchemas } from './auth-schemas.js';
import { attestationData, ensureUniquePseudo, randomPseudoBase } from '../modules/auth/users.js';
import { HOUR_MS, enforceLimits } from '../modules/limits.js';
import { limitOtpVerify } from './auth-email.js';
import { normalizePhone, phoneHash, sendPhoneCode, verifyPhoneCode } from '../modules/phone/otp-phone.js';

/**
 * BE-2.4 Téléphone/WhatsApp OTP + fallback SMS (08b-§4).
 * - POST phone/code : normalise E.164, WhatsApp d'abord puis SMS même code.
 * - POST phone/verify : lie/crée User + Identity phone + tokens.
 * - Abus SMS (revue E6) : 5 envois/h/IP et plafond horaire par indicatif pays (`PHONE_CODE_PER_PREFIX_PER_HOUR`).
 */

function envInt(name: string, fallback: number): number {
    const v = Number(process.env[name]);
    return Number.isFinite(v) && v > 0 ? v : fallback;
}

function callingCode(e164: string): string {
    try {
        return parsePhoneNumberWithError(e164).countryCallingCode;
    } catch {
        return 'xx';
    }
}

export async function phoneRoutes(app: FastifyInstance): Promise<void> {
    app.post('/api/auth/phone/code', { schema: authSchemas.phoneCode }, async (req, reply) => {
        const parsed = phoneCodeSchema.safeParse(req.body);
        if (!parsed.success) {
            return reply.status(400).send(errorBody('PHONE_INVALID', 'Numéro invalide. Vérifie le format international.'));
        }
        const e164 = normalizePhone(parsed.data.phone);
        if (!e164) {
            return reply.status(400).send(errorBody('PHONE_INVALID', 'Numéro invalide. Vérifie le format international.'));
        }
        const allowed = await enforceLimits(
            app.limiter,
            reply,
            [
                { key: `phonec:ip:${req.ip}`, max: envInt('PHONE_CODE_PER_IP_PER_HOUR', 5), windowMs: HOUR_MS },
                { key: `phonec:cc:${callingCode(e164)}`, max: envInt('PHONE_CODE_PER_PREFIX_PER_HOUR', 200), windowMs: HOUR_MS },
            ],
            'Trop de codes demandés. Réessaie dans une heure.',
        );
        if (!allowed) return reply;
        const result = await sendPhoneCode(e164, parsed.data.channel);
        if ('status' in result) return sendFailure(reply, result);
        const body: { sent: boolean; channel: string; expiresIn: number; resendIn: number; debug?: unknown } = {
            sent: result.sent,
            channel: result.channel,
            expiresIn: result.expiresIn,
            resendIn: result.resendIn,
        };
        if (result.debug) body.debug = result.debug;
        return body;
    });

    app.post('/api/auth/phone/verify', { schema: authSchemas.phoneVerify, preValidation: pseudoGuard }, async (req, reply) => {
        const parsed = phoneVerifySchema.safeParse(req.body);
        if (!parsed.success) {
            return reply.status(400).send(errorBody('PHONE_INVALID', 'Numéro ou code invalide.'));
        }
        const e164 = normalizePhone(parsed.data.phone);
        if (!e164) {
            return reply.status(400).send(errorBody('PHONE_INVALID', 'Numéro invalide. Vérifie le format international.'));
        }
        const hash = phoneHash(e164);
        if (!(await limitOtpVerify(app, req, reply, hash))) return reply;
        const checked = await verifyPhoneCode(e164, parsed.data.code);
        if ('status' in checked) return sendFailure(reply, checked);
        const prisma = getPrisma();
        const existing = await prisma.identity.findUnique({ where: { phoneHash: hash }, select: { userId: true } });
        let userId: string;
        let created = false;
        if (existing) {
            userId = existing.userId;
            await prisma.identity.updateMany({ where: { userId, phoneHash: hash }, data: { lastUsedAt: new Date() } });
        } else {
            // Jamais de chiffres du numéro dans le pseudo public (identité réelle).
            const pseudo = await ensureUniquePseudo(parsed.data.pseudo ?? randomPseudoBase());
            const user = await prisma.user.create({
                data: { pseudo, ...attestationData({ ageConfirmed: parsed.data.ageConfirmed, termsVersion: parsed.data.termsVersion }) },
                select: { id: true },
            });
            userId = user.id;
            created = true;
            await prisma.identity.create({
                data: {
                    userId,
                    provider: 'phone',
                    providerSub: `phone:${hash.slice(0, 24)}`,
                    phoneHash: hash,
                    phoneE164Encrypted: encryptTarget(e164),
                    phoneVerifiedAt: new Date(),
                },
            });
        }
        const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
        const { accessToken, refreshExpiresAt } = await issueSession(reply, user.id);
        return reply.status(created ? 201 : 200).send({
            user: { id: user.id, pseudo: user.pseudo, level: user.level, xp: user.xp },
            accessToken,
            refreshExpiresAt,
        });
    });
}
