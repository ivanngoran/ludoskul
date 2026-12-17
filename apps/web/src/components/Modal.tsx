import { useEffect, useId, useRef, type ReactNode } from 'react';

export interface ModalProps {
    open: boolean;
    title: string;
    onClose: () => void;
    children: ReactNode;
    /** En jeu : pas de piège à focus clavier, fermeture au pointeur uniquement. */
    inGame?: boolean;
}

/** Boîte de dialogue accessible (role=dialog, focus initial, Échap pour fermer hors jeu). */
export function Modal({ open, title, onClose, children, inGame = false }: ModalProps) {
    const id = useId();
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open || inGame) return;
        const prev = document.activeElement as HTMLElement | null;
        const el = ref.current;
        const first = el?.querySelector<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
        first?.focus();
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
            if (e.key !== 'Tab' || !el) return;
            const items = [...el.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter((x) => !x.hasAttribute('disabled'));
            if (!items.length) return;
            const f = items[0] as HTMLElement;
            const l = items[items.length - 1] as HTMLElement;
            if (e.shiftKey && document.activeElement === f) {
                e.preventDefault();
                l.focus();
            } else if (!e.shiftKey && document.activeElement === l) {
                e.preventDefault();
                f.focus();
            }
        };
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('keydown', onKey);
            prev?.focus?.();
        };
    }, [open, inGame, onClose]);

    if (!open) return null;
    return (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/50 p-3 sm:items-center" onClick={onClose}>
            <div
                ref={ref}
                role="dialog"
                aria-modal="true"
                aria-labelledby={id}
                className="anim-pop-in card max-h-[90vh] w-full max-w-md overflow-y-auto p-5"
                onClick={(e) => e.stopPropagation()}
            >
                <h2 id={id} className="mb-3 text-2xl font-black">
                    {title}
                </h2>
                {children}
            </div>
        </div>
    );
}
