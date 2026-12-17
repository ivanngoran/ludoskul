import type { ExerciseHelp } from '@ludoskul/shared/catalog';
import { ReadAloud } from './ReadAloud.js';
import type { SpeechLang } from '../lib/speech.js';

/** Aide hors chrono (FE-3.3) : règle, exemples, astuce, lecture à voix haute. */
export function HelpPanel({ help, lang = 'fr-FR', inGame = false }: { help: ExerciseHelp | null; lang?: SpeechLang; inGame?: boolean }) {
    if (!help) {
        return <p className="text-lg text-ink-soft">L’aide de cet exercice arrive bientôt. Lis bien la question et prends ton temps !</p>;
    }
    const all = [help.rule, ...help.examples, help.tip ?? ''].filter(Boolean).join('. ');
    return (
        <div className="space-y-3">
            <div className="flex items-start gap-3">
                <p className="flex-1 text-lg font-bold">{help.rule}</p>
                <ReadAloud text={all} lang={lang === 'en-US' ? 'fr-FR' : lang} inGame={inGame} />
            </div>
            {help.examples.length ? (
                <ul className="space-y-2">
                    {help.examples.map((ex) => (
                        <li key={ex} className="rounded-2xl bg-surface-2 px-4 py-2 text-lg">
                            <span aria-hidden="true">✏️ </span>
                            {ex}
                        </li>
                    ))}
                </ul>
            ) : null}
            {help.tip ? (
                <p className="rounded-2xl border-2 border-accent px-4 py-2 text-lg">
                    <span aria-hidden="true">💡 </span>
                    <strong>Astuce :</strong> {help.tip}
                </p>
            ) : null}
        </div>
    );
}
