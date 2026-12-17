import { MAX_LEVEL } from '@ludoskul/shared/catalog';

export interface LevelPickerProps {
    current: number;
    onPick: (level: number) => void;
    /** En jeu : pointeur seul ; sur la fiche exercice : clavier autorisé. */
    inGame?: boolean;
    accuracyByLevel?: Partial<Record<number, number>>;
}

/** Grille 1-15 (FE-3.3), niveau courant surligné. */
export function LevelPicker({ current, onPick, inGame = false, accuracyByLevel }: LevelPickerProps) {
    return (
        <div className="grid grid-cols-5 gap-2" role="group" aria-label="Choisir un niveau">
            {Array.from({ length: MAX_LEVEL }, (_, i) => i + 1).map((lvl) => {
                const acc = accuracyByLevel?.[lvl];
                const active = lvl === current;
                return (
                    <button
                        key={lvl}
                        type="button"
                        tabIndex={inGame ? -1 : undefined}
                        aria-pressed={active}
                        aria-label={`Niveau ${lvl}${acc !== undefined ? `, précision ${Math.round(acc)} %` : ''}`}
                        onMouseDown={inGame ? (e) => e.preventDefault() : undefined}
                        onClick={(e) => {
                            if (inGame && e.detail === 0) return;
                            onPick(lvl);
                        }}
                        className={`flex min-h-[56px] flex-col items-center justify-center rounded-2xl border-2 text-xl font-black touch-manipulation ${
                            active ? 'border-primary bg-primary text-primary-ink' : 'border-border bg-surface text-ink'
                        }`}
                    >
                        {lvl}
                        {acc !== undefined ? <span className="text-xs font-bold">{Math.round(acc)} %</span> : null}
                    </button>
                );
            })}
        </div>
    );
}
