import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from 'zustand';
import { Button } from '@ludoskul/ui';
import { exerciseMeta, type InputMode } from '@ludoskul/shared/catalog';
import { Confetti } from '../components/Confetti.js';
import { HelpPanel } from '../components/HelpPanel.js';
import { Modal } from '../components/Modal.js';
import { Splash } from '../components/Spinner.js';
import { useExerciseDetail } from '../hooks/useCatalog.js';
import { lastInputMode } from '../lib/inputMode.js';
import { sounds } from '../lib/sound.js';
import type { SpeechLang } from '../lib/speech.js';
import { useSync } from '../stores/syncStore.js';
import { toast } from '../stores/toastStore.js';
import { badgeDef } from '../data/badges.js';
import { FeedbackBar } from './FeedbackBar.js';
import { readyForArcade, type GameStore } from './gameStore.js';
import { Hud } from './Hud.js';
import { LevelPicker } from './LevelPicker.js';
import { QuestionStage } from './QuestionStage.js';
import { ArcadeFinished, BlockDoneScreen, ConflictScreen, ErrorScreen, LevelDoneScreen, LevelFailedScreen, TrainingFinished } from './screens.js';
import { useBlockGameKeys } from './useBlockGameKeys.js';
import { useGameTimer } from './useGameTimer.js';

export interface GameViewProps {
    store: GameStore;
    goalLevel?: number;
    onRestart: () => void;
    onGoOffline?: () => void;
}

/** Écran de jeu plein écran, pointeur seul (04-§2). */
export function GameView({ store, goalLevel, onRestart, onGoOffline }: GameViewProps) {
    const navigate = useNavigate();
    const s = useStore(store);
    const meta = exerciseMeta(s.code);
    const { help } = useExerciseDetail(s.code);
    const lang: SpeechLang = meta?.subject === 'ANGLAIS' ? 'en-US' : 'fr-FR';
    const arcade = s.mode === 'ARCADE';
    const [quitOpen, setQuitOpen] = useState(false);
    const [helpOpen, setHelpOpenState] = useState(false);
    const setHelpOpen = (open: boolean) => {
        // Compteur local d'ouvertures d'aide (badge CURIOUS), envoyé à la synchronisation.
        if (open) useSync.getState().countHelpOpen();
        setHelpOpenState(open);
    };
    const [levelOpen, setLevelOpen] = useState(false);
    const [confetti, setConfetti] = useState(0);
    const [bigConfetti, setBigConfetti] = useState(0);
    const startedRef = useRef(false);

    useBlockGameKeys(true);

    useEffect(() => {
        if (startedRef.current) return;
        startedRef.current = true;
        void store.getState().start(lastInputMode());
        useSync.getState().setLastPlayed({ code: s.code, mode: s.mode, level: s.level });
    }, [store, s.code, s.mode, s.level]);

    const running = s.phase === 'question' && s.pausedAt === null;
    const elapsed = useGameTimer(store, running);

    // Sons, confettis et enchaînement automatique après feedback (1,2 s si correct, 2,5 s en arcade si incorrect).
    useEffect(() => {
        if (s.phase !== 'feedback' || !s.feedback) return;
        if (s.feedback.correct) {
            sounds.correct();
            setConfetti((c) => c + 1);
        } else sounds.wrong();
        const delay = s.feedback.correct ? 1200 : arcade ? 2500 : null;
        if (delay === null) return;
        const id = window.setTimeout(() => store.getState().next(), delay);
        return () => window.clearTimeout(id);
    }, [s.phase, s.feedback, arcade, store]);

    // Badges gagnés en cours de partie : petit toast discret.
    useEffect(() => {
        if (!s.newBadges.length) return;
        for (const code of store.getState().takeBadges()) {
            const b = badgeDef(code);
            toast(`${b.emoji} Badge gagné : ${b.name}`, 'success');
        }
    }, [s.newBadges, store]);

    useEffect(() => {
        if (s.phase === 'levelDone') sounds.levelUp();
        if (s.phase === 'blockDone') {
            const last = s.blocks[s.blocks.length - 1];
            if (last) useSync.getState().recordBlock({ exerciseCode: s.code, level: last.level, correct: last.correct, total: last.answered, at: new Date().toISOString() });
        }
        if (s.phase === 'finished' && arcade) {
            sounds.tada();
            setBigConfetti((c) => c + 1);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [s.phase]);

    const answer = (value: string, pointer: InputMode) => void store.getState().answer(value, pointer);
    const toExercise = () => navigate(`/play/${s.code}`);
    const toHub = () => navigate(`/play?matiere=${meta?.subject ?? 'MATHS'}`);
    const quit = async () => {
        setQuitOpen(false);
        await store.getState().abandon();
        toExercise();
    };
    const toArcade = async () => {
        await store.getState().abandon();
        navigate(`/play/${s.code}/arcade?goal=${s.level}`);
    };

    const question = s.questions[s.qIndex];
    const showQuestion = (s.phase === 'question' || s.phase === 'answering' || s.phase === 'feedback') && question;
    const progress = Math.max(0, 1 - elapsed / s.timeLimitMs);
    const secondsLeft = Math.max(0, (s.timeLimitMs - elapsed) / 1000);

    let body: ReactNode;
    if (s.phase === 'loading' || s.phase === 'finishing') body = <Splash text={s.phase === 'finishing' ? 'Calcul des résultats…' : 'Ludo prépare les questions…'} />;
    else if (s.phase === 'error')
        body = (
            <ErrorScreen
                message={s.error ?? 'Erreur inconnue'}
                onRetry={onRestart}
                onBack={toExercise}
                onOffline={!arcade && !s.offline && s.errorCode === 'NETWORK' ? onGoOffline : undefined}
            />
        );
    else if (s.phase === 'conflict' && s.conflict)
        body = (
            <ConflictScreen
                session={s.conflict}
                onResume={() => void store.getState().resumeConflict()}
                onRestart={() => void store.getState().abandonConflict(lastInputMode())}
                onBack={toExercise}
            />
        );
    else if (showQuestion && question)
        body = (
            <>
                {goalLevel && arcade && s.level === 1 && s.qIndex === 0 && s.phase === 'question' ? (
                    <p className="mb-2 text-center font-bold">🎯 Objectif : atteindre le niveau {goalLevel} !</p>
                ) : null}
                <QuestionStage
                    question={question}
                    arcade={arcade}
                    feedback={s.phase === 'feedback' ? s.feedback : null}
                    locked={s.phase !== 'question' || s.pausedAt !== null}
                    progress={s.phase === 'question' ? progress : s.feedback ? Math.max(0, 1 - s.feedback.timeMs / s.timeLimitMs) : progress}
                    secondsLeft={secondsLeft}
                    overtime={!arcade && elapsed > s.timeLimitMs}
                    paused={s.pausedAt !== null}
                    lang={lang}
                    onAnswer={answer}
                />
                {s.phase === 'feedback' && s.feedback ? (
                    <FeedbackBar
                        feedback={s.feedback}
                        arcade={arcade}
                        index={s.answeredCount}
                        onContinue={() => store.getState().next()}
                        onHelp={() => setHelpOpen(true)}
                    />
                ) : null}
            </>
        );
    else if (s.phase === 'levelDone')
        body = <LevelDoneScreen level={s.level} bonus={s.lastLevelBonus} stats={s.level$} maxStreak={s.maxStreak} onNext={() => void store.getState().nextLevel()} />;
    else if (s.phase === 'levelFailed')
        body = (
            <LevelFailedScreen
                level={s.level}
                failures={s.levelFailures}
                onRetry={() => void store.getState().retryLevel()}
                onQuit={() => void quit()}
                onHelp={() => setHelpOpen(true)}
            />
        );
    else if (s.phase === 'blockDone')
        body = (
            <BlockDoneScreen
                level={s.level}
                stats={s.level$}
                streak={s.streak}
                ready={readyForArcade(s.blocks, s.level)}
                onContinue={() => void store.getState().continueBlock()}
                onLevel={() => setLevelOpen(true)}
                onExercise={toHub}
                onArcade={() => void toArcade()}
                onStop={() => void store.getState().stop()}
            />
        );
    else if (s.phase === 'finished' && s.result)
        body = <ArcadeFinished result={s.result} timeMs={s.totalTimeMs} onReplay={onRestart} onRanking={() => navigate(`/ranking/${s.code}`)} onHome={() => navigate('/play')} />;
    else if (s.phase === 'finished' && s.trainingResult)
        body = (
            <TrainingFinished
                result={s.trainingResult}
                level={s.level}
                timeMs={s.totalTimeMs}
                maxStreak={s.maxStreak}
                blocks={s.blocksDone}
                offline={s.offline}
                onContinue={() => {
                    navigate(`/play/${s.code}/training?level=${s.level}`, { replace: true });
                    onRestart();
                }}
                onArcade={() => navigate(`/play/${s.code}/arcade?goal=${s.level}`)}
                onLevel={() => navigate(`/play/${s.code}`)}
                onExercise={toHub}
                onHome={() => navigate('/play')}
                onHelp={() => setHelpOpen(true)}
            />
        );
    else body = <Splash />;

    return (
        <div data-game-zone className="flex min-h-[100dvh] flex-col select-none" style={{ touchAction: 'manipulation' }}>
            <Hud
                mode={s.mode}
                level={s.level}
                lives={s.lives}
                score={s.score}
                streak={s.streak}
                answered={s.answeredCount}
                offline={s.offline}
                exerciseName={meta?.name ?? s.code}
                onQuit={() => (s.phase === 'finished' ? toExercise() : setQuitOpen(true))}
                onPause={!arcade && s.phase === 'question' ? () => (s.pausedAt === null ? store.getState().pause() : store.getState().resume()) : undefined}
                paused={s.pausedAt !== null}
            />
            <div className="mx-auto w-full max-w-[700px] flex-1 px-3 pb-6 sm:px-4">
                {s.pausedAt !== null && s.phase === 'question' ? (
                    <div className="flex flex-col items-center gap-4 py-16 text-center">
                        <p className="text-3xl font-black">⏸ Pause</p>
                        <p className="text-lg">Le chrono indicatif est arrêté. Reviens quand tu veux !</p>
                        <Button inGame size="lg" onClick={() => store.getState().resume()}>
                            ▶ Reprendre
                        </Button>
                    </div>
                ) : (
                    body
                )}
            </div>
            <Confetti burst={confetti} count={arcade ? 40 : 25} />
            <Confetti burst={bigConfetti} count={140} />
            <Modal open={quitOpen} inGame title="Quitter la partie ?" onClose={() => setQuitOpen(false)}>
                <p className="mb-4 text-lg">
                    {arcade ? 'Ta progression (niveau atteint) est gardée, mais cette partie ne comptera pas pour le classement.' : 'Ton entraînement s’arrête ici, sans pénalité.'}
                </p>
                <div className="flex flex-wrap gap-2">
                    <Button inGame variant="danger" onClick={() => void quit()}>
                        Quitter
                    </Button>
                    <Button inGame variant="secondary" onClick={() => setQuitOpen(false)}>
                        Continuer à jouer
                    </Button>
                </div>
            </Modal>
            <Modal open={helpOpen} inGame title="📘 Aide" onClose={() => setHelpOpen(false)}>
                <HelpPanel help={help} lang={lang} inGame />
                <Button inGame className="mt-4" onClick={() => setHelpOpen(false)}>
                    J’ai compris
                </Button>
            </Modal>
            <Modal open={levelOpen} inGame title="Choisis ton niveau" onClose={() => setLevelOpen(false)}>
                <LevelPicker
                    current={s.level}
                    inGame
                    onPick={(lvl) => {
                        setLevelOpen(false);
                        void store.getState().changeLevel(lvl);
                    }}
                />
            </Modal>
        </div>
    );
}
