export interface ProgressBarProps {
    value: number;
    max: number;
    label: string;
    /** Couleur CSS du remplissage. Défaut : couleur primaire du thème. */
    color?: string;
    height?: number;
}

/** Barre de progression accessible (XP, niveaux, scores). */
export function ProgressBar({ value, max, label, color, height = 14 }: ProgressBarProps) {
    const safeMax = max > 0 ? max : 1;
    const pct = Math.max(0, Math.min(100, (value / safeMax) * 100));
    return (
        <div
            role="progressbar"
            aria-label={label}
            aria-valuemin={0}
            aria-valuemax={safeMax}
            aria-valuenow={Math.max(0, Math.min(value, safeMax))}
            className="w-full overflow-hidden rounded-full border-2 border-border bg-surface-2"
            style={{ height }}
        >
            <div
                className="h-full rounded-full transition-[width] duration-500"
                style={{ width: `${pct}%`, background: color ?? 'var(--c-primary)' }}
            />
        </div>
    );
}

export interface HeartsProps {
    lives: number;
    max?: number;
}

/** Vies arcade : ❤ pleins + ♡ vides, toujours doublé d'un texte (pas couleur seule). */
export function Hearts({ lives, max = 3 }: HeartsProps) {
    const safe = Math.max(0, Math.min(max, lives));
    return (
        <span role="img" aria-label={`${safe} vie${safe > 1 ? 's' : ''} sur ${max}`} className="inline-flex gap-0.5 text-2xl leading-none">
            {Array.from({ length: max }, (_, i) => (
                <span key={i} aria-hidden="true" className={i < safe ? '' : 'opacity-40 grayscale'}>
                    {i < safe ? '❤️' : '🤍'}
                </span>
            ))}
        </span>
    );
}
