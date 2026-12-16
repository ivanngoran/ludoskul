/** Petits utilitaires du parcours de connexion (redirections sûres, intention OAuth). */
const OAUTH_KEY = 'ludo:oauth';

export type OAuthIntent = 'login' | 'upgrade' | 'link';

export interface PendingOAuth {
    intent: OAuthIntent;
    next: string;
    provider: string;
    at: number;
}

/** N'accepte qu'un chemin interne (« /… », jamais « //hote » ni URL absolue). */
export function safeNext(next: string | null | undefined, fallback = '/play'): string {
    if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return fallback;
    return next;
}

export function saveOAuthIntent(p: Omit<PendingOAuth, 'at'>): void {
    try {
        sessionStorage.setItem(OAUTH_KEY, JSON.stringify({ ...p, at: Date.now() }));
    } catch {
        // Stockage indisponible (navigation privée) : on retombera sur « login ».
    }
}

/** Lit puis efface l'intention (valable 15 min). */
export function takeOAuthIntent(): PendingOAuth | null {
    try {
        const raw = sessionStorage.getItem(OAUTH_KEY);
        sessionStorage.removeItem(OAUTH_KEY);
        if (!raw) return null;
        const p = JSON.parse(raw) as PendingOAuth;
        if (Date.now() - p.at > 15 * 60_000) return null;
        return { ...p, next: safeNext(p.next) };
    } catch {
        return null;
    }
}

/** URL de redirection fournie par l'API : https uniquement (pas de javascript:, data:…). */
export function isSafeExternalUrl(url: string): boolean {
    try {
        const u = new URL(url);
        return u.protocol === 'https:' || (u.protocol === 'http:' && (u.hostname === 'localhost' || u.hostname === '127.0.0.1'));
    } catch {
        return false;
    }
}
