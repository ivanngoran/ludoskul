import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, ProgressBar } from '@ludoskul/ui';
import { exerciseMeta } from '@ludoskul/shared/catalog';
import { Mascot } from '../components/Mascot.js';
import { AVATARS, avatarEmoji } from '../data/avatars.js';
import { BADGES, badgeDef } from '../data/badges.js';
import { exerciseEmoji } from '../data/exerciseIcons.js';
import { errorMessage } from '../lib/api/client.js';
import { endpoints } from '../lib/api/endpoints.js';
import type { BadgeItem } from '../lib/api/types.js';
import { formatDate, formatNumber } from '../lib/format.js';
import { isPseudo } from '../lib/phone.js';
import { levelProgress } from '../lib/xp.js';
import { useAuth } from '../stores/authStore.js';
import { isOnline } from '../stores/netStore.js';
import { useSync } from '../stores/syncStore.js';
import { toast } from '../stores/toastStore.js';

function Stat({ label, value }: { label: string; value: string }) {
    return (
        <div className="rounded-2xl bg-surface-2 px-3 py-2 text-center">
            <p className="text-2xl font-black tabular-nums">{value}</p>
            <p className="text-sm font-bold text-ink-soft">{label}</p>
        </div>
    );
}

/** Profil (FE-5) : avatar, pseudo, niveau/XP, statistiques, progression par exercice, 39 badges. */
export default function ProfilePage() {
    const qc = useQueryClient();
    const user = useAuth((s) => s.user);
    const localGuest = useAuth((s) => s.localGuest);
    const updateUser = useAuth((s) => s.updateUser);
    const history = useSync((s) => s.history);
    const enabled = Boolean(user) && isOnline();
    const stats = useQuery({ queryKey: ['stats', user?.id], queryFn: endpoints.stats, enabled });
    const badges = useQuery({ queryKey: ['badges', user?.id], queryFn: endpoints.badges, enabled });
    const progress = useQuery({ queryKey: ['progress', user?.id], queryFn: endpoints.progress, enabled });
    const [pseudo, setPseudo] = useState(user?.pseudo ?? '');
    const [editing, setEditing] = useState(false);

    const patch = useMutation({
        mutationFn: endpoints.patchMe,
        onSuccess: (me) => {
            updateUser(me);
            void qc.invalidateQueries({ queryKey: ['ranking'] });
            toast('Profil mis à jour ✓', 'success');
            setEditing(false);
        },
        onError: (e) => toast(errorMessage(e), 'error'),
    });

    if (!user) {
        return (
            <section className="card flex flex-col items-center gap-3 p-6 text-center">
                <Mascot mood="happy" size={120} />
                <h1 className="text-2xl font-black">{localGuest?.pseudo}</h1>
                <p className="text-lg">Tu joues hors ligne. Tes {history.length} derniers blocs d’entraînement sont gardés sur cet appareil.</p>
                <Link to="/login?next=/profile" className="inline-flex min-h-[56px] items-center rounded-2xl bg-primary px-6 font-extrabold text-primary-ink">
                    Me connecter pour tout sauvegarder
                </Link>
            </section>
        );
    }

    const xp = user.xp ?? 0;
    const lp = levelProgress(xp);
    const t = stats.data?.totals;
    const serverBadges = new Map<string, BadgeItem>((badges.data?.badges ?? []).map((b) => [b.code, b]));
    const allBadges = badges.data?.badges.length ? badges.data.badges : BADGES.map((b) => ({ code: b.code, name: b.name, description: b.description, earned: false, earnedAt: null }));
    const earnedCount = allBadges.filter((b) => b.earned).length;

    return (
        <div className="flex flex-col gap-4">
            <section className="card flex flex-col items-center gap-3 p-5 text-center sm:flex-row sm:text-left">
                <span aria-hidden="true" className="flex h-24 w-24 items-center justify-center rounded-full bg-surface-2 text-6xl">
                    {avatarEmoji(user.avatarId)}
                </span>
                <div className="flex w-full flex-1 flex-col gap-2">
                    {editing ? (
                        <form
                            className="flex flex-wrap items-end gap-2"
                            onSubmit={(e: FormEvent) => {
                                e.preventDefault();
                                if (!isPseudo(pseudo)) return toast('Le pseudo doit faire de 3 à 16 caractères : lettres sans accent, chiffres, _ ou -.', 'error');
                                patch.mutate({ pseudo: pseudo.trim() });
                            }}
                        >
                            <div className="flex flex-1 flex-col">
                                <label htmlFor="pseudo" className="label">
                                    Nouveau pseudo
                                </label>
                                <input id="pseudo" className="field" maxLength={16} value={pseudo} onChange={(e) => setPseudo(e.target.value)} />
                            </div>
                            <Button type="submit" size="sm" disabled={patch.isPending}>
                                Enregistrer
                            </Button>
                            <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(false)}>
                                Annuler
                            </Button>
                        </form>
                    ) : (
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-3xl font-black">{user.pseudo}</h1>
                            {!user.isChild ? (
                                <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>
                                    ✏️ Changer
                                </Button>
                            ) : null}
                        </div>
                    )}
                    <p className="font-bold">
                        Niveau {lp.level} · {formatNumber(xp)} XP
                    </p>
                    <ProgressBar value={lp.inLevel} max={lp.span} label={`Encore ${lp.span - lp.inLevel} XP avant le niveau ${lp.level + 1}`} />
                    {user.guest ? (
                        <Link to="/save" className="font-bold underline">
                            ☁️ Sauvegarder ma progression
                        </Link>
                    ) : null}
                </div>
            </section>

            <section aria-labelledby="avatar-title" className="card p-4">
                <h2 id="avatar-title" className="mb-2 text-xl font-black">
                    Mon avatar
                </h2>
                <ul className="grid grid-cols-4 gap-2 sm:grid-cols-8">
                    {AVATARS.map((a) => {
                        const locked = lp.level < a.minLevel;
                        const active = (user.avatarId ?? 'owl') === a.id;
                        return (
                            <li key={a.id}>
                                <button
                                    type="button"
                                    disabled={locked || patch.isPending}
                                    aria-pressed={active}
                                    aria-label={locked ? `${a.name}, débloqué au niveau ${a.minLevel}` : a.name}
                                    onClick={() => patch.mutate({ avatarId: a.id })}
                                    className={`flex min-h-[64px] w-full flex-col items-center justify-center rounded-2xl border-2 text-3xl ${active ? 'border-primary bg-surface-2' : 'border-border'} ${locked ? 'opacity-50' : ''}`}
                                >
                                    <span aria-hidden="true">{locked ? '🔒' : a.emoji}</span>
                                    {locked ? <span className="text-xs font-bold">Niv. {a.minLevel}</span> : null}
                                </button>
                            </li>
                        );
                    })}
                </ul>
            </section>

            <section aria-labelledby="stats-title" className="card p-4">
                <h2 id="stats-title" className="mb-2 text-xl font-black">
                    Mes statistiques
                </h2>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <Stat label="Parties Arcade" value={formatNumber(t?.sessionsArcade ?? 0)} />
                    <Stat label="Questions d’entraînement" value={formatNumber(t?.questionsTraining ?? 0)} />
                    <Stat label="Précision Arcade" value={`${Math.round(t?.avgAccuracyArcade ?? 0)} %`} />
                    <Stat label="Série de jours" value={`🔥 ${t?.streakDays ?? 0}`} />
                </div>
            </section>

            {progress.data?.progress.length ? (
                <section aria-labelledby="prog-title" className="card p-4">
                    <h2 id="prog-title" className="mb-2 text-xl font-black">
                        Ma progression
                    </h2>
                    <ul className="flex flex-col gap-2">
                        {progress.data.progress.map((p) => {
                            const m = exerciseMeta(p.exerciseCode);
                            return (
                                <li key={p.exerciseCode} className="flex flex-wrap items-center gap-3 rounded-2xl bg-surface-2 px-3 py-2">
                                    <span aria-hidden="true" className="text-2xl">
                                        {exerciseEmoji(m?.icon ?? '')}
                                    </span>
                                    <span className="flex-1 font-bold">{m?.name ?? p.exerciseCode}</span>
                                    <span className="text-sm">
                                        🏆 {formatNumber(p.bestScoreArcade ?? 0)} · niv. {p.maxLevelArcade ?? 0}/15 · 🛠️ {p.trainingQuestions ?? 0} Q
                                    </span>
                                    {p.lastPlayed ? <span className="text-xs text-ink-soft">{formatDate(p.lastPlayed)}</span> : null}
                                </li>
                            );
                        })}
                    </ul>
                </section>
            ) : null}

            <section aria-labelledby="badges-title" className="card p-4">
                <h2 id="badges-title" className="mb-2 text-xl font-black">
                    Mes badges ({earnedCount}/{allBadges.length})
                </h2>
                <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-7">
                    {allBadges.map((b) => {
                        const def = badgeDef(b.code);
                        const earned = serverBadges.get(b.code)?.earned ?? b.earned;
                        return (
                            <li
                                key={b.code}
                                className={`flex flex-col items-center gap-1 rounded-2xl border-2 p-2 text-center ${earned ? 'border-accent bg-surface-2' : 'border-border opacity-60'}`}
                                title={b.description || def.description}
                            >
                                <span aria-hidden="true" className={`text-3xl ${earned ? '' : 'grayscale'}`}>
                                    {earned ? def.emoji : '🔒'}
                                </span>
                                <span className="text-sm font-bold leading-tight">{b.name || def.name}</span>
                                <span className="sr-only">{earned ? 'obtenu' : `à gagner : ${b.description || def.description}`}</span>
                            </li>
                        );
                    })}
                </ul>
            </section>
        </div>
    );
}
