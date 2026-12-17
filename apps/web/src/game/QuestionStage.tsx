import { AnswerCard, TimerRing, type AnswerCardState } from '@ludoskul/ui';
import type { InputMode } from '@ludoskul/shared/catalog';
import { AssetView, OptionContent } from '../components/assets/AssetView.js';
import { optionAriaLabel } from '../components/assets/helpers.js';
import { ReadAloud } from '../components/ReadAloud.js';
import type { SpeechLang } from '../lib/speech.js';
import type { GameQuestion } from './backend.js';
import type { Feedback } from './gameStore.js';

export interface QuestionStageProps {
    question: GameQuestion;
    arcade: boolean;
    feedback: Feedback | null;
    locked: boolean;
    progress: number;
    secondsLeft: number;
    overtime: boolean;
    paused: boolean;
    lang: SpeechLang;
    onAnswer: (value: string, pointer: InputMode) => void;
}

function promptSize(text: string): string {
    if (text.length <= 18) return 'text-4xl sm:text-5xl md:text-6xl';
    if (text.length <= 48) return 'text-3xl sm:text-4xl';
    if (text.length <= 90) return 'text-2xl sm:text-3xl';
    return 'text-xl sm:text-2xl';
}

function cardState(value: string, fb: Feedback | null): AnswerCardState {
    if (!fb) return 'idle';
    if (fb.chosen === value) return fb.correct ? 'correct' : 'wrong';
    if (!fb.correct && fb.correctAnswer === value) return 'reveal';
    return 'dimmed';
}

/** Question + illustration + 4 grosses cartes (pointeur seul) + anneau de temps. */
export function QuestionStage({ question, arcade, feedback, locked, progress, secondsLeft, overtime, paused, lang, onAnswer }: QuestionStageProps) {
    return (
        <div className="anim-pop-in flex flex-col gap-3" key={question.hash}>
            <div className="flex items-center justify-center gap-3">
                <h1 className={`text-center font-black leading-tight ${promptSize(question.prompt)}`} aria-live="polite">
                    {question.prompt}
                </h1>
                <ReadAloud text={question.prompt} lang={lang} inGame maxPlays={arcade ? 2 : Infinity} resetKey={question.hash} />
            </div>
            {question.asset ? (
                <div className="mx-auto w-full max-w-sm" style={{ maxHeight: 230 }}>
                    <AssetView asset={question.asset} />
                </div>
            ) : null}
            <div className="flex items-center justify-center gap-2">
                <TimerRing progress={progress} secondsLeft={secondsLeft} variant={arcade ? 'strict' : 'indicative'} paused={paused} />
                {!arcade && overtime ? (
                    <span className="rounded-full bg-surface-2 px-3 py-1 font-bold" role="status">
                        Prends ton temps 🐢
                    </span>
                ) : null}
            </div>
            <div className="grid grid-cols-2 gap-3 md:gap-4" role="group" aria-label="Propositions">
                {question.options.map((opt, i) => (
                    <AnswerCard
                        key={`${question.hash}-${opt}`}
                        ariaLabel={optionAriaLabel(question.optionsKind, opt, i)}
                        state={cardState(opt, feedback)}
                        locked={locked}
                        onPress={(pointer) => onAnswer(opt, pointer)}
                    >
                        <OptionContent kind={question.optionsKind} value={opt} />
                    </AnswerCard>
                ))}
            </div>
        </div>
    );
}
