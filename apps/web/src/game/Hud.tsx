import { Hearts } from '@ludoskul/ui';
import { MAX_LEVEL, type SessionMode } from '@ludoskul/shared/catalog';

export interface HudProps {
    mode: SessionMode;
    level: number;
    lives: number;
    score: number;
    streak: number;
    answered: number;
    offline: boolean;
    exerciseName: string;
    onQuit: () => void;
    onPause?: () => void;
    paused?: boolean;
}

/** HUD minimal 48 px (04) : arcade = niveau/vies/score ; entraînement = ♾️, pas de vies. */
export function Hud({ mode, level, lives, score, streak, answered, offline, exerciseName, onQuit, onPause, paused }: HudProps) {
    const arcade = mode === 'ARCADE';
    return (
        <div className="flex min-h-[56px] items-center gap-2 px-2 sm:px-4">
            <button
                type="button"
                tabIndex={-1}
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => e.detail !== 0 && onQuit()}
                aria-label="Quitter la partie"
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-border bg-surface text-xl font-black touch-manipulation"
            >
                ✕
            </button>
            <span
                className={`rounded-full px-3 py-1 text-sm font-black ${arcade ? 'bg-[#facc15] text-[#422006]' : 'bg-[#cbd5e1] text-[#1e293b]'}`}
                title={arcade ? 'Mode Arcade' : 'Mode Entraînement'}
            >
                {arcade ? '🏆' : '🛠️'} <span className="sr-only">{arcade ? 'Arcade' : 'Entraînement'}</span>
                {arcade ? ` Niv ${level}/${MAX_LEVEL}` : ` Niv ${level} ♾️`}
            </span>
            <span className="hidden truncate font-bold text-ink-soft sm:inline">{exerciseName}</span>
            {offline ? (
                <span className="rounded-full border-2 border-warning px-2 py-0.5 text-xs font-black" role="status">
                    📴 Hors ligne
                </span>
            ) : null}
            <div className="ml-auto flex items-center gap-3">
                {arcade ? <Hearts lives={lives} /> : <span className="text-sm font-bold text-ink-soft">Q{answered + 1}</span>}
                {streak >= 2 ? (
                    <span className="font-black" aria-label={`Série de ${streak}`}>
                        🔥{streak}
                    </span>
                ) : null}
                <span className="min-w-[4.5rem] text-right text-lg font-black tabular-nums" aria-label={`Score ${score} points`}>
                    {score.toLocaleString('fr-FR')} {arcade ? 'pts' : '🛠️'}
                </span>
                {onPause ? (
                    <button
                        type="button"
                        tabIndex={-1}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={(e) => e.detail !== 0 && onPause()}
                        aria-label={paused ? 'Reprendre' : 'Pause'}
                        className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-border bg-surface text-xl touch-manipulation"
                    >
                        {paused ? '▶' : '⏸'}
                    </button>
                ) : null}
            </div>
        </div>
    );
}
