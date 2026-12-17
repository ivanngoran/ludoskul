import { useLocation } from 'react-router';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { Button } from '@ludoskul/ui';
import { isOnline } from '../stores/netStore.js';
import { toast } from '../stores/toastStore.js';
import { isInGame, UPDATE_CHECK_MS } from './updates.js';

/**
 * Service worker (FE-7.1) : enregistrement, message « prêt hors ligne » et invite de mise à jour.
 * La nouvelle version ne s'active que sur « Mettre à jour » (jamais de rechargement surprise en pleine partie).
 */
export function PwaUpdatePrompt() {
    const { pathname } = useLocation();
    const {
        needRefresh: [needRefresh, setNeedRefresh],
        updateServiceWorker,
    } = useRegisterSW({
        onRegisteredSW(_url, registration) {
            if (!registration) return;
            window.setInterval(() => {
                if (isOnline() && !registration.installing) void registration.update().catch(() => undefined);
            }, UPDATE_CHECK_MS);
        },
        onOfflineReady() {
            toast('Ludoskul marche aussi sans internet ✨', 'success');
        },
    });

    if (!needRefresh || isInGame(pathname)) return null;
    return (
        <div role="status" aria-live="polite" className="fixed inset-x-0 bottom-20 z-40 flex justify-center px-4 sm:bottom-6">
            <div className="card flex max-w-md flex-wrap items-center gap-3 p-3 shadow-card">
                <p className="flex-1 font-bold">
                    <span aria-hidden="true">🎁 </span>Une nouvelle version de Ludoskul est prête.
                </p>
                <div className="flex gap-2">
                    <Button size="sm" onClick={() => void updateServiceWorker(true)}>
                        Mettre à jour
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setNeedRefresh(false)}>
                        Plus tard
                    </Button>
                </div>
            </div>
        </div>
    );
}
