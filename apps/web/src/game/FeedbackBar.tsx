import { Button } from '@ludoskul/ui';
import type { Feedback } from './gameStore.js';

const CHEERS = ['Bravo !', 'Bien joué !', 'Super !', 'Génial !', 'Tu progresses !', 'Excellent !'];

export interface FeedbackBarProps {
    feedback: Feedback;
    arcade: boolean;
    index: number;
    onContinue: () => void;
    onHelp?: () => void;
}

/** Feedback pédagogique court (07-§7) : jamais « Faux », toujours la correction + l'explication. */
export function FeedbackBar({ feedback, arcade, index, onContinue, onHelp }: FeedbackBarProps) {
    const { correct, timedOut, correctAnswer, explanation, tip, points, fast } = feedback;
    const note = explanation ?? tip;
    const title = correct ? CHEERS[index % CHEERS.length] : timedOut ? 'Temps écoulé !' : 'Presque !';
    return (
        <div
            role="status"
            aria-live="polite"
            className={`anim-pop-in relative mt-2 rounded-3xl border-4 p-4 ${correct ? 'border-success bg-surface' : 'border-danger bg-surface'}`}
        >
            {correct && points > 0 ? (
                <span aria-hidden="true" className="anim-fly pointer-events-none absolute -top-6 right-6 text-3xl font-black text-success">
                    +{points}
                </span>
            ) : null}
            <p className="text-2xl font-black">
                <span aria-hidden="true">{correct ? '✅ ' : timedOut ? '⏰ ' : '💡 '}</span>
                {title}
                {fast && correct ? <span className="ml-2 rounded-full bg-[#facc15] px-2 text-lg text-[#422006]">⚡ Rapide !</span> : null}
            </p>
            {!correct && correctAnswer ? (
                <p className="mt-1 text-xl">
                    La réponse est <strong className="rounded-lg bg-success px-2 text-success-ink">{correctAnswer}</strong>
                </p>
            ) : null}
            {note ? <p className="mt-1 text-lg text-ink-soft">{note}</p> : null}
            {!correct ? (
                <div className="mt-3 flex flex-wrap gap-2">
                    {!arcade && onHelp ? (
                        <Button inGame variant="secondary" onClick={onHelp}>
                            📘 Voir l’aide
                        </Button>
                    ) : null}
                    <Button inGame onClick={onContinue}>
                        Continuer ▶
                    </Button>
                </div>
            ) : null}
        </div>
    );
}
