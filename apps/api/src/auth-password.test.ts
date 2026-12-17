import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { buildApp } from './app.js';
import { pseudoTail, registerVerified } from './test/helpers.js';

/** BE-2.2 register/login/reset (08-§2, 10-§2) — DB live isolée, cleanup ciblé. */

const dbReady = (process.env.DATABASE_URL ?? '').length > 0;

function uniq(prefix: string): string {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

describe.runIf(dbReady)('BE-2.2 Email password register/login + reset', () => {
    let prisma: PrismaClient;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let app: any;
    const emails: string[] = [];

    beforeAll(async () => {
        prisma = new PrismaClient();
        process.env.JWT_SECRET ??= 'test-jwt-secret-32-chars-minimum-xxxx';
        process.env.JWT_REFRESH_SECRET ??= 'test-refresh-secret-32-chars-min-xxxx';
        app = await buildApp();
    });

    afterAll(async () => {
        for (const email of emails) {
            const identity = await prisma?.identity
                .findUnique({ where: { emailLower: email }, select: { userId: true } })
                .catch(() => null);
            if (identity) {
                await prisma.user.delete({ where: { id: identity.userId } }).catch(() => undefined);
            }
        }
        await app?.close();
        await prisma?.$disconnect();
    });

    it('register 201 puis login email + pseudo OK', async () => {
        const email = `${uniq('pwd')}` + '@example.fr';
        emails.push(email);
        const pseudo = `Pwd_${pseudoTail(6)}`;
        const register = await registerVerified(app, { email, pseudo, password: 'secret12' });
        expect(register.statusCode).toBe(201);
        expect(register.json().accessToken).toBeDefined();
        const loginEmail = await app.inject({
            method: 'POST',
            url: '/api/auth/login',
            payload: { emailOrPseudo: email, password: 'secret12' },
        });
        expect(loginEmail.statusCode).toBe(200);
        const loginPseudo = await app.inject({
            method: 'POST',
            url: '/api/auth/login',
            payload: { emailOrPseudo: pseudo, password: 'secret12' },
        });
        expect(loginPseudo.statusCode).toBe(200);
    });

    it('register doublon : réponse 202 identique (pas d’énumération, revue M8) ; pseudo pris → PSEUDO_TAKEN ; faible → WEAK_PASSWORD', async () => {
        const email = `${uniq('dup')}` + '@example.fr';
        emails.push(email);
        const pseudo = `Dup_${pseudoTail(6)}`;
        const first = await registerVerified(app, { email, pseudo, password: 'secret12' });
        expect(first.statusCode).toBe(201);
        const body = { pseudo: `Other_${pseudoTail(6)}`, password: 'autre567', ageConfirmed: true, termsVersion: 'v1' };
        const dupEmail = await app.inject({ method: 'POST', url: '/api/auth/register', payload: { ...body, email } });
        const fresh = await app.inject({ method: 'POST', url: '/api/auth/register', payload: { ...body, email: `${uniq('fresh')}@example.fr` } });
        expect(dupEmail.statusCode).toBe(202);
        expect(fresh.statusCode).toBe(202);
        const strip = (b: Record<string, unknown>): string[] => Object.keys(b).filter((k) => k !== 'debug').sort();
        expect(strip(dupEmail.json())).toEqual(strip(fresh.json()));
        // Vérifier le code d'un e-mail déjà inscrit connecte le compte existant sans toucher au mot de passe.
        const verify = await app.inject({ method: 'POST', url: '/api/auth/email/verify', payload: { email, code: dupEmail.json().debug.code } });
        expect(verify.statusCode).toBe(200);
        expect(verify.json().alreadyRegistered).toBe(true);
        const oldPwd = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { emailOrPseudo: email, password: 'secret12' } });
        expect(oldPwd.statusCode).toBe(200);
        const dupPseudo = await registerVerified(app, { email: `${uniq('other')}` + '@example.fr', pseudo, password: 'secret12' });
        expect(dupPseudo.statusCode).toBe(409);
        expect(dupPseudo.json()).toMatchObject({ error: { code: 'PSEUDO_TAKEN' } });
        const weak = await registerVerified(app, { email: `${uniq('weak')}` + '@example.fr', pseudo: `Weak_${pseudoTail(6)}`, password: 'court' });
        expect(weak.statusCode).toBe(400);
        expect(weak.json()).toMatchObject({ error: { code: 'WEAK_PASSWORD' } });
        const common = await registerVerified(app, { email: `${uniq('weak')}` + '@example.fr', pseudo: `Weak_${pseudoTail(6)}`, password: 'azerty123' });
        expect(common.statusCode).toBe(400);
    });

    it('E1 : un register sans code ne crée aucun compte ni identité (pré-inscription impossible)', async () => {
        const email = `${uniq('victim')}` + '@example.fr';
        emails.push(email);
        const res = await app.inject({
            method: 'POST',
            url: '/api/auth/register',
            payload: { email, pseudo: `Att_${pseudoTail(6)}`, password: 'attaque99', ageConfirmed: true, termsVersion: 'v1' },
        });
        expect(res.statusCode).toBe(202);
        expect(await prisma.identity.findUnique({ where: { emailLower: email } })).toBeNull();
        // 60 s plus tard (délai de renvoi simulé), la victime s'inscrit normalement : son code invalide celui de l'attaquant
        const { normalizeEmail: norm, targetHash: th } = await import('./modules/auth/crypto.js');
        await prisma.otpChallenge.updateMany({ where: { targetHash: th('email', norm(email)) }, data: { resendAvailableAt: new Date(Date.now() - 1000) } });
        // La victime s'inscrit ensuite normalement : le mot de passe de l'attaquant ne sert à rien.
        const victim = await registerVerified(app, { email, pseudo: `Vic_${pseudoTail(6)}`, password: 'victime77' });
        expect(victim.statusCode).toBe(201);
        const att = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { emailOrPseudo: email, password: 'attaque99' } });
        expect(att.statusCode).toBe(401);
    });

    it('E1 : identité e-mail héritée non vérifiée → la preuve OTP de la victime efface le mot de passe posé', async () => {
        const email = `${uniq('legacy')}` + '@example.fr';
        emails.push(email);
        const bcrypt = (await import('bcryptjs')).default;
        const user = await prisma.user.create({
            data: { pseudo: `Leg_${pseudoTail(6)}`, email, passwordHash: await bcrypt.hash('attaque99', 4) },
        });
        await prisma.identity.create({
            data: { userId: user.id, provider: 'email', providerSub: `email:${email}`, emailLower: email, emailVerifiedAt: null },
        });
        const code = await app.inject({ method: 'POST', url: '/api/auth/email/code', payload: { email, purpose: 'login' } });
        const verify = await app.inject({ method: 'POST', url: '/api/auth/email/verify', payload: { email, code: code.json().debug.code } });
        expect([200, 201]).toContain(verify.statusCode);
        const identity = await prisma.identity.findUnique({ where: { emailLower: email } });
        expect(identity?.emailVerifiedAt).not.toBeNull();
        const after = await prisma.user.findUnique({ where: { id: user.id }, select: { passwordHash: true } });
        expect(after?.passwordHash).toBeNull();
        const att = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { emailOrPseudo: email, password: 'attaque99' } });
        expect(att.statusCode).toBe(401);
    });

    it('login faux password → INVALID_CREDENTIALS générique (timing-safe)', async () => {
        const email = `${uniq('bad')}` + '@example.fr';
        emails.push(email);
        const pseudo = `Bad_${pseudoTail(6)}`;
        await registerVerified(app, { email, pseudo, password: 'secret12' });
        const bad = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { emailOrPseudo: email, password: 'nope1234' } });
        expect(bad.statusCode).toBe(401);
        expect(bad.json()).toMatchObject({ error: { code: 'INVALID_CREDENTIALS' } });
        const unknown = await app.inject({
            method: 'POST',
            url: '/api/auth/login',
            payload: { emailOrPseudo: `${uniq('ghost')}` + '@example.fr', password: 'nope1234' },
        });
        expect(unknown.statusCode).toBe(401);
        expect(unknown.json()).toMatchObject({ error: { code: 'INVALID_CREDENTIALS' } });
    });

    it('forgot/reset via OTP : ancien password invalidé', async () => {
        const email = `${uniq('reset')}` + '@example.fr';
        emails.push(email);
        const pseudo = `Rst_${pseudoTail(6)}`;
        await registerVerified(app, { email, pseudo, password: 'secret12' });
        const forgot = await app.inject({ method: 'POST', url: '/api/auth/password/forgot', payload: { email } });
        expect(forgot.statusCode).toBe(200);
        const code = forgot.json().debug.code as string;
        const reset = await app.inject({
            method: 'POST',
            url: '/api/auth/password/reset',
            payload: { email, code, newPassword: 'nouveau34' },
        });
        expect(reset.statusCode).toBe(200);
        const oldLogin = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { emailOrPseudo: email, password: 'secret12' } });
        expect(oldLogin.statusCode).toBe(401);
        const newLogin = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { emailOrPseudo: email, password: 'nouveau34' } });
        expect(newLogin.statusCode).toBe(200);
    });
});
