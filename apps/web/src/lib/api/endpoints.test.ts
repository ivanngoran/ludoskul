import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { attestation, endpoints } from './endpoints.js';
import { setAccessToken } from './client.js';
import { useNetStore } from '../../stores/netStore.js';

/** Contrats modifiés par la revue de sécurité (E1/E5/M2/M7, « faibles ») : méthode, chemin et corps envoyés. */
type Call = { url: string; method: string; body: unknown };

function mockFetch(response: unknown, status = 200): Call[] {
    const calls: Call[] = [];
    vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string, init: RequestInit) => {
            calls.push({ url, method: init.method ?? 'GET', body: init.body ? JSON.parse(String(init.body)) : undefined });
            return new Response(JSON.stringify(response), { status, headers: { 'Content-Type': 'application/json' } });
        }),
    );
    return calls;
}

describe('endpoints — contrats sécurité', () => {
    beforeEach(() => {
        setAccessToken('tok');
        useNetStore.setState({ apiReachable: true, browserOnline: true });
    });
    afterEach(() => vi.unstubAllGlobals());

    it('register : attestation 15+ et CGU envoyées, réponse « code envoyé » (le compte naît à la vérification)', async () => {
        const calls = mockFetch({ sent: true, verify: 'email', expiresIn: 900, resendIn: 60 }, 202);
        const res = await endpoints.register({ email: 'a@b.fr', pseudo: 'Renard_77', password: 'secret12' });
        expect(res).toMatchObject({ sent: true, verify: 'email' });
        expect(calls[0]).toMatchObject({ method: 'POST', body: { email: 'a@b.fr', pseudo: 'Renard_77', ageConfirmed: true, termsVersion: 'v1' } });
    });

    it('lien magique et code famille : POST avec le jeton dans le corps (jamais en GET)', async () => {
        const calls = mockFetch({ user: { id: 'u', pseudo: 'p' }, accessToken: 't', refreshExpiresAt: '' });
        await endpoints.emailMagic('x'.repeat(43));
        await endpoints.familyJoin('y'.repeat(43));
        expect(calls.map((c) => [c.method, new URL(c.url, 'http://h').pathname, c.body])).toEqual([
            ['POST', '/api/auth/email/magic', { token: 'x'.repeat(43) }],
            ['POST', '/api/family/join', { token: 'y'.repeat(43) }],
        ]);
        expect(calls.some((c) => c.url.includes('token='))).toBe(false);
    });

    it('OAuth : le state accompagne la liaison et la sauvegarde invité', async () => {
        const calls = mockFetch({ linked: true });
        await endpoints.oauthLink('google', 'code-1', 'state-1');
        await endpoints.guestUpgrade({ type: 'oauth', provider: 'google', code: 'code-2', state: 'state-2' });
        expect(calls[0]?.body).toEqual({ code: 'code-1', state: 'state-1' });
        expect(calls[1]?.body).toEqual({ proof: { type: 'oauth', provider: 'google', code: 'code-2', state: 'state-2' } });
    });

    it('profil enfant : consentement parental explicite ; attestation seulement si cochée', async () => {
        const calls = mockFetch({ child: { id: 'c', pseudo: 'Kid', rankingPublic: false } }, 201);
        await endpoints.createChild('Kid_ours', 2017);
        expect(calls[0]?.body).toEqual({ pseudo: 'Kid_ours', birthYear: 2017, consent: true });
        expect(attestation(false)).toEqual({});
        expect(attestation(true)).toEqual({ ageConfirmed: true, termsVersion: 'v1' });
    });
});
