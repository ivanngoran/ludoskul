/**
 * Config centrale API (BE-1.2).
 * Source : docs 08-§7, 08b-§4, 10-§2, 19-§2.
 * Secrets via ENV/vault uniquement, jamais en repo.
 */

function required(name: string, fallback = ''): string {
    return process.env[name] ?? fallback;
}

function parseOrigins(env: NodeJS.ProcessEnv = process.env): string[] {
    const raw = env.CORS_ORIGIN ?? env.FRONT_URL ?? '';
    if (!raw.trim()) {
        if (env.NODE_ENV === 'production') {
            throw new Error('CORS_ORIGIN ou FRONT_URL requis en production (10-§2 : CORS = origine front seule)');
        }
        return ['http://localhost:5173'];
    }
    return raw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
}

export const config = {
    port: Number(process.env.PORT ?? 3001),
    host: process.env.HOST ?? '0.0.0.0',
    databaseUrl: required('DATABASE_URL', ''),
    redisUrl: required('REDIS_URL', ''),
    corsOrigins: parseOrigins(),
    jwtSecret: required('JWT_SECRET', ''),
    jwtRefreshSecret: required('JWT_REFRESH_SECRET', ''),
    frontUrl: required('FRONT_URL', 'http://localhost:5173'),
};

export function isJwtConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
    const jwt = env.JWT_SECRET ?? '';
    const refresh = env.JWT_REFRESH_SECRET ?? '';
    return jwt.length >= 32 && refresh.length >= 32;
}

/**
 * Secret jugé faible (M4) : valeur d'exemple publique (`change-me…`), trop courte,
 * ou trop peu de caractères distincts (ex. « aaaa… », « 1234… » répétés).
 */
export function isWeakSecret(value: string, minLength = 32): boolean {
    if (value.length < minLength) return true;
    if (/change[-_]?me|example|exemple|secret[-_]?here|xxxxxx/i.test(value)) return true;
    return new Set(value).size < 12;
}

/** Clé de chiffrement at-rest : exactement 64 caractères hexadécimaux (32 octets), non triviale. */
export function isValidDataEncKey(value: string): boolean {
    return /^[0-9a-fA-F]{64}$/.test(value) && new Set(value.toLowerCase()).size >= 8;
}

/** `TRUST_PROXY` : nombre de proxys de confiance (ex. `1`), liste d'IP/CIDR, ou `true`. Défaut : aucun. */
export function parseTrustProxy(env: NodeJS.ProcessEnv = process.env): boolean | string[] | ((addr: string, hop: number) => boolean) {
    const raw = (env.TRUST_PROXY ?? '').trim();
    if (!raw || raw === 'false' || raw === '0') return false;
    if (raw === 'true') return true;
    if (/^\d+$/.test(raw)) {
        const hops = Number(raw);
        return (_addr: string, hop: number) => hop < hops;
    }
    return raw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
}

/** Fail-fast prod (10-§2, 19-§2, revue M4) : secrets forts et origine front requis au boot. */
export function assertProdConfig(env: NodeJS.ProcessEnv = process.env): void {
    if (env.NODE_ENV !== 'production') return;
    if (env.LUDOSKUL_DEV_MOCKS === '1' || env.OAUTH_MOCK === '1') {
        throw new Error('LUDOSKUL_DEV_MOCKS / OAUTH_MOCK interdits en production (revue C1)');
    }
    const origins = parseOrigins(env);
    if (origins.length === 0) {
        throw new Error('CORS_ORIGIN ou FRONT_URL requis en production (10-§2)');
    }
    if (!isJwtConfigured(env)) {
        throw new Error('JWT_SECRET et JWT_REFRESH_SECRET ≥32 requis en production (08b-§4)');
    }
    const jwt = env.JWT_SECRET ?? '';
    const refresh = env.JWT_REFRESH_SECRET ?? '';
    if (isWeakSecret(jwt) || isWeakSecret(refresh) || jwt === refresh) {
        throw new Error('JWT_SECRET / JWT_REFRESH_SECRET faibles, valeurs d’exemple ou identiques : interdits en production');
    }
    if (isWeakSecret(env.OTP_PEPPER ?? '')) {
        throw new Error('OTP_PEPPER (≥32 caractères aléatoires) requis en production');
    }
    if (!isValidDataEncKey(env.DATA_ENC_KEY ?? '')) {
        throw new Error('DATA_ENC_KEY (64 caractères hexadécimaux aléatoires) requis en production');
    }
}

/** CSP stricte opposable 10-§2 (domaine ajusté au figement 22-§1). */
export function cspDirectives(): Record<string, string[]> {
    return {
        'default-src': ["'self'"],
        'script-src': ["'self'"],
        'connect-src': ["'self'", 'https://api.ludoskul.app', 'wss://api.ludoskul.app'],
        'img-src': ["'self'", 'data:'],
        'media-src': ["'self'"],
        'frame-ancestors': ["'none'"],
        'base-uri': ["'self'"],
    };
}

/** Rate limits opposables 08-§7 (global). Détail par route en BE-7.1. */
export const rateLimits = {
    globalMax: 100,
    globalWindow: '1 minute',
} as const;
