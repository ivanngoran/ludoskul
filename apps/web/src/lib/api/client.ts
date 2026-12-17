import { API_BASE } from '../env.js';
import { frMessage } from '../errors.js';
import { useNetStore } from '../../stores/netStore.js';

/**
 * Client HTTP unique (FE-1.1) :
 * - `credentials: 'include'` (cookie refresh HttpOnly) + en-tête `X-Ludoskul-CSRF: 1` sur chaque requête ;
 * - jeton d'accès en mémoire uniquement (jamais localStorage) ;
 * - 401 → `POST /api/auth/refresh` (une seule requête partagée) puis rejeu une fois ;
 * - erreurs `{error:{code,message}}` → `ApiError` avec message FR ;
 * - serveur injoignable → `ApiError` code `NETWORK` + bascule « Hors ligne ».
 */

export class ApiError extends Error {
    readonly status: number;
    readonly code: string;
    readonly details: unknown;
    readonly serverMessage: string | undefined;

    constructor(status: number, code: string, message: string, details?: unknown, serverMessage?: string) {
        super(message);
        this.name = 'ApiError';
        this.status = status;
        this.code = code;
        this.details = details;
        this.serverMessage = serverMessage;
    }

    get isNetwork(): boolean {
        return this.code === 'NETWORK';
    }
}

export function isApiError(e: unknown): e is ApiError {
    return e instanceof ApiError;
}

export function errorMessage(e: unknown): string {
    if (isApiError(e)) return e.message;
    return 'Oups, quelque chose n’a pas marché. Réessaie.';
}

let accessToken: string | null = null;
let refreshInFlight: Promise<string | null> | null = null;
let authLostHandler: (() => void) | null = null;

export function setAccessToken(token: string | null): void {
    accessToken = token;
}

export function getAccessToken(): string | null {
    return accessToken;
}

/** Appelé quand le refresh échoue (session expirée) : l'app renvoie vers /login. */
export function onAuthLost(handler: (() => void) | null): void {
    authLostHandler = handler;
}

export type Query = Record<string, string | number | boolean | undefined | null>;

export interface RequestOptions {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    body?: unknown;
    query?: Query;
    /** Rejouer après refresh sur 401 (défaut : oui). */
    retryOn401?: boolean;
    signal?: AbortSignal;
}

export function buildUrl(path: string, query?: Query): string {
    let url = `${API_BASE}${path}`;
    if (query) {
        const params = new URLSearchParams();
        for (const [k, v] of Object.entries(query)) {
            if (v !== undefined && v !== null) params.set(k, String(v));
        }
        const qs = params.toString();
        if (qs) url += `${url.includes('?') ? '&' : '?'}${qs}`;
    }
    return url;
}

function requestId(): string {
    const c = globalThis.crypto;
    if (c && typeof c.randomUUID === 'function') return c.randomUUID();
    return `req-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function baseHeaders(hasBody: boolean): Record<string, string> {
    const h: Record<string, string> = {
        Accept: 'application/json',
        'X-Ludoskul-CSRF': '1',
        'X-Request-Id': requestId(),
    };
    if (hasBody) h['Content-Type'] = 'application/json';
    if (accessToken) h.Authorization = `Bearer ${accessToken}`;
    return h;
}

const UNREACHABLE = new Set([502, 503, 504]);

/**
 * 502/504 (ou 503 sans erreur applicative) = serveur injoignable. Un 503 métier de l'API
 * (ex. `EXERCISE_UNAVAILABLE`) prouve au contraire que le serveur répond : on ne bascule pas « Hors ligne ».
 */
async function reachableFrom(res: Response): Promise<boolean> {
    if (!UNREACHABLE.has(res.status)) return true;
    if (res.status !== 503) return false;
    const body = (await res
        .clone()
        .json()
        .catch(() => null)) as ErrorBody | null;
    const code = body?.error?.code;
    return typeof code === 'string' && code !== 'MAINTENANCE' && code !== 'NETWORK';
}

async function rawFetch(url: string, init: RequestInit): Promise<Response> {
    try {
        const res = await fetch(url, init);
        useNetStore.getState().setApiReachable(await reachableFrom(res));
        return res;
    } catch (e) {
        if (init.signal?.aborted) throw e;
        useNetStore.getState().setApiReachable(false);
        throw new ApiError(0, 'NETWORK', frMessage('NETWORK', 0));
    }
}

interface ErrorBody {
    error?: { code?: string; message?: string; details?: unknown };
}

async function toApiError(res: Response): Promise<ApiError> {
    const body = await res.json().then(
        (b: unknown) => b as ErrorBody | null,
        () => null,
    );
    const code = body?.error?.code ?? (res.status === 429 ? 'RATE_LIMITED' : UNREACHABLE.has(res.status) ? 'NETWORK' : `HTTP_${res.status}`);
    const serverMessage = body?.error?.message;
    return new ApiError(res.status, code, frMessage(code, res.status, serverMessage), body?.error?.details, serverMessage);
}

/** Renouvelle le jeton d'accès via le cookie refresh. Une seule requête à la fois (les 401 simultanés attendent la même). */
export function refreshAccessToken(): Promise<string | null> {
    if (refreshInFlight) return refreshInFlight;
    refreshInFlight = (async () => {
        try {
            const res = await rawFetch(buildUrl('/api/auth/refresh'), {
                method: 'POST',
                credentials: 'include',
                headers: { Accept: 'application/json', 'X-Ludoskul-CSRF': '1', 'X-Request-Id': requestId() },
            });
            if (!res.ok) {
                accessToken = null;
                return null;
            }
            const data = (await res.json()) as { accessToken?: string };
            accessToken = data.accessToken ?? null;
            return accessToken;
        } catch (e) {
            if (e instanceof ApiError && e.isNetwork) throw e;
            accessToken = null;
            return null;
        } finally {
            refreshInFlight = null;
        }
    })();
    return refreshInFlight;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const { method = 'GET', body, query, retryOn401 = true, signal } = options;
    const hasBody = body !== undefined;
    const res = await rawFetch(buildUrl(path, query), {
        method,
        credentials: 'include',
        headers: baseHeaders(hasBody),
        body: hasBody ? JSON.stringify(body) : undefined,
        signal,
    });

    if (res.status === 401 && retryOn401 && path !== '/api/auth/refresh') {
        const token = await refreshAccessToken();
        if (token) return apiRequest<T>(path, { ...options, retryOn401: false });
        authLostHandler?.();
    }
    if (!res.ok) throw await toApiError(res);
    if (res.status === 204) return undefined as T;
    const text = await res.text();
    return (text ? JSON.parse(text) : undefined) as T;
}

export const api = {
    get: <T>(path: string, query?: Query, signal?: AbortSignal) => apiRequest<T>(path, { query, signal }),
    post: <T>(path: string, body?: unknown) => apiRequest<T>(path, { method: 'POST', body: body ?? {} }),
    put: <T>(path: string, body?: unknown) => apiRequest<T>(path, { method: 'PUT', body: body ?? {} }),
    patch: <T>(path: string, body?: unknown) => apiRequest<T>(path, { method: 'PATCH', body: body ?? {} }),
    del: <T>(path: string, body?: unknown) => apiRequest<T>(path, { method: 'DELETE', body }),
};
