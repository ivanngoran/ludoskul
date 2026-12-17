import type { FastifyInstance, FastifyRequest } from 'fastify';
import bcrypt from 'bcryptjs';
import { TERMS_VERSION, loginSchema, passwordForgotSchema, passwordResetSchema, registerSchema } from '@ludoskul/shared';
import { pseudoGuard } from '../modules/auth/pseudo-guard.js';
import { getPrisma } from '../modules/auth/db.js';
import { errorBody, normalizeEmail, sha256Hex, targetHash } from '../modules/auth/crypto.js';
import { sendEmailCode, sendFailure, verifyEmailCode } from '../modules/auth/otp.js';
import { issueSession } from '../modules/auth/session.js';
import { authSchemas } from './auth-schemas.js';
import { claimVerifiedEmail, findUserByEmail } from '../modules/auth/users.js';
import { HOUR_MS, sendRateLimited } from '../modules/limits.js';
import { limitOtpVerify } from './auth-email.js';

/**
 * BE-2.2 Email password register/login + reset (08-§2, 08b-§4, 10-§2).
 * - bcrypt 12, jamais loggé ; INVALID_CREDENTIALS générique (anti-énumération).
 * - Register (revue E1/M8) : AUCUN compte n'est créé avant la preuve de l'email. La route envoie un
 *   code (réponse 202 identique que l'adresse soit connue ou non) ; `POST email/verify` crée le compte.
 * - Login (revue E6, 10-§2) : 5 échecs → blocage 15 min par IP+identifiant ; 10 échecs/15 min par IP ;
 *   20 échecs/15 min par identifiant (attaque distribuée) ; délai croissant après chaque échec.
 * - Reset via OTP email BE-2.1 (TTL 15 min) ; invalide l'ancien password et les sessions.
 */

const BCRYPT_ROUNDS = 12;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_FAILS_PER_IP_ACCOUNT = 5;
const LOGIN_FAILS_PER_IP = 10;
const LOGIN_FAILS_PER_ACCOUNT = 20;
const MIN_ADULT_AGE = 15;
/** Empreinte bcrypt valide (coût 12) pour égaliser le temps de réponse quand le compte n'existe pas. */
const DUMMY_HASH = bcrypt.hashSync('ludoskul-timing-equalizer', BCRYPT_ROUNDS);

/** Mots de passe trop courants (refusés même s'ils respectent 8 caractères + 1 chiffre). */
const COMMON_PASSWORDS = new Set([
    'password1',
    'password12',
    'password123',
    'motdepasse1',
    'motdepasse123',
    'azerty123',
    'azertyuiop1',
    'qwerty123',
    'qwertyuiop1',
    'abcdefg1',
    'abcd1234',
    'abc12345',
    'abc123456',
    'iloveyou1',
    'bonjour1',
    'bonjour123',
    'soleil123',
    'ludoskul1',
    'ludoskul123',
    'admin123',
    'welcome1',
    'football1',
    '1234567a',
    'a1234567',
    'aaaaaaa1',
    '11111111a',
]);

export function weakPassword(password: string): boolean {
    if (password.length < 8 || password.length > 128 || !/[0-9]/.test(password)) return true;
    if (!/[^0-9]/.test(password)) return true; // que des chiffres
    if (new Set(password).size < 4) return true;
    return COMMON_PASSWORDS.has(password.toLowerCase());
}

const WEAK_PASSWORD_MESSAGE = 'Mot de passe trop simple : 8 caractères minimum, au moins 1 chiffre et 1 lettre, pas un mot de passe courant.';

function loginKeys(req: FastifyRequest, login: string): { ipAccount: string; ip: string; account: string } {
    const id = sha256Hex(`login:${login.toLowerCase()}`).slice(0, 32);
    return { ipAccount: `login:ia:${req.ip}:${id}`, ip: `login:ip:${req.ip}`, account: `login:a:${id}` };
}

function sleep(ms: number): Promise<void> {
    return new Promise((r) => setTimeout(r, ms));
}

export async function passwordRoutes(app: FastifyInstance): Promise<void> {
    app.post('/api/auth/register', { schema: authSchemas.register, preValidation: pseudoGuard }, async (req, reply) => {
        const parsed = registerSchema.safeParse(req.body);
        if (!parsed.success) {
            return reply.status(400).send(errorBody('VALIDATION_ERROR', 'Inscription invalide : email, pseudo, mot de passe et case « 15 ans ou plus » requis'));
        }
        const email = normalizeEmail(parsed.data.email);
        if (weakPassword(parsed.data.password)) {
            return reply.status(400).send(errorBody('WEAK_PASSWORD', WEAK_PASSWORD_MESSAGE));
        }
        if (parsed.data.termsVersion !== TERMS_VERSION) {
            return reply.status(400).send(errorBody('TERMS_OUTDATED', 'Les conditions d’utilisation ont changé : relis-les puis coche la case.'));
        }
        const birthYear = parsed.data.birthYear ?? null;
        if (birthYear !== null && new Date().getUTCFullYear() - birthYear < MIN_ADULT_AGE) {
            return reply.status(400).send(errorBody('AGE_RESTRICTED', 'Il faut avoir 15 ans ou plus. Demande à un parent de créer ton profil enfant.'));
        }
        const prisma = getPrisma();
        const pseudoTaken =
            (await prisma.user.findUnique({ where: { pseudo: parsed.data.pseudo }, select: { id: true } })) ??
            (await prisma.deletedPseudo.findUnique({ where: { pseudo: parsed.data.pseudo }, select: { id: true } }));
        if (pseudoTaken) {
            return reply.status(409).send(errorBody('PSEUDO_TAKEN', 'Ce pseudo est déjà pris'));
        }
        const passwordHash = await bcrypt.hash(parsed.data.password, BCRYPT_ROUNDS);
        // Même réponse que l'adresse soit connue ou non (anti-énumération M8) : le compte naîtra à la vérification.
        const result = await sendEmailCode(email, 'register', {
            registration: { pseudo: parsed.data.pseudo, passwordHash, birthYear, ageConfirmed: true, termsVersion: parsed.data.termsVersion },
        });
        if ('status' in result) return sendFailure(reply, result);
        const body: { sent: boolean; verify: 'email'; expiresIn: number; resendIn: number; debug?: unknown } = {
            sent: true,
            verify: 'email',
            expiresIn: result.expiresIn,
            resendIn: result.resendIn,
        };
        if (result.debug) body.debug = result.debug;
        return reply.status(202).send(body);
    });

    app.post('/api/auth/login', { schema: authSchemas.login }, async (req, reply) => {
        const parsed = loginSchema.safeParse(req.body);
        if (!parsed.success) {
            return reply.status(400).send(errorBody('VALIDATION_ERROR', 'Identifiants invalides'));
        }
        const login = parsed.data.emailOrPseudo.trim();
        const keys = loginKeys(req, login);
        // Chaque essai est compté AVANT la vérification (atomique : une rafale parallèle ne contourne pas
        // la limite), puis « rendu » s'il réussit. Compteurs indépendants de l'existence du compte (anti-énumération).
        const [ia, ip, acc] = await Promise.all([
            app.limiter.hit(keys.ipAccount, LOGIN_FAILS_PER_IP_ACCOUNT, LOGIN_WINDOW_MS),
            app.limiter.hit(keys.ip, LOGIN_FAILS_PER_IP, LOGIN_WINDOW_MS),
            app.limiter.hit(keys.account, LOGIN_FAILS_PER_ACCOUNT, LOGIN_WINDOW_MS),
        ]);
        if (!ia.allowed || !ip.allowed || !acc.allowed) {
            return sendRateLimited(reply, Math.max(ia.retryAfterSec, ip.retryAfterSec, acc.retryAfterSec), 'Trop d’essais. Réessaie dans 15 minutes ou connecte-toi avec un code.');
        }
        const prisma = getPrisma();
        const byEmail = login.includes('@') ? await findUserByEmail(normalizeEmail(login)) : null;
        const user = byEmail
            ? await prisma.user.findUnique({ where: { id: byEmail.id } })
            : await prisma.user.findUnique({ where: { pseudo: login } });
        const hash = user?.passwordHash ?? null;
        const valid = hash ? await bcrypt.compare(parsed.data.password, hash) : false;
        if (!user || !valid) {
            if (!hash) await bcrypt.compare(parsed.data.password, DUMMY_HASH);
            // Délai croissant (250 ms, 500 ms, 1 s, 2 s…) plafonné à 3 s.
            if (ia.count > 1) await sleep(Math.min(3000, 250 * 2 ** (ia.count - 2)));
            return reply.status(401).send(errorBody('INVALID_CREDENTIALS', 'Email/pseudo ou mot de passe incorrect'));
        }
        await Promise.all([app.limiter.reset(keys.ipAccount), app.limiter.undo(keys.ip), app.limiter.undo(keys.account)]);
        // Plus d'identité « pseudo@local » vérifiée créée à la volée : simple trace d'usage de l'identité email existante.
        await prisma.identity.updateMany({ where: { userId: user.id, provider: 'email' }, data: { lastUsedAt: new Date() } });
        const { accessToken, refreshExpiresAt } = await issueSession(reply, user.id);
        return {
            user: { id: user.id, pseudo: user.pseudo, level: user.level, xp: user.xp },
            accessToken,
            refreshExpiresAt,
        };
    });

    app.post('/api/auth/password/forgot', { schema: authSchemas.passwordForgot }, async (req, reply) => {
        const parsed = passwordForgotSchema.safeParse(req.body);
        if (!parsed.success) {
            return reply.status(400).send(errorBody('VALIDATION_ERROR', 'Email invalide'));
        }
        const email = normalizeEmail(parsed.data.email);
        const ipHit = await app.limiter.hit(`otpc:ip:${req.ip}`, 20, HOUR_MS);
        if (!ipHit.allowed) return sendRateLimited(reply, ipHit.retryAfterSec, 'Trop de codes demandés. Réessaie dans une heure.');
        const result = await sendEmailCode(email, 'reset_password');
        if ('status' in result) return sendFailure(reply, result);
        const body: { sent: boolean; expiresIn: number; resendIn: number; debug?: unknown } = {
            sent: true,
            expiresIn: result.expiresIn,
            resendIn: result.resendIn,
        };
        if (result.debug) body.debug = result.debug;
        return body;
    });

    app.post('/api/auth/password/reset', { schema: authSchemas.passwordReset }, async (req, reply) => {
        const parsed = passwordResetSchema.safeParse(req.body);
        if (!parsed.success) {
            return reply.status(400).send(errorBody('VALIDATION_ERROR', 'Réinitialisation invalide'));
        }
        if (weakPassword(parsed.data.newPassword)) {
            return reply.status(400).send(errorBody('WEAK_PASSWORD', WEAK_PASSWORD_MESSAGE));
        }
        const email = normalizeEmail(parsed.data.email);
        if (!(await limitOtpVerify(app, req, reply, targetHash('email', email)))) return reply;
        const checked = await verifyEmailCode(email, parsed.data.code);
        if ('status' in checked) return sendFailure(reply, checked);
        const prisma = getPrisma();
        const existing = await claimVerifiedEmail(email);
        if (!existing) {
            return reply.status(200).send({ reset: true });
        }
        const passwordHash = await bcrypt.hash(parsed.data.newPassword, BCRYPT_ROUNDS);
        await prisma.user.update({ where: { id: existing.id }, data: { passwordHash } });
        await prisma.authRefresh.updateMany({ where: { userId: existing.id, revokedAt: null }, data: { revokedAt: new Date() } });
        return { reset: true };
    });
}
