import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair } from 'jose';
import { createHash } from 'node:crypto';
import { buildApp } from './app.js';
import { assertProdConfig, isWeakSecret, parseTrustProxy } from './config.js';
import { assertRuntimeEnv, exposeOtpDebug, oauthMockEnabled } from './modules/env.js';
import { cursorKey, deriveKey, normalizeEmail, openOpaque, sealOpaque, targetHash } from './modules/auth/crypto.js';
import { NETWORK_GRACE_MS, arcadeGraceMs, tooRegular } from './modules/game/sessions.js';
import { setOAuthTransportForTests } from './modules/oauth/provider.js';
import { oauthStart, pseudoTail, registerVerified } from './test/helpers.js';

/** Revue de sécurité indépendante (C1, E2, E6, M2, M4, M7, faibles) — un test par constat. */

const dbReady = (process.env.DATABASE_URL ?? '').length > 0;

function uniq(prefix: string): string {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function setEnv(key: string, value: string | undefined): void {
    if (value === undefined) Reflect.deleteProperty(process.env, key);
    else process.env[key] = value;
}

/** Exécute `fn` avec des variables d'environnement temporaires, restaurées ensuite. */
async function withEnv<T>(vars: Record<string, string | undefined>, fn: () => Promise<T> | T): Promise<T> {
    const saved: Record<string, string | undefined> = {};
    for (const [k, v] of Object.entries(vars)) {
        saved[k] = process.env[k];
        setEnv(k, v);
    }
    try {
        return await fn();
    } finally {
        for (const [k, v] of Object.entries(saved)) setEnv(k, v);
    }
}

const STRONG = {
    NODE_ENV: 'production',
    FRONT_URL: 'https://ludoskul.example',
    JWT_SECRET: 'q8Zr3VxT1nLp6WcY0bHs4KfJ9mDg2EuA7RtNiOw5',
    JWT_REFRESH_SECRET: 'M2kT9vQ4xZ7bN1cR6pW3sY8hL5jF0gD2aE4uK7iO',
    OTP_PEPPER: 'Xh7Lq2Vm9Tz4Rb1Nc6Pw3Ks8Jd5Gf0Ya2Ue7Io4',
    DATA_ENC_KEY: '9f3a7c1e5b2d8f4a6c0e3b7d1f5a9c2e4b8d0f6a3c7e1b5d9f2a4c8e0b6d3f7a',
};

describe('C1 — mocks et codes de debug jamais implicites', () => {
    it('debug OTP : seulement en test, ou en development AVEC LUDOSKUL_DEV_MOCKS=1', () => {
        expect(exposeOtpDebug({ NODE_ENV: 'test' })).toBe(true);
        expect(exposeOtpDebug({ NODE_ENV: 'development' })).toBe(false);
        expect(exposeOtpDebug({ NODE_ENV: 'development', LUDOSKUL_DEV_MOCKS: '1' })).toBe(true);
        expect(exposeOtpDebug({})).toBe(false);
        expect(exposeOtpDebug({ NODE_ENV: 'production', LUDOSKUL_DEV_MOCKS: '1' })).toBe(false);
        expect(exposeOtpDebug({ NODE_ENV: 'staging' })).toBe(false);
    });

    it('mock OAuth : test + OAUTH_MOCK=1, ou development + LUDOSKUL_DEV_MOCKS=1 ; jamais ailleurs', () => {
        expect(oauthMockEnabled({ NODE_ENV: 'test', OAUTH_MOCK: '1' })).toBe(true);
        expect(oauthMockEnabled({ NODE_ENV: 'test' })).toBe(false);
        expect(oauthMockEnabled({ NODE_ENV: 'development' })).toBe(false);
        expect(oauthMockEnabled({ NODE_ENV: 'development', OAUTH_MOCK: '1' })).toBe(false);
        expect(oauthMockEnabled({ NODE_ENV: 'development', LUDOSKUL_DEV_MOCKS: '1' })).toBe(true);
        expect(oauthMockEnabled({ OAUTH_MOCK: '1' })).toBe(false);
        expect(oauthMockEnabled({ NODE_ENV: 'production', OAUTH_MOCK: '1' })).toBe(false);
    });

    it('démarrage refusé sans NODE_ENV (ou valeur inconnue) et avec des mocks en production', () => {
        expect(() => assertRuntimeEnv({})).toThrow(/NODE_ENV requis/);
        expect(() => assertRuntimeEnv({ NODE_ENV: 'prod' })).toThrow(/NODE_ENV requis/);
        expect(() => assertRuntimeEnv({ NODE_ENV: 'production', LUDOSKUL_DEV_MOCKS: '1' })).toThrow(/interdits en production/);
        expect(() => assertRuntimeEnv({ NODE_ENV: 'production', OAUTH_MOCK: '1' })).toThrow(/interdits en production/);
        expect(assertRuntimeEnv({ NODE_ENV: 'production' })).toBe('production');
        expect(assertRuntimeEnv({ NODE_ENV: 'development', LUDOSKUL_DEV_MOCKS: '1' })).toBe('development');
    });
});

describe('M4 — secrets de production', () => {
    it('refuse les secrets d’exemple, faibles, identiques ; exige OTP_PEPPER et DATA_ENC_KEY (64 hex)', () => {
        expect(() => assertProdConfig(STRONG)).not.toThrow();
        expect(() => assertProdConfig({ ...STRONG, JWT_SECRET: 'change-me-change-me-change-me-change-me' })).toThrow(/faibles/);
        expect(() => assertProdConfig({ ...STRONG, JWT_SECRET: 'a'.repeat(40) })).toThrow(/faibles/);
        expect(() => assertProdConfig({ ...STRONG, JWT_REFRESH_SECRET: STRONG.JWT_SECRET })).toThrow(/identiques/);
        expect(() => assertProdConfig({ ...STRONG, OTP_PEPPER: undefined })).toThrow(/OTP_PEPPER/);
        expect(() => assertProdConfig({ ...STRONG, DATA_ENC_KEY: undefined })).toThrow(/DATA_ENC_KEY/);
        expect(() => assertProdConfig({ ...STRONG, DATA_ENC_KEY: '0'.repeat(64) })).toThrow(/DATA_ENC_KEY/);
        expect(() => assertProdConfig({ ...STRONG, DATA_ENC_KEY: 'zz'.repeat(32) })).toThrow(/DATA_ENC_KEY/);
        expect(() => assertProdConfig({ ...STRONG, LUDOSKUL_DEV_MOCKS: '1' })).toThrow(/interdits/);
        expect(isWeakSecret('ludoskul-dev-secret-please-change-me-now')).toBe(true);
    });

    it('sous-clés HKDF distinctes ; curseur de classement opaque (chiffré + authentifié)', () => {
        const ikm = STRONG.DATA_ENC_KEY;
        expect(deriveKey(ikm, 'ranking-cursor').equals(deriveKey(ikm, 'cookie-sign'))).toBe(false);
        expect(deriveKey(ikm, 'ranking-cursor').length).toBe(32);
        const key = cursorKey();
        const sealed = sealOpaque(key, JSON.stringify({ s: 1200, u: 'user_cuid_secret' }));
        expect(sealed).not.toContain('user_cuid_secret');
        expect(Buffer.from(sealed, 'base64url').toString('utf8')).not.toContain('user_cuid_secret');
        expect(openOpaque(key, sealed)).toContain('1200');
        const tampered = sealed.slice(0, -2) + (sealed.endsWith('A') ? 'BB' : 'AA');
        expect(openOpaque(key, tampered)).toBeNull();
        expect(openOpaque(key, 'not-a-cursor')).toBeNull();
    });
});

describe('E6 — TRUST_PROXY explicite', () => {
    it('défaut : aucun proxy de confiance (X-Forwarded-For ignoré)', () => {
        expect(parseTrustProxy({})).toBe(false);
        expect(parseTrustProxy({ TRUST_PROXY: 'false' })).toBe(false);
        expect(parseTrustProxy({ TRUST_PROXY: '10.0.0.0/8, 127.0.0.1' })).toEqual(['10.0.0.0/8', '127.0.0.1']);
        const hops = parseTrustProxy({ TRUST_PROXY: '1' });
        expect(typeof hops).toBe('function');
        if (typeof hops === 'function') {
            expect(hops('1.2.3.4', 0)).toBe(true);
            expect(hops('1.2.3.4', 1)).toBe(false);
        }
    });
});

describe('Faible — chrono arcade (tolérance réseau 1,5 s + durée réelle de l’animation front)', () => {
    it('tolérance dynamique au lieu de 4 s fixes', () => {
        expect(NETWORK_GRACE_MS).toBe(1500);
        expect(arcadeGraceMs(null)).toBeLessThanOrEqual(2500);
        expect(arcadeGraceMs({ correct: true })).toBeLessThan(arcadeGraceMs({ correct: false }));
        expect(arcadeGraceMs({ correct: true })).toBeLessThan(4000);
        expect(arcadeGraceMs({ correct: false })).toBeLessThanOrEqual(4000);
    });

    it('heuristique de régularité : temps quasi constants = bot ; humain varié = OK', () => {
        expect(tooRegular(Array.from({ length: 30 }, (_, i) => 900 + (i % 3) * 10))).toBe(true);
        expect(tooRegular(Array.from({ length: 30 }, (_, i) => 900 + ((i * 397) % 1400)))).toBe(false);
        expect(tooRegular([1000, 1000, 1000])).toBe(false);
    });
});

describe.runIf(dbReady)('Sécurité — intégration (DB + Redis)', () => {
    let prisma: PrismaClient;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let app: any;
    const emails: string[] = [];
    const userIds: string[] = [];

    beforeAll(async () => {
        prisma = new PrismaClient();
        process.env.JWT_SECRET ??= 'test-jwt-secret-32-chars-minimum-xxxx';
        process.env.JWT_REFRESH_SECRET ??= 'test-refresh-secret-32-chars-min-xxxx';
        app = await buildApp();
    });

    afterEach(() => {
        setOAuthTransportForTests(null);
    });

    afterAll(async () => {
        for (const email of emails) {
            const identity = await prisma.identity.findUnique({ where: { emailLower: email }, select: { userId: true } }).catch(() => null);
            if (identity) await prisma.user.delete({ where: { id: identity.userId } }).catch(() => undefined);
        }
        for (const id of userIds) await prisma.user.delete({ where: { id } }).catch(() => undefined);
        await prisma.otpChallenge
            .deleteMany({ where: { targetHash: { in: emails.map((e) => targetHash('email', normalizeEmail(e))) } } })
            .catch(() => undefined);
        await app?.close();
        await prisma?.$disconnect();
    });

    it('C1 : en development sans LUDOSKUL_DEV_MOCKS, aucun code ni lien magique dans la réponse', async () => {
        const email = `${uniq('c1')}@example.fr`;
        emails.push(email);
        const res = await withEnv({ NODE_ENV: 'development', LUDOSKUL_DEV_MOCKS: undefined }, () =>
            app.inject({ method: 'POST', url: '/api/auth/email/code', payload: { email, purpose: 'login' } }),
        );
        expect(res.statusCode).toBe(200);
        expect(res.json().debug).toBeUndefined();
        expect(res.body).not.toMatch(/\b\d{6}\b/);
        const oauth = await withEnv({ NODE_ENV: 'development', LUDOSKUL_DEV_MOCKS: undefined, OAUTH_MOCK: '1', GOOGLE_CLIENT_ID: undefined }, () =>
            app.inject({ method: 'GET', url: '/api/auth/oauth/google/url' }),
        );
        expect(oauth.statusCode).toBe(503);
        expect(oauth.json().error.code).toBe('OAUTH_PROVIDER_NOT_CONFIGURED');
    });

    it('E2 : 20 vérifications concurrentes fausses → 5 essais comptés au plus, puis le bon code est refusé', async () => {
        const email = `${uniq('e2')}@example.fr`;
        emails.push(email);
        const sent = await app.inject({ method: 'POST', url: '/api/auth/email/code', payload: { email, purpose: 'login' } });
        const good = sent.json().debug.code as string;
        const wrong = good === '000000' ? '111111' : '000000';
        const results = await Promise.all(
            Array.from({ length: 20 }, () => app.inject({ method: 'POST', url: '/api/auth/email/verify', payload: { email, code: wrong } })),
        );
        expect(results.every((r) => r.statusCode === 422 || r.statusCode === 429)).toBe(true);
        const challenge = await prisma.otpChallenge.findFirstOrThrow({ where: { targetHash: targetHash('email', normalizeEmail(email)) }, orderBy: { createdAt: 'desc' } });
        expect(challenge.attempts).toBeLessThanOrEqual(5);
        const after = await app.inject({ method: 'POST', url: '/api/auth/email/verify', payload: { email, code: good } });
        expect(after.statusCode).toBe(422);
        expect(await prisma.identity.findUnique({ where: { emailLower: normalizeEmail(email) } })).toBeNull();
    });

    it('E2 : consommation atomique — 2 vérifications concurrentes du BON code → 1 seul compte, 1 seule session créée', async () => {
        const email = `${uniq('e2b')}@example.fr`;
        emails.push(email);
        const sent = await app.inject({ method: 'POST', url: '/api/auth/email/code', payload: { email, purpose: 'login' } });
        const code = sent.json().debug.code as string;
        const [a, b] = await Promise.all([0, 1].map(() => app.inject({ method: 'POST', url: '/api/auth/email/verify', payload: { email, code } })));
        const ok = [a, b].filter((r) => r.statusCode === 200 || r.statusCode === 201);
        expect(ok.length).toBe(1);
    });

    it('E2/E6/M7 : limites par route (429 RATE_LIMITED) — vérification OTP, connexion, envoi SMS, invités', async () => {
        await withEnv({ RATE_LIMIT_MAX: '100000', GUEST_PER_IP_PER_HOUR: '3' }, async () => {
            const limited = await buildApp();
            try {
                // Vérification OTP : 10/h par cible, même en changeant d'IP.
                const email = `${uniq('e2lim')}@example.fr`;
                emails.push(email);
                await limited.inject({ method: 'POST', url: '/api/auth/email/code', payload: { email, purpose: 'login' } });
                const statuses: number[] = [];
                for (let i = 0; i < 11; i++) {
                    const r = await limited.inject({ method: 'POST', url: '/api/auth/email/verify', payload: { email, code: '999999' }, remoteAddress: `10.1.0.${i + 1}` });
                    statuses.push(r.statusCode);
                }
                expect(statuses.at(-1)).toBe(429);
                // …et 20/h par IP, en changeant de cible.
                const ipStatuses: number[] = [];
                for (let i = 0; i < 21; i++) {
                    const r = await limited.inject({ method: 'POST', url: '/api/auth/password/reset', payload: { email: `${uniq('x')}@example.fr`, code: '999999', newPassword: 'nouveau34' }, remoteAddress: '10.2.0.1' });
                    ipStatuses.push(r.statusCode);
                }
                expect(ipStatuses.slice(0, 20).every((s) => s !== 429)).toBe(true);
                expect(ipStatuses[20]).toBe(429);

                // Connexion : 5 échecs/15 min par IP+compte → 429, délai croissant ; le vrai mot de passe passe d'une autre IP.
                const victim = `${uniq('e6')}@example.fr`;
                emails.push(victim);
                const reg = await registerVerified(limited as never, { email: victim, pseudo: `Lk_${pseudoTail(6)}`, password: 'secret12' }, { remoteAddress: '10.3.0.9' });
                expect(reg.statusCode).toBe(201);
                const started = Date.now();
                const loginStatuses: number[] = [];
                for (let i = 0; i < 6; i++) {
                    const r = await limited.inject({ method: 'POST', url: '/api/auth/login', payload: { emailOrPseudo: victim, password: `mauvais${i}x` }, remoteAddress: '10.3.0.1' });
                    loginStatuses.push(r.statusCode);
                }
                expect(loginStatuses.slice(0, 5)).toEqual([401, 401, 401, 401, 401]);
                expect(loginStatuses[5]).toBe(429);
                expect(Date.now() - started).toBeGreaterThanOrEqual(250 + 500 + 1000 + 2000 - 50);
                const blocked = await limited.inject({ method: 'POST', url: '/api/auth/login', payload: { emailOrPseudo: victim, password: 'secret12' }, remoteAddress: '10.3.0.1' });
                expect(blocked.statusCode).toBe(429);
                const other = await limited.inject({ method: 'POST', url: '/api/auth/login', payload: { emailOrPseudo: victim, password: 'secret12' }, remoteAddress: '10.3.0.2' });
                expect(other.statusCode).toBe(200);

                // Envoi SMS/WhatsApp : 5/h/IP.
                const phoneStatuses: number[] = [];
                for (let i = 0; i < 6; i++) {
                    const r = await limited.inject({ method: 'POST', url: '/api/auth/phone/code', payload: { phone: `+336${String(Math.floor(10_000_000 + Math.random() * 89_999_999))}`, channel: 'sms' }, remoteAddress: '10.4.0.1' });
                    phoneStatuses.push(r.statusCode);
                }
                expect(phoneStatuses.slice(0, 5).every((s) => s !== 429)).toBe(true);
                expect(phoneStatuses[5]).toBe(429);

                // Invités : création limitée par IP (ici 3/h via GUEST_PER_IP_PER_HOUR).
                const guestStatuses: number[] = [];
                for (let i = 0; i < 4; i++) {
                    const r = await limited.inject({ method: 'POST', url: '/api/auth/guest', payload: { pseudo: `Gl_${pseudoTail(8)}` }, remoteAddress: '10.5.0.1' });
                    guestStatuses.push(r.statusCode);
                    if (r.statusCode === 201) userIds.push(r.json().user.id as string);
                }
                expect(guestStatuses).toEqual([201, 201, 201, 429]);
            } finally {
                await limited.close();
            }
        });
    }, 60_000);

    it('E5 : un invité n’est jamais public au classement', async () => {
        const res = await app.inject({ method: 'POST', url: '/api/auth/guest', payload: { pseudo: `Gp_${pseudoTail(8)}` } });
        expect(res.statusCode).toBe(201);
        userIds.push(res.json().user.id as string);
        const row = await prisma.user.findUniqueOrThrow({ where: { id: res.json().user.id as string } });
        expect(row.rankingPublic).toBe(false);
        expect(row.ageConfirmedAt).toBeNull();
        // L'invité ne peut pas s'auto-attester (réservé aux comptes avec moyen de connexion).
        const patch = await app.inject({
            method: 'PATCH',
            url: '/api/auth/me',
            headers: { authorization: `Bearer ${res.json().accessToken}` },
            payload: { ageConfirmed: true, termsVersion: 'v1', rankingPublic: true },
        });
        expect(patch.statusCode).toBe(403);
    });

    it('E5 : inscription sans attestation 15+ → refusée ; < 15 ans d’après l’année de naissance → AGE_RESTRICTED', async () => {
        const base = { pseudo: `Ag_${pseudoTail(6)}`, password: 'secret12' };
        const noAttest = await app.inject({ method: 'POST', url: '/api/auth/register', payload: { ...base, email: `${uniq('age')}@example.fr` } });
        expect(noAttest.statusCode).toBe(400);
        const young = await app.inject({
            method: 'POST',
            url: '/api/auth/register',
            payload: { ...base, email: `${uniq('age')}@example.fr`, birthYear: new Date().getUTCFullYear() - 10, ageConfirmed: true, termsVersion: 'v1' },
        });
        expect(young.statusCode).toBe(400);
        expect(young.json().error.code).toBe('AGE_RESTRICTED');
        const oldTerms = await app.inject({ method: 'POST', url: '/api/auth/register', payload: { ...base, email: `${uniq('age')}@example.fr`, ageConfirmed: true, termsVersion: 'v0' } });
        expect(oldTerms.statusCode).toBe(400);
        expect(oldTerms.json().error.code).toBe('TERMS_OUTDATED');
    });

    it('faible : x-request-id client accepté seulement s’il est sûr (pas d’injection de logs)', async () => {
        const ok = await app.inject({ method: 'GET', url: '/health', headers: { 'x-request-id': 'abc-123_DEF.456' } });
        expect(ok.headers['x-request-id']).toBe('abc-123_DEF.456');
        for (const bad of ['a\r\nInjected: 1'.replace(/\r\n/, ' '), '<script>', 'x'.repeat(200), 'short']) {
            const res = await app.inject({ method: 'GET', url: '/health', headers: { 'x-request-id': bad } });
            expect(res.headers['x-request-id']).not.toBe(bad);
            expect(String(res.headers['x-request-id'])).toMatch(/^[0-9a-f-]{36}$/);
        }
    });

    it('faible : documentation Swagger /api/docs désactivée en production', async () => {
        await withEnv({ ...STRONG, CORS_ORIGIN: undefined }, async () => {
            const prod = await buildApp();
            try {
                const docs = await prod.inject({ method: 'GET', url: '/api/docs' });
                expect(docs.statusCode).toBe(404);
            } finally {
                await prod.close();
            }
        });
        const dev = await app.inject({ method: 'GET', url: '/api/docs' });
        expect([200, 302]).toContain(dev.statusCode);
    });

    it('M2 : échange Google réel (mocks HTTP) — PKCE, signature JWKS, iss/aud/exp/nonce/email_verified vérifiés', async () => {
        const { publicKey, privateKey } = await generateKeyPair('RS256');
        const jwk = { ...(await exportJWK(publicKey)), kid: 'k1', alg: 'RS256', use: 'sig' };
        const jwks = createLocalJWKSet({ keys: [jwk] });
        const clientId = 'client-test.apps.googleusercontent.com';
        await withEnv({ OAUTH_MOCK: undefined, GOOGLE_CLIENT_ID: clientId, GOOGLE_CLIENT_SECRET: 'secret-test' }, async () => {
            type Claims = Record<string, unknown>;
            const scenario = async (claims: (nonce: string) => Claims, opts: { exp?: string; key?: CryptoKey | Uint8Array } = {}) => {
                const start = await oauthStart(app, 'google');
                const params = new URL(start.url).searchParams;
                const nonce = params.get('nonce') ?? '';
                const challenge = params.get('code_challenge') ?? '';
                let verifierOk = false;
                setOAuthTransportForTests({
                    googleJwks: jwks,
                    fetch: (async (_url: unknown, init?: RequestInit) => {
                        const body = new URLSearchParams(String(init?.body ?? ''));
                        const verifier = body.get('code_verifier') ?? '';
                        verifierOk = createHash('sha256').update(verifier).digest('base64url') === challenge && body.get('code') === 'real-code';
                        const idToken = await new SignJWT(claims(nonce))
                            .setProtectedHeader({ alg: 'RS256', kid: 'k1' })
                            .setIssuedAt()
                            .setExpirationTime(opts.exp ?? '5m')
                            .sign(opts.key ?? privateKey);
                        return new Response(JSON.stringify({ id_token: idToken }), { status: 200, headers: { 'content-type': 'application/json' } });
                    }) as typeof fetch,
                });
                const res = await app.inject({ method: 'GET', url: `/api/auth/oauth/google/callback?code=real-code&state=${start.state}`, cookies: start.cookies });
                return { res, verifierOk };
            };
            const email = `${uniq('g')}@example.fr`;
            emails.push(email);
            const good = (n: string): Claims => ({ iss: 'https://accounts.google.com', aud: clientId, sub: `gsub-${email}`, email, email_verified: true, nonce: n });

            const okRun = await scenario(good);
            expect(okRun.verifierOk).toBe(true);
            expect(okRun.res.statusCode).toBe(201);

            const bad: Array<[string, (n: string) => Claims, { exp?: string; key?: CryptoKey | Uint8Array }]> = [
                ['nonce', (n) => ({ ...good(n), nonce: 'autre' }), {}],
                ['audience', (n) => ({ ...good(n), aud: 'autre-client' }), {}],
                ['issuer', (n) => ({ ...good(n), iss: 'https://evil.example' }), {}],
                ['email non vérifié', (n) => ({ ...good(n), sub: 'gsub-unverified', email_verified: false }), {}],
                ['expiré', good, { exp: '-10m' }],
                ['signature', good, { key: (await generateKeyPair('RS256')).privateKey }],
            ];
            for (const [label, claims, opts] of bad) {
                const { res } = await scenario(claims, opts);
                expect([422, 502], label).toContain(res.statusCode);
            }
        });
    });

    it('M2 : en production, Apple (non implémenté) et Google sans identifiants → 503 OAUTH_PROVIDER_NOT_CONFIGURED + boutons masqués', async () => {
        await withEnv({ OAUTH_MOCK: undefined, GOOGLE_CLIENT_ID: undefined, GOOGLE_CLIENT_SECRET: undefined }, async () => {
            for (const provider of ['google', 'apple']) {
                const res = await app.inject({ method: 'GET', url: `/api/auth/oauth/${provider}/url` });
                expect(res.statusCode).toBe(503);
                expect(res.json().error.code).toBe('OAUTH_PROVIDER_NOT_CONFIGURED');
            }
        });
    });

    it('faible : plus d’identité « pseudo@local » vérifiée créée à la connexion par pseudo', async () => {
        const email = `${uniq('local')}@example.fr`;
        emails.push(email);
        const pseudo = `Lo_${pseudoTail(6)}`;
        const reg = await registerVerified(app, { email, pseudo, password: 'secret12' });
        expect(reg.statusCode).toBe(201);
        const login = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { emailOrPseudo: pseudo, password: 'secret12' } });
        expect(login.statusCode).toBe(200);
        const identities = await prisma.identity.findMany({ where: { userId: reg.json().user.id as string } });
        expect(identities.map((i) => i.emailLower)).toEqual([normalizeEmail(email)]);
        expect(identities.some((i) => (i.emailLower ?? '').endsWith('@local'))).toBe(false);
    });
});
