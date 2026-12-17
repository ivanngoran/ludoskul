import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@ludoskul/ui';
import { AdultCheck } from '../components/AdultCheck.js';
import { Mascot } from '../components/Mascot.js';
import { OtpStep } from '../components/OtpStep.js';
import { PhoneInput } from '../components/PhoneInput.js';
import { errorMessage } from '../lib/api/client.js';
import { attestation, endpoints, type OAuthProvider } from '../lib/api/endpoints.js';
import type { OtpSent } from '../lib/api/types.js';
import { startOAuth } from '../lib/oauth.js';
import { countryByIso, isEmail, maskPhone, toE164 } from '../lib/phone.js';
import { useAuth } from '../stores/authStore.js';
import { toast } from '../stores/toastStore.js';

type Method = 'choose' | 'email' | 'phone';

/** Sauvegarde d'un invité (FE-2.2) : upgrade sans perte d'XP ni de progression (POST /api/auth/guest/upgrade). */
export default function SavePage() {
    const navigate = useNavigate();
    const user = useAuth((s) => s.user);
    const localGuest = useAuth((s) => s.localGuest);
    const setSession = useAuth((s) => s.setSession);
    const flags = useQuery({ queryKey: ['flags'], queryFn: endpoints.flags, staleTime: 5 * 60_000, retry: 0 });
    const providers = flags.data?.providers ?? {};

    const [method, setMethod] = useState<Method>('choose');
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const [adult, setAdult] = useState(false);
    const [email, setEmail] = useState('');
    const [country, setCountry] = useState('CI');
    const [phoneRaw, setPhoneRaw] = useState('');
    const [phone, setPhone] = useState<string | null>(null);
    const [sent, setSent] = useState<OtpSent | null>(null);

    if (user && !user.guest) {
        return (
            <section className="card flex flex-col items-center gap-3 p-6 text-center">
                <Mascot mood="cheer" size={120} />
                <h1 className="text-2xl font-black">Ta progression est déjà sauvegardée ☁️✓</h1>
                <Link to="/play" className="inline-flex min-h-[56px] items-center rounded-2xl bg-primary px-6 font-extrabold text-primary-ink">
                    Retour aux jeux
                </Link>
            </section>
        );
    }

    if (!user && localGuest) {
        return (
            <section className="card flex flex-col items-center gap-3 p-6 text-center">
                <Mascot mood="think" size={120} />
                <h1 className="text-2xl font-black">Tu joues hors ligne</h1>
                <p className="text-lg">Pour sauvegarder, connecte-toi quand tu as internet : tes entraînements faits hors ligne seront envoyés automatiquement.</p>
                <Link to="/login?next=/play" className="inline-flex min-h-[56px] items-center rounded-2xl bg-primary px-6 font-extrabold text-primary-ink">
                    Me connecter
                </Link>
            </section>
        );
    }

    const run = async (fn: () => Promise<void>) => {
        setBusy(true);
        setError(null);
        try {
            await fn();
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setBusy(false);
        }
    };

    const finish = async (tokens: Awaited<ReturnType<typeof endpoints.guestUpgrade>>) => {
        await setSession(tokens);
        toast('Ta progression est sauvegardée ☁️✓', 'success');
        navigate('/play', { replace: true });
    };

    const oauth = (p: OAuthProvider) => run(() => startOAuth(p, 'upgrade', '/play'));

    return (
        <section className="mx-auto flex max-w-md flex-col gap-4">
            <div className="card flex flex-col items-center gap-2 p-5 text-center">
                <Mascot mood="happy" size={110} />
                <h1 className="text-3xl font-black">Sauvegarder ma progression</h1>
                <p className="text-lg">
                    Garde ton XP, tes badges et tes scores, même sur un autre appareil. Ton pseudo <strong>{user?.pseudo}</strong> reste le même.
                </p>
            </div>
            <div className="card flex flex-col gap-3 p-5">
                {error ? (
                    <p role="alert" className="rounded-2xl bg-danger px-4 py-2 font-bold text-danger-ink">
                        {error}
                    </p>
                ) : null}
                {method === 'choose' ? (
                    <>
                        {providers.google ? (
                            <Button size="lg" variant="secondary" block disabled={busy} onClick={() => void oauth('google')}>
                                Avec Google
                            </Button>
                        ) : null}
                        {providers.apple ? (
                            <Button size="lg" variant="secondary" block disabled={busy} onClick={() => void oauth('apple')}>
                                Avec Apple
                            </Button>
                        ) : null}
                        {providers.email !== false ? (
                            <Button size="lg" variant="secondary" block onClick={() => setMethod('email')}>
                                ✉️ Avec un email
                            </Button>
                        ) : null}
                        {providers.phone !== false ? (
                            <Button size="lg" variant="secondary" block onClick={() => setMethod('phone')}>
                                💬 Avec un téléphone / WhatsApp
                            </Button>
                        ) : null}
                        <p className="text-sm text-ink-soft">Moins de 15 ans ? Utilise l’email ou le téléphone d’un parent, avec son accord.</p>
                    </>
                ) : method === 'email' ? (
                    sent ? (
                        <OtpStep
                            target={email}
                            sent={sent}
                            changeLabel="Changer d’adresse"
                            onChangeTarget={() => setSent(null)}
                            onResend={() => endpoints.emailCode(email.trim(), 'link')}
                            extra={<AdultCheck checked={adult} onChange={setAdult} label="Pour le classement public :" />}
                            onVerify={async (code) => finish(await endpoints.guestUpgrade({ type: 'email', email: email.trim(), code }, attestation(adult)))}
                        />
                    ) : (
                        <form
                            className="flex flex-col gap-3"
                            onSubmit={(e: FormEvent) => {
                                e.preventDefault();
                                if (!isEmail(email)) return setError('Cette adresse email ne semble pas valide.');
                                void run(async () => setSent(await endpoints.emailCode(email.trim(), 'link')));
                            }}
                        >
                            <label className="label" htmlFor="save-email">
                                Adresse email
                            </label>
                            <input id="save-email" className="field" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
                            <Button type="submit" size="lg" block disabled={busy}>
                                Envoyer le code
                            </Button>
                        </form>
                    )
                ) : sent && phone ? (
                    <OtpStep
                        target={maskPhone(phone)}
                        sent={sent}
                        allowSms
                        changeLabel="Changer de numéro"
                        onChangeTarget={() => setSent(null)}
                        onResend={(ch) => endpoints.phoneCode(phone, ch ?? 'auto')}
                        extra={<AdultCheck checked={adult} onChange={setAdult} label="Pour le classement public :" />}
                        onVerify={async (code) => finish(await endpoints.guestUpgrade({ type: 'phone', phone, code }, attestation(adult)))}
                    />
                ) : (
                    <form
                        className="flex flex-col gap-3"
                        onSubmit={(e: FormEvent) => {
                            e.preventDefault();
                            const e164 = toE164(countryByIso(country), phoneRaw);
                            if (!e164) return setError('Ce numéro ne semble pas valide. Vérifie l’indicatif du pays et les chiffres.');
                            setPhone(e164);
                            void run(async () => setSent(await endpoints.phoneCode(e164, 'auto')));
                        }}
                    >
                        <PhoneInput country={country} onCountry={setCountry} value={phoneRaw} onChange={setPhoneRaw} />
                        <Button type="submit" size="lg" block disabled={busy}>
                            Recevoir le code
                        </Button>
                    </form>
                )}
                {method !== 'choose' ? (
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                            setSent(null);
                            setError(null);
                            setMethod('choose');
                        }}
                    >
                        ← Autres moyens
                    </Button>
                ) : null}
            </div>
        </section>
    );
}
