import { Mascot } from './Mascot.js';

/** Chargement d'écran (squelette joyeux, < 200 ms perçu). */
export function Splash({ text = 'Chargement…' }: { text?: string }) {
    return (
        <div role="status" aria-live="polite" className="flex min-h-[50vh] flex-col items-center justify-center gap-3 p-6">
            <Mascot mood="think" size={96} className="anim-float" />
            <p className="text-lg font-bold text-ink-soft">{text}</p>
        </div>
    );
}

export function SkeletonGrid({ count = 6 }: { count?: number }) {
    return (
        <div aria-hidden="true" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {Array.from({ length: count }, (_, i) => (
                <div key={i} className="skeleton h-36" />
            ))}
        </div>
    );
}
