import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiRequest, ApiError, getAccessToken, onAuthLost, refreshAccessToken, setAccessToken } from './client.js';
import { useNetStore } from '../../stores/netStore.js';

type Call = { url: string; init: RequestInit };

function json(status: number, body: unknown): Response {
    return new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

function mockFetch(handler: (url: string, init: RequestInit, n: number) => Response | Promise<Response>) {
    const calls: Call[] = [];
    const fn = vi.fn(async (url: string, init: RequestInit) => {
        calls.push({ url, init });
        return handler(url, init, calls.length);
    });
    vi.stubGlobal('fetch', fn);
    return calls;
}

function header(c: Call, name: string): string | undefined {
    return (c.init.headers as Record<string, string>)[name];
}

describe('client API', () => {
    beforeEach(() => {
        setAccessToken(null);
        onAuthLost(null);
        useNetStore.setState({ apiReachable: true, browserOnline: true });
    });
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('envoie toujours X-Ludoskul-CSRF, credentials:include et un X-Request-Id', async () => {
        const calls = mockFetch(() => json(200, { ok: true }));
        await apiRequest('/api/exercises');
        expect(calls).toHaveLength(1);
        const c = calls[0] as Call;
        expect(header(c, 'X-Ludoskul-CSRF')).toBe('1');
        expect(c.init.credentials).toBe('include');
        expect(header(c, 'X-Request-Id')).toBeTruthy();
        expect(header(c, 'Authorization')).toBeUndefined();
    });

    it('ajoute le Bearer en mémoire et sérialise le corps JSON', async () => {
        setAccessToken('tok-1');
        const calls = mockFetch(() => json(201, { sessionId: 's1' }));
        const res = await apiRequest<{ sessionId: string }>('/api/sessions', { method: 'POST', body: { a: 1 } });
        expect(res.sessionId).toBe('s1');
        const c = calls[0] as Call;
        expect(header(c, 'Authorization')).toBe('Bearer tok-1');
        expect(header(c, 'Content-Type')).toBe('application/json');
        expect(c.init.body).toBe('{"a":1}');
        expect(localStorage.length).toBe(0);
    });

    it('sur 401 : refresh puis rejoue une seule fois avec le nouveau jeton', async () => {
        setAccessToken('old');
        const calls = mockFetch((url, init) => {
            if (url.endsWith('/api/auth/refresh')) return json(200, { accessToken: 'new', refreshExpiresAt: 'x' });
            const auth = (init.headers as Record<string, string>).Authorization;
            return auth === 'Bearer new' ? json(200, { id: 'u1' }) : json(401, { error: { code: 'UNAUTHORIZED' } });
        });
        const me = await apiRequest<{ id: string }>('/api/auth/me');
        expect(me.id).toBe('u1');
        expect(calls.map((c) => c.url)).toEqual(['/api/auth/me', '/api/auth/refresh', '/api/auth/me']);
        expect(header(calls[1] as Call, 'X-Ludoskul-CSRF')).toBe('1');
        expect(getAccessToken()).toBe('new');
    });

    it('ne rejoue pas en boucle si le second appel renvoie encore 401', async () => {
        const calls = mockFetch((url) => (url.endsWith('/refresh') ? json(200, { accessToken: 'new' }) : json(401, { error: { code: 'UNAUTHORIZED' } })));
        await expect(apiRequest('/api/stats')).rejects.toMatchObject({ status: 401 });
        expect(calls.filter((c) => c.url === '/api/stats')).toHaveLength(2);
        expect(calls.filter((c) => c.url.endsWith('/refresh'))).toHaveLength(1);
    });

    it('refresh unique pour des 401 simultanés', async () => {
        let refreshes = 0;
        mockFetch(async (url, init) => {
            if (url.endsWith('/refresh')) {
                refreshes += 1;
                await new Promise((r) => setTimeout(r, 5));
                return json(200, { accessToken: 'fresh' });
            }
            const auth = (init.headers as Record<string, string>).Authorization;
            return auth === 'Bearer fresh' ? json(200, { url }) : json(401, {});
        });
        const out = await Promise.all([apiRequest('/api/a'), apiRequest('/api/b'), apiRequest('/api/c')]);
        expect(out).toHaveLength(3);
        expect(refreshes).toBe(1);
    });

    it('refresh refusé : prévient l’app (session perdue) et lève l’erreur 401', async () => {
        const lost = vi.fn();
        onAuthLost(lost);
        setAccessToken('expired');
        mockFetch((url) => (url.endsWith('/refresh') ? json(401, {}) : json(401, { error: { code: 'TOKEN_EXPIRED' } })));
        const err = await apiRequest('/api/progress').catch((e: unknown) => e);
        expect(err).toBeInstanceOf(ApiError);
        expect((err as ApiError).message).toMatch(/session a expiré/);
        expect(lost).toHaveBeenCalledTimes(1);
        expect(getAccessToken()).toBeNull();
    });

    it('erreur réseau → code NETWORK et serveur marqué injoignable', async () => {
        vi.stubGlobal(
            'fetch',
            vi.fn(async () => {
                throw new TypeError('Failed to fetch');
            }),
        );
        const err = (await apiRequest('/api/exercises').catch((e: unknown) => e)) as ApiError;
        expect(err.code).toBe('NETWORK');
        expect(err.isNetwork).toBe(true);
        expect(useNetStore.getState().apiReachable).toBe(false);
    });

    it('502/503 → NETWORK, 429 → message « Doucement ! »', async () => {
        mockFetch(() => json(503, {}));
        await expect(apiRequest('/api/x')).rejects.toMatchObject({ code: 'NETWORK' });
        expect(useNetStore.getState().apiReachable).toBe(false);
        // 503 métier (exercice indisponible) : le serveur répond, on reste en ligne avec son message.
        mockFetch(() => json(503, { error: { code: 'EXERCISE_UNAVAILABLE', message: 'Cet exercice arrive bientôt !' } }));
        await expect(apiRequest('/api/sessions', { method: 'POST', body: {} })).rejects.toMatchObject({ status: 503, code: 'EXERCISE_UNAVAILABLE', message: 'Cet exercice arrive bientôt !' });
        expect(useNetStore.getState().apiReachable).toBe(true);
        mockFetch(() => json(429, {}));
        await expect(apiRequest('/api/x')).rejects.toMatchObject({ code: 'RATE_LIMITED', message: expect.stringMatching(/^Doucement/) });
        expect(useNetStore.getState().apiReachable).toBe(true);
    });

    it('message FR connu prioritaire, sinon message serveur', async () => {
        mockFetch(() => json(422, { error: { code: 'INVALID_OTP', message: 'Invalid code' } }));
        await expect(apiRequest('/api/auth/email/verify', { method: 'POST', body: {} })).rejects.toMatchObject({ message: expect.stringMatching(/pas le bon/) });
        mockFetch(() => json(400, { error: { code: 'WHATEVER', message: 'Message serveur en français.' } }));
        await expect(apiRequest('/api/y')).rejects.toMatchObject({ message: 'Message serveur en français.' });
    });

    it('204 → undefined ; requête de query sans valeurs vides', async () => {
        const calls = mockFetch(() => new Response(null, { status: 204 }));
        await expect(apiRequest('/api/sessions/s1/questions', { query: { level: 3, block: undefined } })).resolves.toBeUndefined();
        expect((calls[0] as Call).url).toBe('/api/sessions/s1/questions?level=3');
    });

    it('refreshAccessToken renvoie null sans cookie', async () => {
        mockFetch(() => json(401, {}));
        await expect(refreshAccessToken()).resolves.toBeNull();
    });
});
