import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { ProgressBar } from '@ludoskul/ui';
import { CATEGORY_LABELS, exerciseMeta, SUBJECTS, type ExerciseCategory, type Subject } from '@ludoskul/shared/catalog';
import { Mascot } from '../components/Mascot.js';
import { SkeletonGrid } from '../components/Spinner.js';
import { badgeDef } from '../data/badges.js';
import { exerciseEmoji } from '../data/exerciseIcons.js';
import { useCatalog, type CatalogItem } from '../hooks/useCatalog.js';
import { InstallCard } from '../pwa/InstallPrompt.js';
import { endpoints } from '../lib/api/endpoints.js';
import { levelProgress } from '../lib/xp.js';
import { useAuth } from '../stores/authStore.js';
import { isOnline } from '../stores/netStore.js';
import { useSync } from '../stores/syncStore.js';

function isSubject(v: string | null): v is Subject {
    return !!v && SUBJECTS.some((s) => s.code === v);
}

function ExerciseCard({ item }: { item: CatalogItem }) {
    const content = (
        <>
            <span aria-hidden="true" className="flex h-14 w-14 items-center justify-center rounded-2xl text-3xl" style={{ background: `${item.color}22`, border: `3px solid ${item.color}` }}>
                {exerciseEmoji(item.icon)}
            </span>
            <span className="text-lg font-black leading-tight">{item.name}</span>
            <span className="line-clamp-2 text-sm text-ink-soft">{item.description}</span>
            <span className="mt-auto flex flex-wrap gap-1 text-xs font-bold">
                {!item.playable ? <span className="rounded-full bg-surface-2 px-2 py-0.5">⏳ Bientôt</span> : null}
                {item.bestScoreArcade > 0 ? <span className="rounded-full bg-surface-2 px-2 py-0.5">🏆 {item.bestScoreArcade.toLocaleString('fr-FR')}</span> : null}
                {item.trainingQuestions > 0 ? <span className="rounded-full bg-surface-2 px-2 py-0.5">🛠️ {item.trainingQuestions} Q</span> : null}
            </span>
        </>
    );
    const cls = 'card flex h-full min-h-[176px] flex-col gap-2 p-4 text-left transition-transform motion-safe:hover:scale-[1.02]';
    if (!item.playable) {
        return (
            <div className={`${cls} opacity-70`} aria-disabled="true" aria-label={`${item.name}, bientôt disponible`}>
                {content}
            </div>
        );
    }
    return (
        <Link to={`/play/${item.code}`} className={cls} style={{ borderColor: item.color }}>
            {content}
        </Link>
    );
}

function DailyCard() {
    const user = useAuth((s) => s.user);
    const q = useQuery({ queryKey: ['daily', user?.id], queryFn: endpoints.daily, enabled: Boolean(user) && isOnline(), staleTime: 60_000 });
    if (!q.data) return null;
    const d = q.data;
    const meta = exerciseMeta(d.exerciseCode);
    return (
        <section aria-labelledby="defi" className="card relative overflow-hidden p-4" style={{ borderColor: 'var(--c-accent)' }}>
            <div className="flex items-center gap-3">
                <span aria-hidden="true" className="text-5xl">
                    {d.done ? '✅' : '🎯'}
                </span>
                <div className="flex-1">
                    <h2 id="defi" className="text-xl font-black">
                        Défi du jour {d.done ? ': réussi !' : ''}
                    </h2>
                    <p className="font-bold">
                        {meta ? `${exerciseEmoji(meta.icon)} ${meta.name}` : d.exerciseCode} — niveau {d.level} · objectif {d.goal} bonnes réponses · +{d.rewardXp} XP
                    </p>
                </div>
            </div>
            <div className="mt-3">
                <ProgressBar value={d.progress} max={d.goal} label={`Défi du jour : ${d.progress} sur ${d.goal}`} color="var(--c-accent)" />
            </div>
            {!d.done ? (
                <Link
                    to={`/play/${d.exerciseCode}/training?level=${d.level}`}
                    className="mt-3 inline-flex min-h-[52px] items-center rounded-2xl border-2 border-accent bg-accent px-5 font-extrabold text-accent-ink"
                >
                    Relever le défi ▶
                </Link>
            ) : null}
        </section>
    );
}

function PlayerCard() {
    const user = useAuth((s) => s.user);
    const localGuest = useAuth((s) => s.localGuest);
    const stats = useQuery({ queryKey: ['stats', user?.id], queryFn: endpoints.stats, enabled: Boolean(user) && isOnline() });
    const badges = useQuery({ queryKey: ['badges', user?.id], queryFn: endpoints.badges, enabled: Boolean(user) && isOnline() });
    const xp = user?.xp ?? 0;
    const lp = levelProgress(xp);
    const streak = stats.data?.totals.streakDays ?? 0;
    const recent = (badges.data?.badges ?? [])
        .filter((b) => b.earned)
        .sort((a, b) => (b.earnedAt ?? '').localeCompare(a.earnedAt ?? ''))
        .slice(0, 4);
    return (
        <section aria-label="Ma progression" className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
            <Mascot mood="happy" size={72} />
            <div className="flex-1">
                <p className="text-xl font-black">Salut {user?.pseudo ?? localGuest?.pseudo} ! 👋</p>
                <div className="mt-1 flex items-center gap-2">
                    <span className="font-black">Niveau {lp.level}</span>
                    <div className="flex-1">
                        <ProgressBar value={lp.inLevel} max={lp.span} label={`Expérience : ${xp} XP, niveau ${lp.level}`} />
                    </div>
                    <span className="text-sm font-bold text-ink-soft tabular-nums">
                        {lp.inLevel}/{lp.span} XP
                    </span>
                </div>
            </div>
            <div className="flex items-center gap-3">
                <span className="rounded-2xl bg-surface-2 px-3 py-2 text-center font-black" aria-label={`Série de ${streak} jour${streak > 1 ? 's' : ''}`}>
                    🔥 {streak} j
                </span>
                {recent.length ? (
                    <ul className="flex gap-1" aria-label="Badges récents">
                        {recent.map((b) => (
                            <li key={b.code} title={b.name} className="text-2xl">
                                <span aria-hidden="true">{badgeDef(b.code).emoji}</span>
                                <span className="sr-only">{b.name}</span>
                            </li>
                        ))}
                    </ul>
                ) : null}
            </div>
        </section>
    );
}

/** Hub (FE-3.2) : 5 univers, grille par catégorie, défi du jour, niveau joueur, série 🔥, badges récents. */
export default function HubPage() {
    const [params, setParams] = useSearchParams();
    const subject: Subject = isSubject(params.get('matiere')) ? (params.get('matiere') as Subject) : 'MATHS';
    const { items, loading } = useCatalog();
    const last = useSync((s) => s.lastPlayed.last);

    const groups = useMemo(() => {
        const map = new Map<ExerciseCategory, CatalogItem[]>();
        for (const it of items.filter((i) => i.subject === subject)) {
            map.set(it.category, [...(map.get(it.category) ?? []), it]);
        }
        return [...map.entries()];
    }, [items, subject]);

    const lastMeta = last ? exerciseMeta(last.code) : undefined;

    return (
        <div className="flex flex-col gap-4">
            <PlayerCard />
            <DailyCard />
            {last && lastMeta ? (
                <Link
                    to={`/play/${last.code}/${last.mode === 'ARCADE' ? 'arcade' : 'training'}?level=${last.level}`}
                    className="card flex min-h-[56px] items-center gap-3 px-4 py-3 font-bold"
                >
                    <span aria-hidden="true">{last.mode === 'ARCADE' ? '🏆' : '🛠️'}</span>
                    Dernier jeu : {lastMeta.name} — niveau {last.level}
                    <span className="ml-auto rounded-xl bg-primary px-3 py-1 text-primary-ink">Rejouer ▶</span>
                </Link>
            ) : null}

            <nav aria-label="Matières" className="-mx-3 overflow-x-auto px-3">
                <ul className="flex gap-2">
                    {SUBJECTS.map((s) => {
                        const active = s.code === subject;
                        return (
                            <li key={s.code}>
                                <button
                                    type="button"
                                    aria-pressed={active}
                                    onClick={() => setParams({ matiere: s.code }, { replace: true })}
                                    className={`flex min-h-[72px] min-w-[104px] flex-col items-center justify-center rounded-3xl border-4 px-3 font-black shadow-pop ${active ? 'text-white' : 'bg-surface text-ink'}`}
                                    style={active ? { background: s.color, borderColor: s.color } : { borderColor: s.color }}
                                >
                                    <span aria-hidden="true" className="text-3xl leading-none">
                                        {s.emoji}
                                    </span>
                                    {s.name}
                                </button>
                            </li>
                        );
                    })}
                </ul>
            </nav>

            {loading ? (
                <SkeletonGrid />
            ) : (
                groups.map(([cat, list]) => (
                    <section key={cat} aria-labelledby={`cat-${cat}`}>
                        <h2 id={`cat-${cat}`} className="mb-2 text-2xl font-black">
                            {CATEGORY_LABELS[cat]}
                        </h2>
                        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                            {list.map((it) => (
                                <li key={it.code}>
                                    <ExerciseCard item={it} />
                                </li>
                            ))}
                        </ul>
                    </section>
                ))
            )}

            <InstallCard />
        </div>
    );
}
