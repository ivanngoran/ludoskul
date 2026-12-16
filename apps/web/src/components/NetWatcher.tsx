import { useEffect } from 'react';
import { API_BASE } from '../lib/env.js';
import { useAuth } from '../stores/authStore.js';
import { useNetStore } from '../stores/netStore.js';
import { useSync } from '../stores/syncStore.js';
import { toast } from '../stores/toastStore.js';

/** Surveille la connexion : relance une sonde /health quand le serveur est injoignable et resynchronise au retour (FE-1.3). */
export function NetWatcher() {
    const reachable = useNetStore((s) => s.apiReachable && s.browserOnline);
    const user = useAuth((s) => s.user);

    useEffect(() => {
        const on = () => useNetStore.getState().setBrowserOnline(true);
        const off = () => useNetStore.getState().setBrowserOnline(false);
        window.addEventListener('online', on);
        window.addEventListener('offline', off);
        return () => {
            window.removeEventListener('online', on);
            window.removeEventListener('offline', off);
        };
    }, []);

    useEffect(() => {
        if (reachable) return;
        let stopped = false;
        const probe = async () => {
            try {
                const res = await fetch(`${API_BASE}/health`, { credentials: 'include', headers: { 'X-Ludoskul-CSRF': '1' } });
                if (!stopped && res.ok) {
                    useNetStore.getState().setApiReachable(true);
                    toast('De retour en ligne ✨', 'success');
                }
            } catch {
                // Toujours hors ligne.
            }
        };
        const id = window.setInterval(probe, 15_000);
        return () => {
            stopped = true;
            window.clearInterval(id);
        };
    }, [reachable]);

    useEffect(() => {
        if (reachable && user && !user.guest) void useSync.getState().resync();
    }, [reachable, user]);

    return null;
}
