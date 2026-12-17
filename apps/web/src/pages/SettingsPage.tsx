import { useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, THEMES, themes, type ThemeName } from '@ludoskul/ui';
import { Modal } from '../components/Modal.js';
import { OtpInput } from '../components/OtpInput.js';
import { errorMessage } from '../lib/api/client.js';
import { attestation, endpoints, type OAuthProvider } from '../lib/api/endpoints.js';
import { formatDate } from '../lib/format.js';
import { startOAuth } from '../lib/oauth.js';
import { sounds } from '../lib/sound.js';
import { clearLocalData } from '../lib/storage.js';
import { useAuth } from '../stores/authStore.js';
import { isOnline } from '../stores/netStore.js';
import { usePrefs, type FontScale, type MotionPref } from '../stores/prefsStore.js';
import { toast } from '../stores/toastStore.js';
import { InstallSettings } from '../pwa/InstallPrompt.js';

const THEME_EMOJI: Record<ThemeName, string> = { clair: '☀️', sombre: '🌙', jungle: '🌴', espace: '🚀', contraste: '◐' };
const PROVIDER_LABEL: Record<string, string> = { google: 'Google', apple: 'Apple', email: 'Email', phone: 'Téléphone', guest: 'Invité' };

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
    return (
        <section aria-labelledby={id} className="card flex flex-col gap-3 p-4">
            <h2 id={id} className="text-xl font-black">
                {title}
            </h2>
            {children}
        </section>
    );
}

function Choice<T extends string | number>({ value, current, onPick, children }: { value: T; current: T; onPick: (v: T) => void; children: ReactNode }) {
    const active = value === current;
    return (
        <button
            type="button"
            aria-pressed={active}
            onClick={() => onPick(value)}
            className={`min-h-[56px] rounded-2xl border-2 px-3 font-bold ${active ? 'border-primary bg-primary text-primary-ink' : 'border-border bg-surface text-ink'}`}
        >
            {children}
        </button>
    );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
    return (
        <label className="flex min-h-[56px] items-center gap-3 text-lg">
            <input type="checkbox" role="switch" className="h-7 w-7" checked={checked} onChange={(e) => onChange(e.target.checked)} />
            <span className="font-bold">{label}</span>
        </label>
    );
}

/**
 * Classement public (revue E5) : réservé aux comptes 15+ qui l'attestent ; jamais pour un invité
 * ni un profil enfant (choix du parent dans l'espace Famille).
 */
function RankingSection() {
    const user = useAuth((s) => s.user);
    const [busy, setBusy] = useState(false);
    if (!user || user.guest || user.isChild) return null;
    const on = Boolean(user.rankingPublic);
    const set = async (next: boolean) => {
        setBusy(true);
        try {
            const res = await endpoints.patchMe(next ? { ...attestation(true), rankingPublic: true } : { rankingPublic: false });
            useAuth.setState({ user: { ...user, rankingPublic: res.rankingPublic ?? next } });
            toast(next ? 'Ton pseudo apparaît dans le classement public.' : 'Ton pseudo est caché du classement public.', 'success');
        } catch (e) {
            toast(errorMessage(e), 'error');
        } finally {
            setBusy(false);
        }
    };
    return (
        <Section id="s-ranking" title="Classement public">
            <p>Ton rang est toujours calculé pour toi. Ici, tu choisis si ton pseudo est visible par les autres joueurs.</p>
            <label className="flex min-h-[56px] items-start gap-3 text-lg">
                <input type="checkbox" role="switch" className="mt-1 h-7 w-7" checked={on} disabled={busy} onChange={(e) => void set(e.target.checked)} />
                <span>
                    <strong>Afficher mon pseudo</strong>
                    <span className="block text-base">
                        En l’activant, je confirme avoir <strong>15 ans ou plus</strong> et accepter les{' '}
                        <Link to="/legal/cgu" className="underline">
                            conditions d’utilisation
                        </Link>
                        .
                    </span>
                </span>
            </label>
        </Section>
    );
}

function download(name: string, data: unknown) {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function DeleteAccount({ open, onClose }: { open: boolean; onClose: () => void }) {
    const navigate = useNavigate();
    const user = useAuth((s) => s.user);
    const logout = useAuth((s) => s.logout);
    const [confirm, setConfirm] = useState('');
    const [password, setPassword] = useState('');
    const [code, setCode] = useState('');
    const [codeSent, setCodeSent] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const guest = Boolean(user?.guest);

    const submit = async () => {
        setBusy(true);
        setError(null);
        try {
            const body = guest ? {} : codeSent && user?.email ? { otp: { email: user.email, code } } : { password };
            await endpoints.deleteMe(body);
            clearLocalData();
            await logout();
            toast('Ton compte a été supprimé. À bientôt peut-être !', 'success');
            navigate('/', { replace: true });
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setBusy(false);
        }
    };

    return (
        <Modal open={open} title="Supprimer mon compte" onClose={onClose}>
            <div className="flex flex-col gap-3">
                <p>
                    C’est <strong>définitif</strong> : progression, badges, scores et profils liés seront effacés. Pense à exporter tes données avant.
                </p>
                {!guest ? (
                    codeSent ? (
                        <OtpInput value={code} onChange={setCode} label="Code reçu par email" />
                    ) : (
                        <>
                            <label className="label" htmlFor="del-pwd">
                                Mot de passe (si ton compte en a un)
                            </label>
                            <input id="del-pwd" className="field" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
                            {user?.email ? (
                                <Button
                                    variant="secondary"
                                    size="sm"
                                    onClick={() =>
                                        void endpoints
                                            .emailCode(user.email as string, 'delete_account')
                                            .then(() => setCodeSent(true))
                                            .catch((e: unknown) => setError(errorMessage(e)))
                                    }
                                >
                                    Pas de mot de passe ? Recevoir un code par email
                                </Button>
                            ) : null}
                        </>
                    )
                ) : null}
                <label className="label" htmlFor="del-confirm">
                    Écris SUPPRIMER pour confirmer
                </label>
                <input id="del-confirm" className="field" autoComplete="off" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
                {error ? (
                    <p role="alert" className="rounded-2xl bg-danger px-4 py-2 font-bold text-danger-ink">
                        {error}
                    </p>
                ) : null}
                <Button variant="danger" block disabled={busy || confirm.trim().toUpperCase() !== 'SUPPRIMER'} onClick={() => void submit()}>
                    Supprimer définitivement
                </Button>
                <Button variant="ghost" block onClick={onClose}>
                    Annuler
                </Button>
            </div>
        </Modal>
    );
}

/** Réglages (FE-7) : thèmes, taille du texte, animations, sons, police, connexions, appareils, export, suppression. */
export default function SettingsPage() {
    const qc = useQueryClient();
    const navigate = useNavigate();
    const prefs = usePrefs();
    const user = useAuth((s) => s.user);
    const localGuest = useAuth((s) => s.localGuest);
    const logout = useAuth((s) => s.logout);
    const account = Boolean(user) && isOnline();
    const flags = useQuery({ queryKey: ['flags'], queryFn: endpoints.flags, staleTime: 5 * 60_000, retry: 0, enabled: account });
    const identities = useQuery({ queryKey: ['identities', user?.id], queryFn: endpoints.identities, enabled: account && !user?.guest });
    const devices = useQuery({ queryKey: ['devices', user?.id], queryFn: endpoints.devices, enabled: account });
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [resetOpen, setResetOpen] = useState(false);

    const setTheme = (theme: ThemeName) => {
        prefs.set({ theme });
        if (user && isOnline()) void endpoints.patchMe({ theme }).catch(() => undefined);
    };

    const unlink = useMutation({
        mutationFn: endpoints.unlinkIdentity,
        onSuccess: () => {
            toast('Moyen de connexion retiré.', 'success');
            void qc.invalidateQueries({ queryKey: ['identities'] });
        },
        onError: (e) => toast(errorMessage(e), 'error'),
    });
    const revoke = useMutation({
        mutationFn: endpoints.revokeDevice,
        onSuccess: () => {
            toast('Appareil déconnecté.', 'success');
            void qc.invalidateQueries({ queryKey: ['devices'] });
        },
        onError: (e) => toast(errorMessage(e), 'error'),
    });
    const exportData = useMutation({
        mutationFn: endpoints.exportData,
        onSuccess: (data) => download(`ludoskul-export-${new Date().toISOString().slice(0, 10)}.json`, data),
        onError: (e) => toast(errorMessage(e), 'error'),
    });

    const link = (p: OAuthProvider) => void startOAuth(p, 'link', '/settings').catch((e: unknown) => toast(errorMessage(e), 'error'));
    const linked = new Set((identities.data?.identities ?? []).map((i) => i.provider));

    return (
        <div className="flex flex-col gap-4">
            <h1 className="text-3xl font-black">
                <span aria-hidden="true">⚙️ </span>Réglages
            </h1>

            <Section id="s-theme" title="Thème">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                    {themes.map((t) => (
                        <Choice key={t} value={t} current={prefs.theme} onPick={setTheme}>
                            <span aria-hidden="true">{THEME_EMOJI[t]} </span>
                            {THEMES[t].label}
                        </Choice>
                    ))}
                </div>
            </Section>

            <Section id="s-text" title="Lecture">
                <p className="font-bold">Taille du texte</p>
                <div className="grid grid-cols-3 gap-2">
                    {(
                        [
                            [1, 'Normale'],
                            [1.15, 'Grande'],
                            [1.3, 'Très grande'],
                        ] as Array<[FontScale, string]>
                    ).map(([v, l]) => (
                        <Choice key={v} value={v} current={prefs.fontScale} onPick={(fontScale) => prefs.set({ fontScale })}>
                            {l}
                        </Choice>
                    ))}
                </div>
                <Toggle label="Police plus facile à lire (lettres espacées)" checked={prefs.dyslexiaFont} onChange={(dyslexiaFont) => prefs.set({ dyslexiaFont })} />
            </Section>

            <Section id="s-motion" title="Animations et sons">
                <p className="font-bold">Animations</p>
                <div className="grid grid-cols-3 gap-2">
                    {(
                        [
                            ['auto', 'Automatique'],
                            ['on', 'Réduites'],
                            ['off', 'Complètes'],
                        ] as Array<[MotionPref, string]>
                    ).map(([v, l]) => (
                        <Choice key={v} value={v} current={prefs.reducedMotion} onPick={(reducedMotion) => prefs.set({ reducedMotion })}>
                            {l}
                        </Choice>
                    ))}
                </div>
                <p className="text-sm text-ink-soft">« Automatique » suit le réglage de ton appareil.</p>
                <Toggle
                    label="Sons du jeu"
                    checked={prefs.soundOn}
                    onChange={(soundOn) => {
                        prefs.set({ soundOn });
                        if (soundOn) sounds.tap();
                    }}
                />
            </Section>

            <RankingSection />

            {user && !user.guest ? (
                <Section id="s-login" title="Moyens de connexion">
                    <ul className="flex flex-col gap-2">
                        {(identities.data?.identities ?? []).map((i) => (
                            <li key={i.provider} className="flex flex-wrap items-center gap-2 rounded-2xl bg-surface-2 px-3 py-2">
                                <span className="flex-1 font-bold">
                                    {PROVIDER_LABEL[i.provider] ?? i.provider} <span className="font-normal text-ink-soft">{i.emailLower ?? i.phoneMasked ?? ''}</span>
                                </span>
                                <Button size="sm" variant="secondary" disabled={unlink.isPending || (identities.data?.identities.length ?? 0) <= 1} onClick={() => unlink.mutate(i.provider)}>
                                    Retirer
                                </Button>
                            </li>
                        ))}
                    </ul>
                    <div className="flex flex-wrap gap-2">
                        {flags.data?.providers?.google && !linked.has('google') ? (
                            <Button size="sm" variant="secondary" onClick={() => link('google')}>
                                Relier Google
                            </Button>
                        ) : null}
                        {flags.data?.providers?.apple && !linked.has('apple') ? (
                            <Button size="sm" variant="secondary" onClick={() => link('apple')}>
                                Relier Apple
                            </Button>
                        ) : null}
                    </div>
                </Section>
            ) : null}

            {user ? (
                <Section id="s-devices" title="Appareils connectés">
                    <ul className="flex flex-col gap-2">
                        {(devices.data?.devices ?? []).map((d) => (
                            <li key={d.id} className="flex flex-wrap items-center gap-2 rounded-2xl bg-surface-2 px-3 py-2">
                                <span className="flex-1">
                                    <strong>{d.label}</strong> {d.current ? '(cet appareil)' : ''}
                                    <span className="block text-sm text-ink-soft">Vu le {formatDate(d.lastSeenAt ?? d.createdAt)}</span>
                                </span>
                                {!d.current ? (
                                    <Button size="sm" variant="secondary" disabled={revoke.isPending} onClick={() => revoke.mutate(d.id)}>
                                        Déconnecter
                                    </Button>
                                ) : null}
                            </li>
                        ))}
                    </ul>
                </Section>
            ) : null}

            <Section id="s-app" title="Application">
                <InstallSettings />
            </Section>

            <Section id="s-data" title="Mes données">
                {user ? (
                    <Button variant="secondary" disabled={exportData.isPending || !isOnline()} onClick={() => exportData.mutate()}>
                        📦 Télécharger mes données (JSON)
                    </Button>
                ) : null}
                <Button variant="secondary" onClick={() => setResetOpen(true)}>
                    🧹 Effacer les données de cet appareil
                </Button>
                {user || localGuest ? (
                    <Button
                        variant="secondary"
                        onClick={() =>
                            void logout().then(() => {
                                toast('À bientôt ! 👋');
                                navigate('/', { replace: true });
                            })
                        }
                    >
                        Se déconnecter
                    </Button>
                ) : null}
                {user ? (
                    <Button variant="danger" onClick={() => setDeleteOpen(true)}>
                        Supprimer mon compte
                    </Button>
                ) : null}
            </Section>

            <DeleteAccount open={deleteOpen} onClose={() => setDeleteOpen(false)} />
            <Modal open={resetOpen} title="Effacer les données de cet appareil ?" onClose={() => setResetOpen(false)}>
                <p className="mb-3">Réglages, entraînements hors ligne non envoyés et profil invité local seront effacés de cet appareil. Ton compte en ligne n’est pas touché.</p>
                <div className="flex flex-col gap-2">
                    <Button
                        variant="danger"
                        block
                        onClick={() =>
                            void logout().then(() => {
                                clearLocalData();
                                window.location.assign('/');
                            })
                        }
                    >
                        Effacer
                    </Button>
                    <Button variant="ghost" block onClick={() => setResetOpen(false)}>
                        Annuler
                    </Button>
                </div>
            </Modal>
        </div>
    );
}
