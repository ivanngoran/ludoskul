import { useRef, type ReactNode } from 'react';

export type AnswerCardState = 'idle' | 'correct' | 'wrong' | 'reveal' | 'dimmed';
export type PointerKind = 'mouse' | 'touch';

export interface AnswerCardProps {
    /** Contenu visuel (texte, forme SVG, emoji…). */
    children: ReactNode;
    /** Nom accessible (lecteur d'écran informatif en jeu). */
    ariaLabel: string;
    state?: AnswerCardState;
    /** Désactive les appuis (feedback en cours). */
    locked?: boolean;
    /** Appelé au clic/tap uniquement, avec le type de pointeur. Les activations clavier sont ignorées (10-§1). */
    onPress: (pointer: PointerKind) => void;
}

const STATE_CLASSES: Record<AnswerCardState, string> = {
    idle: 'bg-surface text-ink border-border motion-safe:hover:scale-[1.02] hover:border-primary',
    correct: 'bg-success text-success-ink border-success anim-bounce',
    wrong: 'bg-danger text-danger-ink border-danger anim-shake',
    reveal: 'bg-surface text-ink border-success ring-4 ring-success',
    dimmed: 'bg-surface text-ink border-border opacity-60',
};

const MARK: Partial<Record<AnswerCardState, string>> = { correct: '✓', wrong: '✗', reveal: '✓' };

/** Carte réponse de jeu (04) : ≥ 96 px de haut, pointeur seul, `tabindex=-1`. */
export function AnswerCard({ children, ariaLabel, state = 'idle', locked = false, onPress }: AnswerCardProps) {
    const pointer = useRef<PointerKind>('mouse');
    const mark = MARK[state];
    return (
        <button
            type="button"
            tabIndex={-1}
            aria-label={ariaLabel}
            aria-disabled={locked || undefined}
            data-state={state}
            className={`relative flex min-h-[96px] w-full items-center justify-center rounded-3xl border-4 p-3 text-3xl font-extrabold shadow-pop transition-transform duration-150 touch-manipulation select-none cursor-pointer sm:min-h-[112px] sm:text-4xl ${STATE_CLASSES[state]}`}
            onMouseDown={(e) => e.preventDefault()}
            onPointerDown={(e) => {
                pointer.current = e.pointerType === 'mouse' ? 'mouse' : 'touch';
            }}
            onClick={(e) => {
                if (locked || e.detail === 0) return;
                onPress(pointer.current);
            }}
        >
            {mark ? (
                <span aria-hidden="true" className="absolute right-2 top-1 text-2xl">
                    {mark}
                </span>
            ) : null}
            {children}
        </button>
    );
}
