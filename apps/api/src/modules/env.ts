/**
 * Environnement d'exécution (revue sécurité C1, 10-§2).
 *
 * - `NODE_ENV` est OBLIGATOIRE au démarrage du serveur : `production`, `development` ou `test`.
 *   Une image lancée sans NODE_ENV ne doit jamais se comporter comme un environnement de dev.
 * - Les codes OTP / liens magiques ne sont renvoyés dans la réponse (`debug`) qu'en `test`,
 *   ou en `development` avec l'interrupteur explicite `LUDOSKUL_DEV_MOCKS=1`.
 * - Le mock OAuth (codes pré-enregistrés) n'existe qu'en `test` avec `OAUTH_MOCK=1`,
 *   ou en `development` avec `LUDOSKUL_DEV_MOCKS=1`.
 * - `LUDOSKUL_DEV_MOCKS=1` ou `OAUTH_MOCK=1` en production → refus de démarrer.
 */

export type RuntimeEnv = 'production' | 'development' | 'test';

const KNOWN: readonly RuntimeEnv[] = ['production', 'development', 'test'];

export function runtimeEnv(env: NodeJS.ProcessEnv = process.env): RuntimeEnv | null {
    const v = env.NODE_ENV;
    return (KNOWN as readonly string[]).includes(v ?? '') ? (v as RuntimeEnv) : null;
}

export function isProduction(env: NodeJS.ProcessEnv = process.env): boolean {
    return env.NODE_ENV === 'production';
}

export function isTestEnv(env: NodeJS.ProcessEnv = process.env): boolean {
    return env.NODE_ENV === 'test';
}

/** Mocks de développement local explicites (jamais en production, jamais implicites). */
export function devMocksEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
    return env.NODE_ENV === 'development' && env.LUDOSKUL_DEV_MOCKS === '1';
}

/** Le code OTP / jeton magique peut-il être renvoyé dans la réponse (`debug`) ? */
export function exposeOtpDebug(env: NodeJS.ProcessEnv = process.env): boolean {
    return isTestEnv(env) || devMocksEnabled(env);
}

/** Mock OAuth (codes pré-enregistrés, aucun appel réseau). */
export function oauthMockEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
    return (isTestEnv(env) && env.OAUTH_MOCK === '1') || devMocksEnabled(env);
}

/** Refuse de démarrer sans NODE_ENV explicite, ou avec des mocks en production. */
export function assertRuntimeEnv(env: NodeJS.ProcessEnv = process.env): RuntimeEnv {
    const current = runtimeEnv(env);
    if (!current) {
        throw new Error('NODE_ENV requis : production, development ou test (revue sécurité C1).');
    }
    if (current === 'production' && (env.LUDOSKUL_DEV_MOCKS === '1' || env.OAUTH_MOCK === '1')) {
        throw new Error('LUDOSKUL_DEV_MOCKS / OAUTH_MOCK interdits en production.');
    }
    return current;
}
