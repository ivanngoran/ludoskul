import { createHash, randomBytes } from 'node:crypto';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';
import { getPrisma } from '../auth/db.js';
import { OAUTH_STATE_TTL_MS, normalizeEmail } from '../auth/crypto.js';
import { claimVerifiedEmail, ensureUniquePseudo, randomPseudoBase } from '../auth/users.js';
import { isProduction, oauthMockEnabled } from '../env.js';
import { config } from '../../config.js';

/**
 * BE-2.3 OAuth Google + Apple (08b-§1/§4, 10-§2, revue M2).
 * - `GET url` : PKCE S256 + state + nonce stockés 10 min (table OtpChallenge, purpose=oauth_state) ET
 *   `state` lié au navigateur par un cookie HttpOnly SameSite=Lax SIGNÉ (`oauthState`, path /api/auth).
 * - Tout flux qui accepte un `code` (callback, link, guest/upgrade, merge/confirm, DELETE me) exige
 *   `state` + le cookie correspondant : un code volé ou injecté (login CSRF) est refusé.
 * - Google : échange standard au token endpoint (code + code_verifier PKCE + client_secret), puis
 *   vérification de l'id_token via les JWKS officiels (`aud` = client id, `iss`, `exp`, `nonce`).
 * - Apple : non implémentable sans la clé privée du propriétaire (client_secret JWT ES256) et un
 *   point de retour `form_post` → `OAUTH_PROVIDER_NOT_CONFIGURED` (bouton masqué via /api/config/flags).
 * - Mock (codes pré-enregistrés) : uniquement en test avec `OAUTH_MOCK=1`, ou en dev avec `LUDOSKUL_DEV_MOCKS=1`.
 */

export type OAuthProvider = 'google' | 'apple';

export interface OAuthProfile {
    sub: string;
    email: string;
    emailVerified: boolean;
    isRelay?: boolean;
}

/** Alias historique (tests). */
export type MockProfile = OAuthProfile;

export const OAUTH_COOKIE = 'oauthState';

const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_JWKS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
const GOOGLE_ISSUERS = ['https://accounts.google.com', 'accounts.google.com'];

const mockCodes = new Map<string, OAuthProfile>();

/** Enregistre un code mock (tests uniquement). */
export function registerMockCode(code: string, profile: OAuthProfile): void {
    mockCodes.set(code, profile);
}

export function clearMockCodes(): void {
    mockCodes.clear();
}

export function isMockMode(): boolean {
    return oauthMockEnabled();
}

// ------------------------------------------------------------ Transport HTTP (injectable pour les tests)

interface OAuthTransport {
    fetch: typeof fetch;
    googleJwks: JWTVerifyGetKey;
}

let transport: OAuthTransport | null = null;
let googleJwks: JWTVerifyGetKey | null = null;

/** Tests : remplace le fetch du token endpoint et le jeu de clés JWKS (aucun appel réseau). */
export function setOAuthTransportForTests(t: OAuthTransport | null): void {
    transport = t;
}

function getTransport(): OAuthTransport {
    if (transport) return transport;
    googleJwks ??= createRemoteJWKSet(new URL(GOOGLE_JWKS_URL), { timeoutDuration: 5000, cooldownDuration: 30_000, cacheMaxAge: 10 * 60_000 });
    return { fetch: globalThis.fetch.bind(globalThis), googleJwks };
}

// ------------------------------------------------------------ Configuration

export function oauthConfigured(provider: OAuthProvider, env: NodeJS.ProcessEnv = process.env): boolean {
    if (oauthMockEnabled(env)) return true;
    if (provider === 'google') return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
    return false;
}

/** URI de retour = page front (allow-list : origine front configurée, jamais fournie par le client). */
export function oauthRedirectUri(provider: OAuthProvider): string {
    const front = (process.env.FRONT_URL ?? config.corsOrigins[0] ?? 'http://localhost:5173').replace(/\/+$/, '');
    return `${front}/auth/${provider}/callback`;
}

function pkceChallenge(verifier: string): string {
    return createHash('sha256').update(verifier, 'utf8').digest('base64url');
}

function stateCookieOptions(): { signed: true; httpOnly: true; sameSite: 'lax'; secure: boolean; path: string; maxAge: number } {
    return { signed: true, httpOnly: true, sameSite: 'lax', secure: isProduction(), path: '/api/auth', maxAge: Math.floor(OAUTH_STATE_TTL_MS / 1000) };
}

export async function createOAuthIntent(provider: OAuthProvider, reply?: FastifyReply): Promise<{ url: string; state: string }> {
    const prisma = getPrisma();
    const state = randomBytes(16).toString('hex');
    const nonce = randomBytes(16).toString('hex');
    const verifier = randomBytes(32).toString('base64url');
    const challenge = pkceChallenge(verifier);
    const now = Date.now();
    await prisma.otpChallenge.create({
        data: {
            purpose: `oauth_state:${provider}`,
            channel: 'oauth',
            targetHash: `oauth:${provider}:${state}`,
            targetEncrypted: `${challenge}:${nonce}:${verifier}`,
            codeHash: 'oauth-state',
            expiresAt: new Date(now + OAUTH_STATE_TTL_MS),
            resendAvailableAt: new Date(now),
        },
    });
    // Lien navigateur ↔ state (revue M2) : seul le navigateur qui a demandé l'URL peut terminer le flux.
    reply?.setCookie(OAUTH_COOKIE, `${provider}:${state}`, stateCookieOptions());
    const base = provider === 'google' ? GOOGLE_AUTH_URL : 'https://appleid.apple.com/auth/authorize';
    const clientId = provider === 'google' ? (process.env.GOOGLE_CLIENT_ID ?? 'mock-google-client') : (process.env.APPLE_CLIENT_ID ?? 'mock-apple-client');
    const url =
        `${base}?client_id=${encodeURIComponent(clientId)}` +
        `&redirect_uri=${encodeURIComponent(oauthRedirectUri(provider))}` +
        `&response_type=code&scope=${encodeURIComponent(provider === 'google' ? 'openid email profile' : 'name email')}` +
        `&state=${state}&nonce=${nonce}&code_challenge=${challenge}&code_challenge_method=S256`;
    return { url, state };
}

export async function consumeOAuthState(provider: OAuthProvider, state: string): Promise<{ nonce: string; verifier: string } | null> {
    const prisma = getPrisma();
    const challenge = await prisma.otpChallenge.findFirst({
        where: { purpose: `oauth_state:${provider}`, targetHash: `oauth:${provider}:${state}`, consumedAt: null },
    });
    if (!challenge || challenge.expiresAt.getTime() <= Date.now()) return null;
    // Consommation atomique : 2 callbacks concurrents avec le même state → 1 seul gagne.
    const consumed = await prisma.otpChallenge.updateMany({
        where: { id: challenge.id, consumedAt: null },
        data: { consumedAt: new Date() },
    });
    if (consumed.count === 0) return null;
    const [, nonce, verifier] = (challenge.targetEncrypted ?? '').split(':');
    if (!nonce || !verifier) return null;
    return { nonce, verifier };
}

async function exchangeGoogle(code: string, intent: { nonce: string; verifier: string }): Promise<OAuthProfile | null> {
    const clientId = process.env.GOOGLE_CLIENT_ID ?? '';
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET ?? '';
    if (!clientId || !clientSecret) return null;
    const t = getTransport();
    try {
        const res = await t.fetch(GOOGLE_TOKEN_URL, {
            method: 'POST',
            headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
            body: new URLSearchParams({
                code,
                client_id: clientId,
                client_secret: clientSecret,
                redirect_uri: oauthRedirectUri('google'),
                grant_type: 'authorization_code',
                code_verifier: intent.verifier,
            }).toString(),
            signal: AbortSignal.timeout(5000),
        });
        if (!res.ok) return null;
        const body = (await res.json()) as { id_token?: unknown };
        if (typeof body.id_token !== 'string') return null;
        const { payload } = await jwtVerify(body.id_token, t.googleJwks, {
            issuer: GOOGLE_ISSUERS,
            audience: clientId,
            algorithms: ['RS256'],
            requiredClaims: ['exp', 'iat', 'sub'],
            clockTolerance: 30,
        });
        if (payload.nonce !== intent.nonce) return null;
        if (typeof payload.sub !== 'string' || typeof payload.email !== 'string') return null;
        const verified = payload.email_verified === true || payload.email_verified === 'true';
        return { sub: payload.sub, email: payload.email, emailVerified: verified };
    } catch {
        // Jamais de détail (jeton, réponse fournisseur) dans les logs ni la réponse.
        return null;
    }
}

export async function exchangeCode(provider: OAuthProvider, code: string, intent: { nonce: string; verifier: string }): Promise<OAuthProfile | null> {
    if (oauthMockEnabled()) {
        const profile = mockCodes.get(code) ?? null;
        mockCodes.delete(code);
        return profile;
    }
    if (provider === 'google') return exchangeGoogle(code, intent);
    return null;
}

export type OAuthProofFailure = { status: number; code: string; message: string };

/**
 * Vérifie une preuve OAuth (code + state) pour N'IMPORTE QUEL flux : fournisseur configuré, cookie signé
 * correspondant au state, state à usage unique non expiré, échange du code (PKCE + nonce).
 */
export async function verifyOAuthProof(
    req: FastifyRequest,
    reply: FastifyReply,
    provider: OAuthProvider,
    code: string,
    state: string,
): Promise<OAuthProfile | OAuthProofFailure> {
    if (!oauthConfigured(provider)) {
        return { status: 503, code: 'OAUTH_PROVIDER_NOT_CONFIGURED', message: 'Ce moyen de connexion n’est pas disponible pour le moment.' };
    }
    const raw = (req.cookies as Record<string, string | undefined>)[OAUTH_COOKIE];
    const unsigned = raw ? req.unsignCookie(raw) : null;
    reply.clearCookie(OAUTH_COOKIE, { path: '/api/auth' });
    if (!unsigned?.valid || unsigned.value !== `${provider}:${state}`) {
        return { status: 400, code: 'OAUTH_STATE_INVALID', message: 'Session de connexion expirée. Recommence.' };
    }
    const intent = await consumeOAuthState(provider, state);
    if (!intent) {
        return { status: 400, code: 'OAUTH_STATE_INVALID', message: 'Session de connexion expirée. Recommence.' };
    }
    const profile = await exchangeCode(provider, code, intent);
    if (!profile) {
        return { status: 502, code: 'PROVIDER_ERROR', message: 'Échec de vérification. Réessaie.' };
    }
    return profile;
}

export async function findOrCreateOAuthUser(
    provider: OAuthProvider,
    profile: OAuthProfile,
): Promise<{ userId: string; created: boolean; conflict?: { suggestedAction: string } }> {
    const prisma = getPrisma();
    const email = normalizeEmail(profile.email);
    const providerSub = profile.sub;
    const linked = await prisma.identity.findUnique({
        where: { provider_providerSub: { provider, providerSub } },
        select: { userId: true },
    });
    if (linked) {
        await prisma.identity.update({ where: { provider_providerSub: { provider, providerSub } }, data: { lastUsedAt: new Date() } });
        return { userId: linked.userId, created: false };
    }
    // Email vérifié par le fournisseur = preuve fraîche : fusion (un compte non vérifié est repris, revue E1).
    const owner = profile.isRelay ? null : await claimVerifiedEmail(email);
    if (owner) {
        await prisma.identity.create({
            data: { userId: owner.id, provider, providerSub, emailLower: null, emailVerifiedAt: new Date() },
        });
        return { userId: owner.id, created: false };
    }
    // Pseudo aléatoire : jamais dérivé de l'adresse (souvent prénom.nom).
    const pseudo = await ensureUniquePseudo(randomPseudoBase());
    const user = await prisma.user.create({ data: { email: profile.isRelay ? null : email, pseudo, rankingPublic: false }, select: { id: true } });
    await prisma.identity.create({
        data: {
            userId: user.id,
            provider,
            providerSub,
            emailLower: profile.isRelay ? null : email,
            emailVerifiedAt: new Date(),
        },
    });
    return { userId: user.id, created: true };
}
