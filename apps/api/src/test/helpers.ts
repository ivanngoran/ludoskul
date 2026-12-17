import type { FastifyInstance } from 'fastify';
import { TERMS_VERSION } from '@ludoskul/shared';

/** Utilitaires de tests d'intégration (exclus du build). */

interface Injected {
    statusCode: number;
    json: () => any; // eslint-disable-line @typescript-eslint/no-explicit-any
    cookies: Array<{ name: string; value: string }>;
    headers: Record<string, unknown>;
}

/**
 * Inscription par mot de passe en 2 temps (revue E1/M8) : `POST register` (202 + code de test) puis
 * `POST email/verify` qui crée le compte (201). Renvoie la réponse de la vérification.
 */
export async function registerVerified(
    app: FastifyInstance,
    body: { email: string; pseudo: string; password: string; birthYear?: number },
    opts: { remoteAddress?: string } = {},
): Promise<Injected> {
    const sent = (await app.inject({
        method: 'POST',
        url: '/api/auth/register',
        payload: { ...body, ageConfirmed: true, termsVersion: TERMS_VERSION },
        ...(opts.remoteAddress ? { remoteAddress: opts.remoteAddress } : {}),
    })) as unknown as Injected;
    if (sent.statusCode !== 202) return sent;
    const code = sent.json().debug.code as string;
    return (await app.inject({ method: 'POST', url: '/api/auth/email/verify', payload: { email: body.email, code } })) as unknown as Injected;
}

/** Démarre un flux OAuth : renvoie le `state` et le cookie signé à renvoyer avec le code. */
export async function oauthStart(app: FastifyInstance, provider: 'google' | 'apple'): Promise<{ state: string; cookies: Record<string, string>; url: string }> {
    const res = (await app.inject({ method: 'GET', url: `/api/auth/oauth/${provider}/url` })) as unknown as Injected;
    if (res.statusCode !== 200) throw new Error(`oauth url ${res.statusCode}`);
    const cookie = res.cookies.find((c) => c.name === 'oauthState');
    if (!cookie) throw new Error('cookie oauthState absent');
    return { state: res.json().state as string, cookies: { oauthState: cookie.value }, url: res.json().url as string };
}

/**
 * Suffixe aléatoire pour pseudos de test : consonnes seulement (ni mot, ni suite de chiffres),
 * pour ne jamais déclencher la modération des pseudos (revue E5) par hasard.
 */
export function pseudoTail(length = 6): string {
    const alphabet = 'bdfghjmrtvz';
    let out = '';
    for (let i = 0; i < length; i += 1) out += alphabet[Math.floor(Math.random() * alphabet.length)];
    return out;
}
