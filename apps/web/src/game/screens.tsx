import type { ReactNode } from 'react';
import { Button } from '@ludoskul/ui';
import { Mascot, type MascotMood } from '../components/Mascot.js';
import { badgeDef } from '../data/badges.js';
import type { ActiveSession, CompleteResponse } from '../lib/api/types.js';
import { formatDuration } from '../lib/format.js';
import type { TrainingResult } from './backend.js';
import type { LevelStats } from './gameStore.js';

function Panel({ mood, title, children }: { mood: MascotMood; title: string; children: ReactNode }) {
    return (
        <section className="anim-pop-in mx-auto flex max-w-xl flex-col items-center gap-3 py-4 text-center">
            <Mascot mood={mood} size={130} />
            <h1 className="text-3xl font-black sm:text-4xl">{title}</h1>
            {children}
        </section>
    );
}

function Stat({ label, value }: { label: string; value: string }) {
    return (
        <div className="rounded-2xl border-2 border-border bg-surface px-3 py-2">
            <div className="text-sm font-bold text-ink-soft">{label}</div>
            <div className="text-2xl font-black tabular-nums">{value}</div>
        </div>
    );
}

function pct(correct: number, total: number): string {
    return total ? `${Math.round((correct / total) * 100)} %` : '—';
}

export function LevelDoneScreen({ level, bonus, stats, maxStreak, onNext }: { level: number; bonus: number; stats: LevelStats; maxStreak: number; onNext: () => void }) {
    return (
        <Panel mood="cheer" title={`🌟 Niveau ${level} réussi !`}>
            <p className="text-2xl font-black text-success">+{bonus} bonus de niveau</p>
            <div className="grid w-full grid-cols-2 gap-2">
                <Stat label="Précision" value={pct(stats.correct, stats.answered)} />
                <Stat label="Temps" value={formatDuration(stats.timeMs)} />
                <Stat label="Série max" value={String(maxStreak)} />
                <Stat label="⚡ Rapides" value={String(stats.fast)} />
            </div>
            <Button inGame size="lg" onClick={onNext}>
                Niveau suivant ▶
            </Button>
        </Panel>
    );
}

export function LevelFailedScreen({ level, failures, onRetry, onQuit, onHelp }: { level: number; failures: number; onRetry: () => void; onQuit: () => void; onHelp: () => void }) {
    return (
        <Panel mood="oops" title="Plus de vies… mais pas de panique !">
            <p className="text-xl">Ton score est conservé. Réessaie le niveau {level} avec de nouvelles questions.</p>
            {failures >= 2 ? <p className="text-lg text-ink-soft">Astuce : jette un œil à l’aide avant de réessayer 😉</p> : null}
            <div className="flex flex-wrap justify-center gap-2">
                <Button inGame size="lg" onClick={onRetry}>
                    🔁 Réessayer le niveau
                </Button>
                {failures >= 2 ? (
                    <Button inGame variant="accent" onClick={onHelp}>
                        📘 Revoir l’aide
                    </Button>
                ) : null}
                <Button inGame variant="secondary" onClick={onQuit}>
                    Quitter
                </Button>
            </div>
        </Panel>
    );
}

export interface BlockDoneProps {
    level: number;
    stats: LevelStats;
    streak: number;
    ready: boolean;
    onContinue: () => void;
    onLevel: () => void;
    onExercise: () => void;
    onArcade: () => void;
    onStop: () => void;
}

/** Récap calme de bloc (pas de fanfare) + 5 boutons (04-2bis). */
export function BlockDoneScreen({ level, stats, streak, ready, onContinue, onLevel, onExercise, onArcade, onStop }: BlockDoneProps) {
    const perfect = stats.answered > 0 && stats.correct === stats.answered;
    return (
        <Panel mood={perfect ? 'happy' : 'think'} title={perfect ? 'Bloc parfait !' : 'Bloc terminé'}>
            <div className="grid w-full grid-cols-3 gap-2">
                <Stat label="Bonnes" value={`${stats.correct}/${stats.answered}`} />
                <Stat label="Série" value={String(streak)} />
                <Stat label="Temps moyen" value={stats.answered ? `${(stats.timeMs / stats.answered / 1000).toFixed(1).replace('.', ',')} s` : '—'} />
            </div>
            {ready ? (
                <p className="rounded-2xl border-2 border-success px-4 py-2 text-lg font-bold">🚦 Prêt pour l’Arcade ! 80 % sur 2 blocs au niveau {level}.</p>
            ) : null}
            <div className="grid w-full grid-cols-2 gap-2">
                <Button inGame size="lg" className="col-span-2" onClick={onContinue}>
                    Continuer ♾️
                </Button>
                <Button inGame variant="secondary" onClick={onLevel}>
                    🎚️ Niveau
                </Button>
                <Button inGame variant="secondary" onClick={onExercise}>
                    🧩 Exo
                </Button>
                <Button inGame variant="accent" onClick={onArcade}>
                    🏆 Arcade
                </Button>
                <Button inGame variant="secondary" onClick={onStop}>
                    ⏹️ Arrêter
                </Button>
            </div>
        </Panel>
    );
}

export function BadgeList({ codes }: { codes: string[] }) {
    if (!codes.length) return null;
    return (
        <ul className="flex flex-wrap justify-center gap-2" aria-label="Badges gagnés">
            {codes.map((c) => {
                const b = badgeDef(c);
                return (
                    <li key={c} className="anim-pop-in rounded-2xl border-2 border-accent bg-surface px-3 py-2 font-bold">
                        <span aria-hidden="true">{b.emoji} </span>
                        {b.name}
                    </li>
                );
            })}
        </ul>
    );
}

export function ArcadeFinished({ result, timeMs, onReplay, onRanking, onHome }: { result: CompleteResponse; timeMs: number; onReplay: () => void; onRanking: () => void; onHome: () => void }) {
    const rank = result.ranking?.weekRank;
    const privateRank = result.ranking ? !result.ranking.public : false;
    return (
        <Panel mood="cheer" title="🏆 Exercice terminé !">
            <p className="text-4xl font-black tabular-nums">{result.score.toLocaleString('fr-FR')} pts</p>
            <div className="grid w-full grid-cols-2 gap-2">
                <Stat label="Précision" value={`${Math.round(result.accuracy)} %`} />
                <Stat label="Temps" value={formatDuration(result.timeSpent ? result.timeSpent * 1000 : timeMs)} />
                <Stat label="XP gagnée" value={`+${result.xpGained.toLocaleString('fr-FR')}`} />
                <Stat label={privateRank ? 'Ton rang (privé)' : 'Rang de la semaine'} value={rank ? `#${rank}` : '—'} />
            </div>
            {result.underReview ? (
                <p className="text-ink-soft">Ta partie est en cours de vérification : elle rejoindra le classement dès que c’est validé.</p>
            ) : !rank ? (
                <p className="text-ink-soft">Ton rang apparaîtra dans le classement d’ici quelques secondes.</p>
            ) : privateRank ? (
                <p className="text-ink-soft">Ton profil est privé : ce rang n’est visible que par toi.</p>
            ) : null}
            <BadgeList codes={result.badges} />
            <div className="flex flex-wrap justify-center gap-2">
                <Button inGame size="lg" onClick={onReplay}>
                    🔁 Rejouer
                </Button>
                <Button inGame variant="accent" onClick={onRanking}>
                    🏆 Classement
                </Button>
                <Button inGame variant="secondary" onClick={onHome}>
                    🏠 Accueil
                </Button>
            </div>
        </Panel>
    );
}

export function TrainingFinished({
    result,
    level,
    timeMs,
    maxStreak,
    blocks,
    offline,
    onContinue,
    onArcade,
    onLevel,
    onExercise,
    onHome,
    onHelp,
}: {
    result: TrainingResult;
    level: number;
    timeMs: number;
    maxStreak: number;
    blocks: number;
    offline: boolean;
    onContinue: () => void;
    onArcade: () => void;
    onLevel: () => void;
    onExercise: () => void;
    onHome: () => void;
    onHelp: () => void;
}) {
    return (
        <Panel mood="happy" title="🛠️ Fin d’entraînement">
            <div className="grid w-full grid-cols-2 gap-2">
                <Stat label="Questions" value={String(result.questions)} />
                <Stat label="Précision" value={`${Math.round(result.accuracy)} %`} />
                <Stat label="Temps" value={formatDuration(timeMs)} />
                <Stat label="Score 🛠️" value={String(result.trainingScore)} />
                <Stat label="Blocs" value={String(blocks)} />
                <Stat label="Série max" value={String(maxStreak)} />
            </div>
            <p className="text-lg font-bold">
                +{result.xpGained} XP {offline ? '(calculée au retour en ligne)' : ''}
            </p>
            <BadgeList codes={result.badges} />
            {result.questions > 0 && result.accuracy < 70 ? (
                <p className="text-lg">
                    💡 Conseil : relis l’aide puis réessaie le niveau {level}.{' '}
                    <Button inGame variant="ghost" size="sm" onClick={onHelp} className="underline">
                        Revoir l’aide
                    </Button>
                </p>
            ) : null}
            <div className="grid w-full grid-cols-2 gap-2">
                <Button inGame size="lg" onClick={onContinue}>
                    🔁 Continuer
                </Button>
                <Button inGame size="lg" variant="accent" onClick={onArcade} disabled={offline}>
                    🏆 Passer en Arcade
                </Button>
                <Button inGame variant="secondary" onClick={onLevel}>
                    🎚️ Niveau
                </Button>
                <Button inGame variant="secondary" onClick={onExercise}>
                    🧩 Exo
                </Button>
                <Button inGame variant="secondary" className="col-span-2" onClick={onHome}>
                    🏠 Accueil
                </Button>
            </div>
        </Panel>
    );
}

export function ConflictScreen({ session, onResume, onRestart, onBack }: { session: ActiveSession; onResume: () => void; onRestart: () => void; onBack: () => void }) {
    return (
        <Panel mood="think" title="Une partie est déjà en cours">
            <p className="text-xl">
                {session.mode === 'ARCADE' ? '🏆 Arcade' : '🛠️ Entraînement'} — niveau {session.level}, {session.score.toLocaleString('fr-FR')} pts.
            </p>
            <div className="flex flex-wrap justify-center gap-2">
                <Button inGame size="lg" onClick={onResume}>
                    ▶ Reprendre
                </Button>
                <Button inGame variant="danger" onClick={onRestart}>
                    Abandonner et recommencer
                </Button>
                <Button inGame variant="secondary" onClick={onBack}>
                    Retour
                </Button>
            </div>
        </Panel>
    );
}

export function ErrorScreen({ message, onRetry, onBack, onOffline }: { message: string; onRetry: () => void; onBack: () => void; onOffline?: () => void }) {
    return (
        <Panel mood="oops" title="Oups !">
            <p className="text-xl" role="alert">
                {message}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
                <Button inGame size="lg" onClick={onRetry}>
                    🔄 Réessayer
                </Button>
                {onOffline ? (
                    <Button inGame variant="accent" onClick={onOffline}>
                        📴 Jouer hors ligne
                    </Button>
                ) : null}
                <Button inGame variant="secondary" onClick={onBack}>
                    Retour
                </Button>
            </div>
        </Panel>
    );
}
