import { useToasts } from '../stores/toastStore.js';

const TONES = {
    info: 'bg-surface text-ink border-border',
    success: 'bg-success text-success-ink border-success',
    error: 'bg-danger text-danger-ink border-danger',
} as const;

/** Notifications (aria-live polite) : erreurs réseau, synchronisation, badges… */
export function Toaster() {
    const toasts = useToasts((s) => s.toasts);
    const dismiss = useToasts((s) => s.dismiss);
    return (
        <div aria-live="polite" role="status" className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex flex-col items-center gap-2 px-4 sm:bottom-6">
            {toasts.map((t) => (
                <div key={t.id} className={`anim-pop-in pointer-events-auto flex max-w-md items-center gap-3 rounded-2xl border-2 px-4 py-3 font-bold shadow-card ${TONES[t.tone]}`}>
                    <span>{t.text}</span>
                    <button type="button" onClick={() => dismiss(t.id)} className="ml-auto min-h-[32px] min-w-[32px] rounded-full text-lg" aria-label="Fermer la notification">
                        ✕
                    </button>
                </div>
            ))}
        </div>
    );
}
