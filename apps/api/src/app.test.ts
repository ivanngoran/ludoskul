import { describe, expect, it } from 'vitest';
import { buildApp } from './app.js';
import { pseudoTail } from './test/helpers.js';

describe('BE-1.2 Fastify app + santé + config (10-§2)', () => {
    it('GET /health 200 <50ms', async () => {
        const app = await buildApp();
        // Chauffe JIT/routes : la 1re injection inclut le coût de démarrage.
        await app.inject({ method: 'GET', url: '/health' });
        const start = Date.now();
        const res = await app.inject({ method: 'GET', url: '/health' });
        const elapsed = Date.now() - start;
        expect(res.statusCode).toBe(200);
        expect(elapsed).toBeLessThan(50);
        expect(res.json()).toMatchObject({ ok: true });
        await app.close();
    });

    it('GET /ready 503 sans DB, 200 avec DB (readiness probe)', async () => {
        const app = await buildApp();
        const res = await app.inject({ method: 'GET', url: '/ready' });
        if (process.env.DATABASE_URL) {
            expect(res.statusCode).toBe(200);
            expect(res.json()).toMatchObject({ ok: true });
        } else {
            expect(res.statusCode).toBe(503);
            expect(res.json()).toMatchObject({ ok: false, db: 'unconfigured' });
        }
        await app.close();
    });

    it('CORS refuse origine inconnue', async () => {
        const app = await buildApp();
        const res = await app.inject({
            method: 'GET',
            url: '/health',
            headers: { origin: 'https://evil.example' },
        });
        expect(res.statusCode).toBe(200);
        // Pas de reflet d'origine inconnue.
        expect(res.headers['access-control-allow-origin']).not.toBe('https://evil.example');
        await app.close();
    });

    it('headers sécu : CSP + HSTS + nosniff', async () => {
        const app = await buildApp();
        const res = await app.inject({ method: 'GET', url: '/health' });
        expect(res.headers['content-security-policy']).toContain("default-src 'self'");
        expect(res.headers['strict-transport-security']).toContain('max-age=');
        expect(res.headers['x-content-type-options']).toBe('nosniff');
        await app.close();
    });

    it('request-id présent (traçabilité sans PII)', async () => {
        const app = await buildApp();
        const res = await app.inject({ method: 'GET', url: '/health' });
        expect(res.headers['x-request-id']).toBeDefined();
        await app.close();
    });

    it('erreurs au format {error:{code,message}} FR', async () => {
        const app = await buildApp();
        const res = await app.inject({ method: 'GET', url: '/api/exercises/UNKNOWN' });
        expect(res.statusCode).toBe(404);
        expect(res.json()).toMatchObject({ error: { code: 'NOT_FOUND' } });
        await app.close();
    });

    it('GET /api/config/flags public (BE-7.4 patch P3) — catalogue complet actif', async () => {
        const previousMock = process.env.OAUTH_MOCK;
        process.env.OAUTH_MOCK = '1';
        const app = await buildApp();
        const res = await app.inject({ method: 'GET', url: '/api/config/flags' });
        // Revue M2 : sans fournisseur OAuth configuré (ni mock), les boutons sont masqués.
        process.env.OAUTH_MOCK = '';
        const bare = await buildApp();
        const unconfigured = await bare.inject({ method: 'GET', url: '/api/config/flags' });
        await bare.close();
        process.env.OAUTH_MOCK = previousMock;
        expect(unconfigured.json().providers).toMatchObject({ google: false, apple: false, email: true });
        expect(res.statusCode).toBe(200);
        expect(res.json()).toMatchObject({
            pilote6: false,
            allExercises: true,
            subjects: ['MATHS', 'FRANCAIS', 'SCIENCES', 'HISTGEO', 'ANGLAIS'],
            providers: { google: true, apple: true, email: true, phone: true, guest: true },
            tts: true,
            ranking: true,
            maintenance: false,
        });
        expect(res.headers['cache-control']).toContain('max-age=60');
        await app.close();
    });

    it('500 → message FR générique sans fuite interne (10-§2)', async () => {
        const app = await buildApp();
        app.get('/boom-test', async () => {
            throw new Error('CONN_REFUSED secret interne ******h/db');
        });
        const res = await app.inject({ method: 'GET', url: '/boom-test' });
        expect(res.statusCode).toBe(500);
        expect(res.json()).toEqual({
            error: { code: 'INTERNAL', message: 'Une erreur interne est survenue, réessaie plus tard.' },
        });
        expect(res.body).not.toContain('CONN_REFUSED');
        await app.close();
    });

    it('/health et /ready hors rate-limit (sondes Railway/Render)', async () => {
        const app = await buildApp();
        let last = 0;
        for (let i = 0; i < 105; i++) {
            const r = await app.inject({ method: 'GET', url: '/health' });
            last = r.statusCode;
        }
        expect(last).toBe(200);
        await app.close();
    });

    it('429 au format {error:{code:RATE_LIMITED}} FR', async () => {
        process.env.RATE_LIMIT_MAX = '5';
        let app;
        try {
            const { buildApp: build } = await import('./app.js');
            app = await build();
            let body = '';
            for (let i = 0; i < 20; i++) {
                const r = await app.inject({ method: 'GET', url: '/api/exercises' });
                if (r.statusCode === 429) {
                    body = r.body;
                    break;
                }
            }
            expect(body).toContain('RATE_LIMITED');
            expect(JSON.parse(body)).toMatchObject({ error: { code: 'RATE_LIMITED' } });
        } finally {
            delete process.env.RATE_LIMIT_MAX;
            await app?.close();
        }
    });

    it('sessions : sans Bearer → 401 ; inputMode=keyboard → 422 KEYBOARD_NOT_ALLOWED (10-§1 pointeur-seul)', async () => {
        const app = await buildApp();
        const anon = await app.inject({ method: 'POST', url: '/api/sessions', payload: { exerciseCode: 'ADD', mode: 'ARCADE', inputMode: 'mouse' } });
        expect(anon.statusCode).toBe(401);
        expect(anon.json()).toMatchObject({ error: { code: 'UNAUTHORIZED' } });
        if (process.env.DATABASE_URL) {
            process.env.JWT_SECRET ??= 'test-jwt-secret-32-chars-minimum-xxxx';
            process.env.JWT_REFRESH_SECRET ??= 'test-refresh-secret-32-chars-min-xxxx';
            const guest = await app.inject({ method: 'POST', url: '/api/auth/guest', payload: { pseudo: `Kb_${pseudoTail(6)}` } });
            const token = guest.json().accessToken as string;
            const res = await app.inject({
                method: 'POST',
                url: '/api/sessions',
                headers: { authorization: `Bearer ${token}` },
                payload: { exerciseCode: 'ADD', mode: 'ARCADE', inputMode: 'keyboard' },
            });
            expect(res.statusCode).toBe(422);
            expect(res.json()).toMatchObject({ error: { code: 'KEYBOARD_NOT_ALLOWED' } });
            const { getPrisma } = await import('./modules/auth/db.js');
            await getPrisma().user.delete({ where: { id: guest.json().user.id as string } });
        }
        await app.close();
    });

    it('champ inconnu → 400 VALIDATION_ERROR (pas de suppression silencieuse) ; 404 FR', async () => {
        const app = await buildApp();
        const res = await app.inject({
            method: 'POST',
            url: '/api/sessions',
            payload: { exerciseCode: 'ADD', mode: 'ARCADE', inputMode: 'mouse', admin: true },
        });
        expect(res.statusCode).toBe(400);
        expect(res.json()).toEqual({ error: { code: 'VALIDATION_ERROR', message: 'Requête invalide' } });
        const missing = await app.inject({ method: 'GET', url: '/api/nope' });
        expect(missing.statusCode).toBe(404);
        expect(missing.json()).toEqual({ error: { code: 'NOT_FOUND', message: 'Ressource introuvable' } });
        const badJson = await app.inject({ method: 'POST', url: '/api/sessions', headers: { 'content-type': 'application/json' }, payload: '{oops' });
        expect(badJson.statusCode).toBe(400);
        expect(badJson.json().error.code).toBe('VALIDATION_ERROR');
        await app.close();
    });

    it('CORS : origine front autorisée avec credentials + en-tête CSRF au preflight', async () => {
        const app = await buildApp();
        const { config } = await import('./config.js');
        const origin = config.corsOrigins[0] ?? '';
        const res = await app.inject({
            method: 'OPTIONS',
            url: '/api/auth/refresh',
            headers: { origin, 'access-control-request-method': 'POST', 'access-control-request-headers': 'x-ludoskul-csrf,content-type' },
        });
        expect(res.statusCode).toBe(204);
        expect(res.headers['access-control-allow-origin']).toBe(origin);
        expect(res.headers['access-control-allow-credentials']).toBe('true');
        expect(String(res.headers['access-control-allow-headers']).toLowerCase()).toContain('x-ludoskul-csrf');
        await app.close();
    });

    it('body invalide → 400 VALIDATION_ERROR FR (pas FST_ERR_VALIDATION)', async () => {
        const app = await buildApp();
        const res = await app.inject({
            method: 'POST',
            url: '/api/sessions',
            payload: { exerciseCode: 'ADD', mode: 'WRONG' },
        });
        expect(res.statusCode).toBe(400);
        expect(res.json()).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
        await app.close();
    });
});
