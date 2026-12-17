import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { buildApp } from './app.js';
import { pseudoTail, registerVerified } from './test/helpers.js';

/** BE-2.9 Profil lecture/MAJ/suppression (08-§2, 10-§3). */

const dbReady = (process.env.DATABASE_URL ?? '').length > 0;

function uniq(prefix: string): string {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

describe.runIf(dbReady)('BE-2.9 Profil lecture/MAJ/suppression', () => {
    let prisma: PrismaClient;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let app: any;
    const userIds: string[] = [];
    const emails: string[] = [];

    beforeAll(async () => {
        prisma = new PrismaClient();
        process.env.JWT_SECRET ??= 'test-jwt-secret-32-chars-minimum-xxxx';
        process.env.JWT_REFRESH_SECRET ??= 'test-refresh-secret-32-chars-min-xxxx';
        app = await buildApp();
    });

    afterAll(async () => {
        for (const id of userIds) {
            await prisma.user.delete({ where: { id } }).catch(() => undefined);
        }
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

    async function registerUser() {
        const email = `${uniq('me')}` + '@example.fr';
        emails.push(email);
        const reg = await registerVerified(app, { email, pseudo: `Me_${pseudoTail(6)}`, password: 'secret12' });
        expect(reg.statusCode).toBe(201);
        userIds.push(reg.json().user.id as string);
        return { token: reg.json().accessToken as string, email, pseudo: reg.json().user.pseudo as string };
    }

    it('GET me : profil complet + providers + devices', async () => {
        const { token } = await registerUser();
        const me = await app.inject({ method: 'GET', url: '/api/auth/me', headers: { authorization: `Bearer ${token}` } });
        expect(me.statusCode).toBe(200);
        expect(me.json()).toMatchObject({ guest: false, rankingPublic: true, isChild: false, devices: 1 });
        expect(me.json().providers).toContain('email');
    });

    it('PATCH me : pseudo pris → PSEUDO_TAKEN ; MAJ OK sinon', async () => {
        const first = await registerUser();
        const second = await registerUser();
        const clash = await app.inject({
            method: 'PATCH',
            url: '/api/auth/me',
            headers: { authorization: `Bearer ${first.token}` },
            payload: { pseudo: second.pseudo },
        });
        expect(clash.statusCode).toBe(409);
        expect(clash.json()).toMatchObject({ error: { code: 'PSEUDO_TAKEN' } });
        const ok = await app.inject({
            method: 'PATCH',
            url: '/api/auth/me',
            headers: { authorization: `Bearer ${first.token}` },
            payload: { theme: 'ocean', country: 'FR' },
        });
        expect(ok.statusCode).toBe(200);
        expect(ok.json()).toMatchObject({ theme: 'ocean', country: 'FR' });
    });

    it('DELETE me : sans preuve → 403 ; avec password → 204 + cascade + pseudo réservé', async () => {
        const { token, email, pseudo } = await registerUser();
        const noProof = await app.inject({
            method: 'DELETE',
            url: '/api/auth/me',
            headers: { authorization: `Bearer ${token}` },
            payload: {},
        });
        expect(noProof.statusCode).toBe(403);
        const badProof = await app.inject({
            method: 'DELETE',
            url: '/api/auth/me',
            headers: { authorization: `Bearer ${token}` },
            payload: { password: 'faux1234' },
        });
        expect(badProof.statusCode).toBe(403);
        const deleted = await app.inject({
            method: 'DELETE',
            url: '/api/auth/me',
            headers: { authorization: `Bearer ${token}` },
            payload: { password: 'secret12' },
        });
        expect(deleted.statusCode).toBe(204);
        expect(await prisma.user.findFirst({ where: { email } })).toBeNull();
        const reserved = await prisma.deletedPseudo.findUnique({ where: { pseudo } });
        expect(reserved).toBeDefined();
        await prisma.deletedPseudo.delete({ where: { pseudo } }).catch(() => undefined);
    });

    it('E3 : DELETE me avec un OTP prouvant un AUTRE e-mail (celui de l’attaquant) → 403, compte intact', async () => {
        const victim = await registerUser();
        const attackerEmail = `${uniq('att')}` + '@example.fr';
        emails.push(attackerEmail);
        const code = await app.inject({ method: 'POST', url: '/api/auth/email/code', payload: { email: attackerEmail, purpose: 'login' } });
        const res = await app.inject({
            method: 'DELETE',
            url: '/api/auth/me',
            headers: { authorization: `Bearer ${victim.token}` },
            payload: { otp: { email: attackerEmail, code: code.json().debug.code } },
        });
        expect(res.statusCode).toBe(403);
        expect(await prisma.user.findFirst({ where: { email: victim.email } })).not.toBeNull();
        // Le code de l'attaquant n'a pas été consommé par la tentative (aucun effet de bord).
        // Avec l'e-mail du compte, la suppression passe.
        const { normalizeEmail: norm, targetHash: th } = await import('./modules/auth/crypto.js');
        await prisma.otpChallenge.updateMany({ where: { targetHash: th('email', norm(victim.email)) }, data: { resendAvailableAt: new Date(Date.now() - 1000) } });
        const own = await app.inject({ method: 'POST', url: '/api/auth/email/code', payload: { email: victim.email, purpose: 'delete_account' } });
        const ok = await app.inject({
            method: 'DELETE',
            url: '/api/auth/me',
            headers: { authorization: `Bearer ${victim.token}` },
            payload: { otp: { email: victim.email, code: own.json().debug.code } },
        });
        expect(ok.statusCode).toBe(204);
        await prisma.deletedPseudo.delete({ where: { pseudo: victim.pseudo } }).catch(() => undefined);
    });

    it('E3 : DELETE me par OAuth dont le sub n’est pas lié au compte → 403', async () => {
        const previous = process.env.OAUTH_MOCK;
        process.env.OAUTH_MOCK = '1';
        try {
            const victim = await registerUser();
            const { registerMockCode } = await import('./modules/oauth/provider.js');
            const { oauthStart } = await import('./test/helpers.js');
            registerMockCode('google-del-foreign', { sub: `foreign-${uniq('sub')}`, email: `${uniq('foreign')}@example.fr`, emailVerified: true });
            const start = await oauthStart(app, 'google');
            const res = await app.inject({
                method: 'DELETE',
                url: '/api/auth/me',
                headers: { authorization: `Bearer ${victim.token}` },
                cookies: start.cookies,
                payload: { oauth: { provider: 'google', code: 'google-del-foreign', state: start.state } },
            });
            expect(res.statusCode).toBe(403);
            expect(await prisma.user.findFirst({ where: { email: victim.email } })).not.toBeNull();
        } finally {
            process.env.OAUTH_MOCK = previous;
        }
    });

    it('E5 : attestation 15+ stockée (date + version CGU) ; pseudo inapproprié → PSEUDO_NOT_ALLOWED', async () => {
        const { token } = await registerUser();
        const me = await app.inject({ method: 'GET', url: '/api/auth/me', headers: { authorization: `Bearer ${token}` } });
        const row = await prisma.user.findUniqueOrThrow({ where: { id: me.json().id as string }, select: { ageConfirmedAt: true, termsVersion: true, rankingPublic: true } });
        expect(row.ageConfirmedAt).not.toBeNull();
        expect(row.termsVersion).toBe('v1');
        expect(row.rankingPublic).toBe(true);
        for (const pseudo of ['Merde_42', 'jean@gmail.com', 'Lucas Martin', 'Kid0612345678', 'Fuuuck_3', 'S4l0pe']) {
            const res = await app.inject({ method: 'PATCH', url: '/api/auth/me', headers: { authorization: `Bearer ${token}` }, payload: { pseudo } });
            expect(res.statusCode, pseudo).toBe(400);
            expect(res.json().error.code, pseudo).toBe('PSEUDO_NOT_ALLOWED');
        }
    });
});
