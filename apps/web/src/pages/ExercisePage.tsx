import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@ludoskul/ui';
import { exerciseMeta, hasLocalGenerator, MAX_LEVEL, type ExerciseCode } from '@ludoskul/shared/catalog';
import { HelpPanel } from '../components/HelpPanel.js';
import { Mascot } from '../components/Mascot.js';
import { exerciseEmoji } from '../data/exerciseIcons.js';
import { LevelPicker } from '../game/LevelPicker.js';
import { useCatalog, useExerciseDetail } from '../hooks/useCatalog.js';
import { endpoints } from '../lib/api/endpoints.js';
import { useAuth } from '../stores/authStore.js';
import { isOnline, useNetStore } from '../stores/netStore.js';
import { useSync } from '../stores/syncStore.js';

/** Fiche exercice (FE-3.3) : aide, Entraînement (niveau libre 1-15), Arcade (L1→L15, 3 vies), reprise de partie. */
export default function ExercisePage() {
    const { code = '' } = useParams();
    const meta = exerciseMeta(code);
    if (!meta) return <Navigate to="/play" replace />;
    return <ExerciseSheet code={meta.code} />;
}

function ExerciseSheet({ code }: { code: ExerciseCode }) {
    const navigate = useNavigate();
    const { meta, help, loading } = useExerciseDetail(code);
    const { items } = useCatalog();
    const item = items.find((i) => i.code === code);
    const user = useAuth((s) => s.user);
    const online = useNetStore((s) => s.apiReachable && s.browserOnline);
    const last = useSync((s) => s.lastPlayed[code]);
    const [level, setLevel] = useState<number>(Math.min(MAX_LEVEL, Math.max(1, last?.level ?? 1)));
    const active = useQuery({
        queryKey: ['sessions-active', user?.id],
        queryFn: endpoints.activeSessions,
        enabled: Boolean(user) && isOnline(),
    });
    const resumable = active.data?.sessions.filter((s) => s.exerciseCode === code) ?? [];

    if (!meta) return null;
    const playable = item?.playable ?? hasLocalGenerator(code);
    const lang = meta.subject === 'ANGLAIS' ? 'en-US' : 'fr-FR';

    return (
        <div className="flex flex-col gap-4">
            <Link to={`/play?matiere=${meta.subject}`} className="inline-flex min-h-[48px] items-center gap-1 self-start font-bold text-ink-soft">
                <span aria-hidden="true">←</span> Tous les jeux
            </Link>
            <header className="card flex items-center gap-4 p-4" style={{ borderColor: meta.color }}>
                <span aria-hidden="true" className="flex h-20 w-20 shrink-0 items-center justify-center rounded-3xl text-5xl" style={{ background: `${meta.color}22` }}>
                    {exerciseEmoji(meta.icon)}
                </span>
                <div>
                    <h1 className="text-3xl font-black">{meta.name}</h1>
                    <p className="text-lg text-ink-soft">{meta.description}</p>
                </div>
            </header>

            {!playable ? (
                <section className="card flex flex-col items-center gap-3 p-6 text-center">
                    <Mascot mood="sleep" size={120} />
                    <h2 className="text-2xl font-black">Bientôt disponible ⏳</h2>
                    <p className="text-lg">Ludo prépare encore les questions de ce jeu. Essaie un autre jeu en attendant !</p>
                    <Link to="/play" className="inline-flex min-h-[52px] items-center rounded-2xl bg-primary px-5 font-extrabold text-primary-ink">
                        Choisir un autre jeu
                    </Link>
                </section>
            ) : (
                <>
                    {resumable.length ? (
                        <section className="card flex flex-col gap-2 p-4" aria-label="Partie en cours">
                            {resumable.map((s) => (
                                <div key={s.id} className="flex flex-wrap items-center gap-3">
                                    <p className="flex-1 font-bold">
                                        {s.mode === 'ARCADE' ? '🏆 Partie Arcade' : '🛠️ Entraînement'} en cours — niveau {s.level}, {s.score} pts
                                    </p>
                                    <Button onClick={() => navigate(`/play/${code}/${s.mode === 'ARCADE' ? 'arcade' : 'training'}?level=${s.level}`)}>Reprendre ▶</Button>
                                </div>
                            ))}
                        </section>
                    ) : null}

                    <div className="grid gap-4 md:grid-cols-2">
                        <section aria-labelledby="training-title" className="card flex flex-col gap-3 p-4">
                            <h2 id="training-title" className="text-2xl font-black">
                                <span aria-hidden="true">🛠️ </span>Entraînement
                            </h2>
                            <p className="text-lg">Choisis ton niveau, prends ton temps : pas de vies, pas de stress.</p>
                            <LevelPicker current={level} onPick={setLevel} />
                            <Button size="lg" block onClick={() => navigate(`/play/${code}/training?level=${level}`)}>
                                S’entraîner au niveau {level} ▶
                            </Button>
                        </section>
                        <section aria-labelledby="arcade-title" className="card flex flex-col gap-3 p-4">
                            <h2 id="arcade-title" className="text-2xl font-black">
                                <span aria-hidden="true">🏆 </span>Arcade
                            </h2>
                            <p className="text-lg">Du niveau 1 au niveau 15 avec 3 vies ❤️❤️❤️ et un chrono. Ton score compte pour le classement de la semaine !</p>
                            {item && item.maxLevelArcade > 0 ? (
                                <p className="font-bold">
                                    Ton record : {item.bestScoreArcade.toLocaleString('fr-FR')} pts (niveau {item.maxLevelArcade})
                                </p>
                            ) : null}
                            {online ? (
                                <Button size="lg" variant="accent" block onClick={() => navigate(`/play/${code}/arcade`)}>
                                    Lancer l’Arcade 🚀
                                </Button>
                            ) : (
                                <p className="rounded-2xl bg-surface-2 px-4 py-3 font-bold">📡 L’Arcade a besoin d’Internet. Tu peux t’entraîner hors ligne !</p>
                            )}
                            <Link to={`/ranking/${code}`} className="inline-flex min-h-[48px] items-center font-bold underline">
                                Voir le classement de la semaine
                            </Link>
                        </section>
                    </div>
                </>
            )}

            <section aria-labelledby="help-title" className="card p-4">
                <h2 id="help-title" className="mb-2 text-2xl font-black">
                    <span aria-hidden="true">❓ </span>Comment on joue ?
                </h2>
                {loading ? <p>Chargement de l’aide…</p> : <HelpPanel help={help} lang={lang} />}
            </section>
        </div>
    );
}
