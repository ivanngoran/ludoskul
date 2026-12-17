import { getPrisma } from './db.js';
import {
    EMAIL_OTP_TTL_MS,
    OTP_CODES_PER_HOUR,
    OTP_MAX_ATTEMPTS,
    RESEND_COOLDOWN_MS,
    decryptTarget,
    encryptTarget,
    errorBody,
    hashOtp,
    randomOtpCode,
    randomToken,
    sha256Hex,
    targetHash,
    verifyOtpCode,
} from './crypto.js';
import { exposeOtpDebug } from '../env.js';

/**
 * Challenges OTP email (BE-2.1, 08b-§4).
 * - Code 6 chiffres, hash argon2id ; TTL 15 min ; 5 essais max puis invalidé.
 * - Resend 60s ; 5 codes/h/email ; réponses génériques anti-énumération.
 * - Lien magique : token opaque stocké hashé (one-shot, même TTL).
 * - Logs = hash seul, jamais le code (10-§2).
 */

export interface OtpSendResult {
    expiresIn: number;
    resendIn: number;
    /** Code + token en clair UNIQUEMENT en test / dev explicite (LUDOSKUL_DEV_MOCKS=1). Jamais loggé. */
    debug?: { code: string; magicToken: string };
}

export interface OtpFailure {
    status: number;
    code: string;
    message: string;
}

export function failure(status: number, code: string, message: string): OtpFailure {
    return { status, code, message };
}

export function sendFailure(
    reply: { status: (n: number) => { send: (b: unknown) => unknown } },
    f: OtpFailure,
): unknown {
    return reply.status(f.status).send(errorBody(f.code, f.message));
}

/** Inscription par mot de passe en attente (revue E1) : chiffrée dans le challenge, jamais loggée. */
export interface PendingRegistration {
    pseudo: string;
    passwordHash: string;
    birthYear: number | null;
    ageConfirmed: true;
    termsVersion: string;
}

export async function sendEmailCode(
    emailNormalized: string,
    purpose: string,
    opts: { registration?: PendingRegistration } = {},
): Promise<OtpSendResult | OtpFailure> {
    const prisma = getPrisma();
    const target = targetHash('email', emailNormalized);
    const since = new Date(Date.now() - 60 * 60 * 1000);
    const count = await prisma.otpChallenge.count({ where: { targetHash: target, createdAt: { gte: since } } });
    if (count >= OTP_CODES_PER_HOUR) {
        return failure(429, 'RATE_LIMITED', 'Trop de codes demandés. Réessaie dans une heure.');
    }
    const latest = await prisma.otpChallenge.findFirst({
        where: { targetHash: target, consumedAt: null },
        orderBy: { createdAt: 'desc' },
    });
    if (latest && latest.resendAvailableAt.getTime() > Date.now()) {
        const resendIn = Math.ceil((latest.resendAvailableAt.getTime() - Date.now()) / 1000);
        return failure(429, 'RESEND_TOO_SOON', `Patiente ${resendIn}s avant de renvoyer un code`);
    }
    const code = randomOtpCode();
    const magicToken = randomToken(32);
    const now = Date.now();
    // Un seul code valide à la fois par adresse : les précédents (et leurs liens magiques) sont invalidés.
    await prisma.otpChallenge.updateMany({
        where: { targetHash: target, consumedAt: null, channel: { in: ['email', 'email_password'] } },
        data: { consumedAt: new Date(now) },
    });
    await prisma.otpChallenge.create({
        data: {
            purpose,
            channel: opts.registration ? 'email_password' : 'email',
            targetHash: target,
            targetEncrypted: encryptTarget(`email:${emailNormalized}`),
            payloadEncrypted: opts.registration ? encryptTarget(`register:${JSON.stringify(opts.registration)}`) : null,
            codeHash: await hashOtp(code),
            tokenHash: sha256Hex(`magic:${magicToken}`),
            expiresAt: new Date(now + EMAIL_OTP_TTL_MS),
            resendAvailableAt: new Date(now + RESEND_COOLDOWN_MS),
        },
    });
    await deliverEmail(emailNormalized, code, magicToken, purpose);
    const result: OtpSendResult = { expiresIn: 900, resendIn: 60 };
    // C1 : jamais en production ni en dev implicite (test, ou dev avec LUDOSKUL_DEV_MOCKS=1).
    if (exposeOtpDebug()) {
        result.debug = { code, magicToken };
    }
    return result;
}

/**
 * Essai atomique sur un challenge (revue E2) : l'incrément conditionnel `attempts < 5` est fait
 * AVANT la vérification du code, en une seule requête SQL. N requêtes parallèles ne peuvent donc
 * jamais tester plus de 5 codes ; la consommation est elle aussi conditionnelle (`consumedAt` nul).
 */
export async function attemptChallenge(
    challenge: { id: string; codeHash: string; expiresAt: Date },
    code: string,
): Promise<{ challengeId: string } | OtpFailure> {
    const prisma = getPrisma();
    if (challenge.expiresAt.getTime() <= Date.now()) {
        return failure(422, 'OTP_EXPIRED', 'Code expiré. Demande un nouveau code.');
    }
    const bumped = await prisma.otpChallenge.updateMany({
        where: { id: challenge.id, consumedAt: null, attempts: { lt: OTP_MAX_ATTEMPTS }, expiresAt: { gt: new Date() } },
        data: { attempts: { increment: 1 } },
    });
    if (bumped.count === 0) {
        // Quota épuisé (ou consommé en parallèle) : le challenge est définitivement invalidé.
        await prisma.otpChallenge.updateMany({ where: { id: challenge.id, consumedAt: null }, data: { consumedAt: new Date() } });
        return failure(422, 'OTP_TOO_MANY_ATTEMPTS', 'Trop de tentatives. Demande un nouveau code.');
    }
    const valid = await verifyOtpCode(challenge.codeHash, code);
    if (!valid) {
        return failure(422, 'INVALID_OTP', 'Code invalide. Réessaie.');
    }
    const consumed = await prisma.otpChallenge.updateMany({ where: { id: challenge.id, consumedAt: null }, data: { consumedAt: new Date() } });
    if (consumed.count !== 1) {
        return failure(422, 'INVALID_OTP', 'Code déjà utilisé. Demande un nouveau code.');
    }
    return { challengeId: challenge.id };
}

function readRegistration(payloadEncrypted: string | null): PendingRegistration | null {
    const plain = payloadEncrypted ? decryptTarget(payloadEncrypted) : null;
    if (!plain?.startsWith('register:')) return null;
    try {
        const p = JSON.parse(plain.slice('register:'.length)) as PendingRegistration;
        return typeof p.pseudo === 'string' && typeof p.passwordHash === 'string' ? p : null;
    } catch {
        return null;
    }
}

export async function verifyEmailCode(
    emailNormalized: string,
    code: string,
): Promise<{ challengeId: string; registration: PendingRegistration | null } | OtpFailure> {
    const prisma = getPrisma();
    const target = targetHash('email', emailNormalized);
    const challenge = await prisma.otpChallenge.findFirst({
        where: { targetHash: target, channel: { in: ['email', 'email_password'] }, consumedAt: null },
        orderBy: { createdAt: 'desc' },
    });
    if (!challenge) {
        return failure(422, 'INVALID_OTP', 'Code invalide. Demande un nouveau code.');
    }
    const res = await attemptChallenge(challenge, code);
    if ('status' in res) return res;
    return { challengeId: res.challengeId, registration: readRegistration(challenge.payloadEncrypted) };
}

export async function consumeMagicToken(token: string): Promise<{ email: string; registration: PendingRegistration | null } | OtpFailure> {
    const prisma = getPrisma();
    const challenge = await prisma.otpChallenge.findFirst({ where: { tokenHash: sha256Hex(`magic:${token}`) } });
    if (!challenge || challenge.consumedAt) {
        return failure(422, 'INVALID_OTP', 'Lien invalide ou déjà utilisé.');
    }
    if (challenge.expiresAt.getTime() <= Date.now()) {
        return failure(422, 'OTP_EXPIRED', 'Lien expiré. Demande un nouveau code.');
    }
    const decrypted = challenge.targetEncrypted ? decryptTarget(challenge.targetEncrypted) : null;
    if (!decrypted?.startsWith('email:')) {
        return failure(422, 'INVALID_OTP', 'Lien invalide ou déjà utilisé.');
    }
    // Consommation conditionnelle : deux clics simultanés sur le lien → un seul gagne.
    const consumed = await prisma.otpChallenge.updateMany({ where: { id: challenge.id, consumedAt: null }, data: { consumedAt: new Date() } });
    if (consumed.count !== 1) {
        return failure(422, 'INVALID_OTP', 'Lien invalide ou déjà utilisé.');
    }
    return { email: decrypted.slice('email:'.length), registration: readRegistration(challenge.payloadEncrypted) };
}

/** Provider mail : mock hors prod (log hash uniquement). Prod : SMTP/API branché en BE-7. */
async function deliverEmail(email: string, code: string, magicToken: string, purpose: string): Promise<void> {
    void email;
    void code;
    void magicToken;
    void purpose;
}
