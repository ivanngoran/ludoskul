import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Button } from '@ludoskul/ui';
import { exerciseMeta, type ExerciseCode } from '@ludoskul/shared/catalog';
import { Mascot } from '../components/Mascot.js';
import { Modal } from '../components/Modal.js';
import { avatarEmoji } from '../data/avatars.js';
import { useCatalog } from '../hooks/useCatalog.js';
import { useRankingSocket } from '../hooks/useRankingSocket.js';
import { errorMessage } from '../lib/api/client.js';
import { endpoints, type RankingPeriod } from '../lib/api/endpoints.js';
import type { RankingEntry } from '../lib/api/types.js';
import { formatNumber } from '../lib/format.js';
import { useAuth } from '../stores/authStore.js';
import { useNetStore } from '../stores/netStore.js';
import { useSync } from '../stores/syncStore.js';
import { toast } from '../stores/toastStore.js';

const PERIODS: Array<{ id: RankingPeriod; label: string }> = [
    { id: 'week', label: 'Cette semaine' },
    { id: 'month', label: 'Ce mois' },
    { id: 'all', label: 'Depuis toujours' },
];

const MEDALS = ['🥇', '🥈', '🥉'];

function flag(country: string | null | undefined): string {
    if (!country || !/^[A-Z]{2}$/.test(country)) return '';
    return String.fromCodePoint(...[...country].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

function Row({ e, onReport }: { e: RankingEntry; onReport?: (e: RankingEntry) => void }) {
    const me = e.isMe;
    return (
        <li className={`flex min-h-[56px] items-center gap-3 rounded-2xl px-3 py-2 ${me ? 'border-2 border-primary bg-surface-2' : ''}`} aria-current={me ? 'true' : undefined}>
            <span className="w-10 text-center text-xl font-black tabular-nums">{MEDALS[e.rank - 1] ?? e.rank}</span>
            <span aria-hidden="true" className="text-2xl">
                {avatarEmoji(e.avatarId)}
            </span>
            <span className="flex-1 truncate font-bold">
                {e.pseudo} {me ? <span className="text-sm">(toi)</span> : null}{' '}
                <span aria-label={e.country ? `pays ${e.country}` : undefined}>{flag(e.country)}</span>
            </span>
            <span className="text-right font-black tabular-nums">
                {formatNumber(e.score)}
                <span className="block text-xs font-bold text-ink-soft">{Math.round(e.accuracy)} %</span>
            </span>
            {onReport && !me ? (
                <button type="button" className="min-h-[48px] min-w-[48px] rounded-xl text-lg" aria-label={`Signaler ${e.pseudo}`} onClick={() => onReport(e)}>
                    <span aria-hidden="true">⚑</span>
                </button>
            ) : null}
        </li>
    );
}

/** Classement hebdomadaire (FE-4, 09) : top + moi + autour de moi, en direct (socket) avec repli polling 15 s. */
export default function RankingPage() {
    const params = useParams();
    const navigate = useNavigate();
    const { items } = useCatalog();
    const last = useSync((s) => s.lastPlayed.last);
    const user = useAuth((s) => s.user);
    const online = useNetStore((s) => s.apiReachable && s.browserOnline);
    const playable = items.filter((i) => i.playable);
    const fromParam = params.code ? exerciseMeta(params.code)?.code : undefined;
    const code: ExerciseCode = fromParam ?? last?.code ?? playable[0]?.code ?? 'ADD';
    const [period, setPeriod] = useState<RankingPeriod>('week');
    const [reporting, setReporting] = useState<RankingEntry | null>(null);
    const [comment, setComment] = useState('');

    const { live } = useRankingSocket(code, online && period === 'week' && Boolean(user), user?.pseudo);
    const ranking = useQuery({
        queryKey: ['ranking', code, period],
        queryFn: () => endpoints.ranking(code, period, 100),
        enabled: online,
        refetchInterval: live ? false : 15_000,
    });
    const around = useQuery({
        queryKey: ['ranking-me', code, period],
        queryFn: () => endpoints.rankingMe(code, period),
        enabled: online && Boolean(user),
        refetchInterval: live ? 60_000 : 15_000,
    });
    // Signalement par pseudo (09-§4 couche 4), jamais d'identifiant.
    const report = useMutation({
        mutationFn: (v: { pseudo: string; reason: 'pseudo' | 'score' }) =>
            endpoints.report(code, { pseudo: v.pseudo, reason: v.reason, ...(comment.trim() ? { comment: comment.trim().slice(0, 280) } : {}) }),
        onSuccess: () => {
            toast('Merci, ton signalement a été envoyé. Un adulte va vérifier.', 'success');
            setReporting(null);
            setComment('');
        },
        onError: (e) => toast(errorMessage(e), 'error'),
    });

    const meta = exerciseMeta(code);
    const entries = ranking.data?.entries ?? [];
    const me = ranking.data?.me ?? around.data?.me ?? null;
    const inTop = entries.some((e) => e.isMe);
    const aroundList = (around.data?.around ?? []).filter((e) => !entries.some((t) => t.rank === e.rank));

    return (
        <div className="flex flex-col gap-4">
            <header className="flex flex-wrap items-center gap-3">
                <h1 className="flex-1 text-3xl font-black">
                    <span aria-hidden="true">🏆 </span>Classement
                </h1>
                {online ? (
                    <span className="rounded-full bg-surface-2 px-3 py-1 text-sm font-bold" aria-live="polite">
                        {live ? '🟢 En direct' : '🔄 Mise à jour toutes les 15 s'}
                    </span>
                ) : null}
            </header>

            <div className="flex flex-col gap-2 sm:flex-row">
                <label className="sr-only" htmlFor="rk-exo">
                    Exercice
                </label>
                <select id="rk-exo" className="field sm:max-w-xs" value={code} onChange={(e) => navigate(`/ranking/${e.target.value}`, { replace: true })}>
                    {playable.map((i) => (
                        <option key={i.code} value={i.code}>
                            {i.name}
                        </option>
                    ))}
                </select>
                <div role="group" aria-label="Période" className="flex gap-2">
                    {PERIODS.map((p) => (
                        <button
                            key={p.id}
                            type="button"
                            aria-pressed={period === p.id}
                            onClick={() => setPeriod(p.id)}
                            className={`min-h-[48px] rounded-2xl border-2 px-3 font-bold ${period === p.id ? 'border-primary bg-primary text-primary-ink' : 'border-border bg-surface'}`}
                        >
                            {p.label}
                        </button>
                    ))}
                </div>
            </div>

            {!online ? (
                <section className="card flex flex-col items-center gap-2 p-6 text-center">
                    <Mascot mood="sleep" size={110} />
                    <p className="text-lg font-bold">Le classement a besoin d’internet. Reviens quand tu es connecté !</p>
                </section>
            ) : (
                <>
                    {user && me ? (
                        <section className="card flex items-center gap-4 p-4" aria-label="Ma place">
                            <span className="text-4xl font-black tabular-nums">{me.rank}e</span>
                            <div className="flex-1">
                                <p className="font-bold">
                                    {me.public ? `Ta place${period === 'week' ? ' cette semaine' : ''}` : 'Ton rang (privé)'}
                                </p>
                                {me.public ? null : <p className="text-sm text-ink-soft">Ton profil n’apparaît pas dans le top public : ce rang n’est visible que par toi.</p>}
                                <p className="text-ink-soft">
                                    {formatNumber(me.score)} pts{typeof me.delta === 'number' && me.delta !== 0 ? ` · ${me.delta > 0 ? '▲' : '▼'} ${Math.abs(me.delta)}` : ''}
                                </p>
                            </div>
                            <Link to={`/play/${code}/arcade`} className="inline-flex min-h-[52px] items-center rounded-2xl bg-accent px-4 font-extrabold text-accent-ink">
                                Améliorer ▶
                            </Link>
                        </section>
                    ) : user ? (
                        <p className="card p-4 font-bold">Joue une partie Arcade {meta ? `de « ${meta.name} »` : ''} pour entrer dans le classement !</p>
                    ) : (
                        <p className="card p-4 font-bold">
                            <Link to="/login?next=/ranking" className="underline">
                                Connecte-toi
                            </Link>{' '}
                            pour voir ta place.
                        </p>
                    )}

                    <section aria-labelledby="top-title" className="card p-3">
                        <h2 id="top-title" className="mb-2 px-1 text-xl font-black">
                            Top {meta ? `— ${meta.name}` : ''}
                        </h2>
                        {ranking.isLoading ? (
                            <p className="p-3">Chargement…</p>
                        ) : entries.length ? (
                            <ol className="flex flex-col gap-1">
                                {entries.map((e) => (
                                    <Row key={`${e.rank}-${e.pseudo}`} e={e} onReport={user ? setReporting : undefined} />
                                ))}
                            </ol>
                        ) : (
                            <p className="p-3 text-lg">Personne n’a encore joué cette semaine. Sois le premier ou la première ! 🚀</p>
                        )}
                    </section>

                    {user && !inTop && aroundList.length ? (
                        <section aria-labelledby="around-title" className="card p-3">
                            <h2 id="around-title" className="mb-2 px-1 text-xl font-black">
                                Autour de toi
                            </h2>
                            <ol className="flex flex-col gap-1">
                                {aroundList.map((e) => (
                                    <Row key={`a-${e.rank}-${e.pseudo}`} e={e} onReport={setReporting} />
                                ))}
                            </ol>
                        </section>
                    ) : null}
                    <p className="text-sm text-ink-soft">Les profils enfants n’apparaissent dans le top public qu’avec l’accord d’un parent. Le classement repart à zéro chaque lundi.</p>
                </>
            )}

            <Modal open={Boolean(reporting)} title={`Signaler ${reporting?.pseudo ?? ''}`} onClose={() => setReporting(null)}>
                <p className="mb-3">Qu’est-ce qui ne va pas ?</p>
                <label htmlFor="rk-comment" className="mb-1 block font-bold">
                    Tu peux préciser (facultatif)
                </label>
                <textarea id="rk-comment" className="field mb-3 w-full" rows={2} maxLength={280} value={comment} onChange={(e) => setComment(e.target.value)} />
                <div className="flex flex-col gap-2">
                    <Button variant="secondary" block disabled={report.isPending} onClick={() => reporting && report.mutate({ pseudo: reporting.pseudo, reason: 'pseudo' })}>
                        Pseudo pas gentil
                    </Button>
                    <Button variant="secondary" block disabled={report.isPending} onClick={() => reporting && report.mutate({ pseudo: reporting.pseudo, reason: 'score' })}>
                        Score bizarre
                    </Button>
                    <Button variant="ghost" block onClick={() => setReporting(null)}>
                        Annuler
                    </Button>
                </div>
            </Modal>
        </div>
    );
}
