import { timerColor } from './styles.js';

export interface TimerRingProps {
    /** Fraction restante 0-1. */
    progress: number;
    /** Secondes restantes (affichage). */
    secondsLeft: number;
    /** `strict` (arcade, vert → rouge) ou `indicative` (entraînement, gris-bleu, jamais punitif). */
    variant?: 'strict' | 'indicative';
    size?: number;
    paused?: boolean;
}

/** Anneau de temps SVG (04) : pas de clignotement, pas de son stressant. */
export function TimerRing({ progress, secondsLeft, variant = 'strict', size = 64, paused = false }: TimerRingProps) {
    const pct = Math.max(0, Math.min(1, progress));
    const r = 26;
    const c = 2 * Math.PI * r;
    const secs = Math.max(0, Math.ceil(secondsLeft));
    const label = paused
        ? 'Chrono en pause'
        : variant === 'indicative'
          ? `Repère de temps : ${secs} seconde${secs > 1 ? 's' : ''}`
          : `Temps restant : ${secs} seconde${secs > 1 ? 's' : ''}`;
    return (
        <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label={label}>
            <title>{label}</title>
            <circle cx="32" cy="32" r={r} fill="none" stroke="#cbd5e1" strokeWidth="8" />
            <circle
                cx="32"
                cy="32"
                r={r}
                fill="none"
                stroke={timerColor(pct, variant)}
                strokeWidth="8"
                strokeDasharray={c}
                strokeDashoffset={c * (1 - pct)}
                strokeLinecap="round"
                transform="rotate(-90 32 32)"
            />
            <text x="32" y="38" textAnchor="middle" fontSize="18" fontWeight="800" fill="currentColor">
                {paused ? '⏸' : secs}
            </text>
        </svg>
    );
}
