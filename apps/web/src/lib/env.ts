/** Base de l'API : VITE_API_URL en production, même origine par défaut (proxy Vite en dev). */
export const API_BASE: string = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '');

/** Base socket.io : VITE_WS_URL, sinon l'API, sinon la même origine. */
export function wsBase(): string {
    const ws = (import.meta.env.VITE_WS_URL ?? '').replace(/\/+$/, '');
    if (ws) return ws;
    if (API_BASE) return API_BASE;
    return typeof window !== 'undefined' ? window.location.origin : '';
}
