import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@ludoskul/ui';
import { PSEUDO_NOT_ALLOWED_MESSAGE, moderatePseudo } from '@ludoskul/shared';
import { Mascot } from '../components/Mascot.js';
import { Modal } from '../components/Modal.js';
import { QrCode } from '../components/QrCode.js';
import { useCountdown } from '../hooks/useCountdown.js';
import { errorMessage } from '../lib/api/client.js';
import { endpoints } from '../lib/api/endpoints.js';
import type { Child } from '../lib/api/types.js';
import { isPseudo } from '../lib/phone.js';
import { useAuth } from '../stores/authStore.js';
import { toast } from '../stores/toastStore.js';

function InviteModal({ child, onClose }: { child: Child | null; onClose: () => void }) {
    const [token, setToken] = useState<string | null>(null);
    const { left, restart } = useCountdown(0);
    const invite = useMutation({
        mutationFn: (id: string) => endpoints.familyInvite(id),
        onSuccess: (r) => {
            setToken(r.token);
            restart(r.expiresIn ?? 600);
        },
        onError: (e) => toast(errorMessage(e), 'error'),
    });
    const link = token ? `${window.location.origin}/family/join?token=${encodeURIComponent(token)}` : '';
    const expired = token !== null && left === 0;

    return (
        <Modal
            open={Boolean(child)}
            title={`Connecter ${child?.pseudo ?? ''} sur un appareil`}
            onClose={() => {
                setToken(null);
                onClose();
            }}
        >
            {!token || expired ? (
                <div className="flex flex-col gap-3">
                    <p>Génère un code famille à usage unique, valable 10 minutes. Ton enfant le scanne ou l’ouvre sur sa tablette.</p>
                    {expired ? <p className="font-bold">Ce code a expiré : génères-en un nouveau.</p> : null}
                    <Button block disabled={invite.isPending} onClick={() => child && invite.mutate(child.id)}>
                        Générer le code famille
                    </Button>
                </div>
            ) : (
                <div className="flex flex-col items-center gap-3 text-center">
                    <QrCode text={link} label={`QR code famille pour ${child?.pseudo ?? 'ton enfant'}`} />
                    <p className="font-bold" aria-live="polite">
                        Valable encore {Math.floor(left / 60)} min {String(left % 60).padStart(2, '0')} s
                    </p>
                    <p className="text-sm text-ink-soft">Pas d’appareil photo ? Sur l’appareil de l’enfant, ouvre « Code famille » et colle ce code :</p>
                    <code className="w-full break-all rounded-xl bg-surface-2 p-2 text-sm">{token}</code>
                    <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                            void navigator.clipboard?.writeText(token).then(
                                () => toast('Code copié ✓', 'success'),
                                () => toast('Copie impossible : sélectionne le code à la main.', 'error'),
                            );
                        }}
                    >
                        Copier le code
                    </Button>
                </div>
            )}
        </Modal>
    );
}

/** Espace famille (FE-6) : profils enfants, création avec consentement parental, code famille/QR, classement public. */
export default function FamilyPage() {
    const qc = useQueryClient();
    const user = useAuth((s) => s.user);
    const children = useQuery({ queryKey: ['children', user?.id], queryFn: endpoints.children, enabled: Boolean(user) && !user?.isChild && !user?.guest });
    const [pseudo, setPseudo] = useState('');
    const [birthYear, setBirthYear] = useState('');
    const [consent, setConsent] = useState(false);
    const [inviteFor, setInviteFor] = useState<Child | null>(null);
    const [deleting, setDeleting] = useState<Child | null>(null);
    const [error, setError] = useState<string | null>(null);

    const refresh = () => qc.invalidateQueries({ queryKey: ['children'] });
    const create = useMutation({
        mutationFn: () => endpoints.createChild(pseudo.trim(), Number(birthYear)),
        onSuccess: (r) => {
            toast(`Profil de ${r.child.pseudo} créé 🎉`, 'success');
            setPseudo('');
            setBirthYear('');
            setConsent(false);
            void refresh();
        },
        onError: (e) => setError(errorMessage(e)),
    });
    const patch = useMutation({
        mutationFn: (v: { id: string; on: boolean }) => endpoints.patchChild(v.id, v.on),
        onSuccess: () => void refresh(),
        onError: (e) => toast(errorMessage(e), 'error'),
    });
    const remove = useMutation({
        mutationFn: (id: string) => endpoints.deleteChild(id),
        onSuccess: () => {
            toast('Profil supprimé.', 'success');
            setDeleting(null);
            void refresh();
        },
        onError: (e) => toast(errorMessage(e), 'error'),
    });

    if (!user || user.guest || user.isChild) {
        return (
            <section className="card flex flex-col items-center gap-3 p-6 text-center">
                <Mascot mood="think" size={110} />
                <h1 className="text-2xl font-black">Espace famille</h1>
                <p className="text-lg">L’espace famille est réservé aux comptes parents.</p>
                <Link to={user?.guest ? '/save' : '/login?next=/family'} className="inline-flex min-h-[56px] items-center rounded-2xl bg-primary px-6 font-extrabold text-primary-ink">
                    {user?.guest ? 'Créer mon compte' : 'Me connecter'}
                </Link>
            </section>
        );
    }

    const thisYear = new Date().getFullYear();
    const year = Number(birthYear);

    return (
        <div className="flex flex-col gap-4">
            <h1 className="text-3xl font-black">
                <span aria-hidden="true">👨‍👩‍👧 </span>Ma famille
            </h1>

            <section aria-labelledby="kids-title" className="card p-4">
                <h2 id="kids-title" className="mb-2 text-xl font-black">
                    Profils enfants
                </h2>
                {children.isLoading ? (
                    <p>Chargement…</p>
                ) : children.data?.children.length ? (
                    <ul className="flex flex-col gap-3">
                        {children.data.children.map((c) => (
                            <li key={c.id} className="flex flex-col gap-2 rounded-2xl bg-surface-2 p-3">
                                <div className="flex flex-wrap items-center gap-2">
                                    <p className="flex-1 text-lg font-black">
                                        {c.pseudo} <span className="text-sm font-bold text-ink-soft">· niveau {c.level ?? 1} · {c.xp ?? 0} XP</span>
                                    </p>
                                    <Button size="sm" onClick={() => setInviteFor(c)}>
                                        Code famille / QR
                                    </Button>
                                    <Button size="sm" variant="danger" onClick={() => setDeleting(c)}>
                                        Supprimer
                                    </Button>
                                </div>
                                <label className="flex min-h-[48px] items-center gap-3">
                                    <input
                                        type="checkbox"
                                        className="h-6 w-6"
                                        checked={Boolean(c.rankingPublic)}
                                        disabled={patch.isPending}
                                        onChange={(e) => patch.mutate({ id: c.id, on: e.target.checked })}
                                    />
                                    <span>Afficher {c.pseudo} dans le classement public (pseudo uniquement)</span>
                                </label>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className="text-lg">Aucun profil enfant pour l’instant.</p>
                )}
            </section>

            <section aria-labelledby="new-kid" className="card p-4">
                <h2 id="new-kid" className="mb-2 text-xl font-black">
                    Ajouter un enfant
                </h2>
                <form
                    className="flex flex-col gap-3"
                    onSubmit={(e: FormEvent) => {
                        e.preventDefault();
                        setError(null);
                        if (moderatePseudo(pseudo.trim())) return setError(PSEUDO_NOT_ALLOWED_MESSAGE);
                        if (!isPseudo(pseudo)) return setError('Le pseudo doit faire de 3 à 16 caractères : lettres sans accent, chiffres, _ ou -.');
                        if (!year || year < thisYear - 18 || year > thisYear - 3) return setError('Indique une année de naissance plausible.');
                        if (!consent) return setError('Ton accord de parent est nécessaire pour créer le profil.');
                        create.mutate();
                    }}
                >
                    <label className="label" htmlFor="kid-pseudo">
                        Pseudo de l’enfant (jamais son vrai nom)
                    </label>
                    <input id="kid-pseudo" className="field" maxLength={16} value={pseudo} onChange={(e) => setPseudo(e.target.value)} />
                    <label className="label" htmlFor="kid-year">
                        Année de naissance (approximative)
                    </label>
                    <input id="kid-year" className="field" inputMode="numeric" maxLength={4} value={birthYear} onChange={(e) => setBirthYear(e.target.value.replace(/\D/g, ''))} />
                    <label className="flex min-h-[48px] items-start gap-3">
                        <input type="checkbox" className="mt-1 h-6 w-6" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
                        <span>
                            Je suis le parent ou le responsable légal de cet enfant et j’accepte qu’il utilise Ludoskul selon la{' '}
                            <Link to="/legal/confidentialite" className="underline">
                                politique de confidentialité
                            </Link>
                            . Aucun email ni téléphone de l’enfant n’est demandé.
                        </span>
                    </label>
                    {error ? (
                        <p role="alert" className="rounded-2xl bg-danger px-4 py-2 font-bold text-danger-ink">
                            {error}
                        </p>
                    ) : null}
                    <Button type="submit" disabled={create.isPending}>
                        Créer le profil
                    </Button>
                </form>
            </section>

            <InviteModal child={inviteFor} onClose={() => setInviteFor(null)} />
            <Modal open={Boolean(deleting)} title={`Supprimer le profil de ${deleting?.pseudo ?? ''} ?`} onClose={() => setDeleting(null)}>
                <p className="mb-3">Toute sa progression, ses badges et ses scores seront effacés définitivement. Pense à exporter ses données avant, depuis les réglages.</p>
                <div className="flex flex-col gap-2">
                    <Button variant="danger" block disabled={remove.isPending} onClick={() => deleting && remove.mutate(deleting.id)}>
                        Oui, supprimer définitivement
                    </Button>
                    <Button variant="ghost" block onClick={() => setDeleting(null)}>
                        Annuler
                    </Button>
                </div>
            </Modal>
        </div>
    );
}
