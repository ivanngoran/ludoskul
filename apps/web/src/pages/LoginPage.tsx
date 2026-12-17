import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@ludoskul/ui';
import { AdultCheck } from '../components/AdultCheck.js';
import { Mascot } from '../components/Mascot.js';
import { OtpStep } from '../components/OtpStep.js';
import { PhoneInput } from '../components/PhoneInput.js';
import { PSEUDO_NOT_ALLOWED_MESSAGE, moderatePseudo } from '@ludoskul/shared';
import { errorMessage } from '../lib/api/client.js';
import { attestation, endpoints, type OAuthProvider } from '../lib/api/endpoints.js';
import type { ConfigFlags, OtpSent, SessionTokens } from '../lib/api/types.js';
import { safeNext } from '../lib/authFlow.js';
import { startOAuth } from '../lib/oauth.js';
import { countryByIso, isEmail, isPseudo, isStrongPassword, maskPhone, toE164 } from '../lib/phone.js';
import { useAuth } from '../stores/authStore.js';
import { toast } from '../stores/toastStore.js';

type View = 'home' | 'email' | 'phone' | 'password' | 'register' | 'forgot';

const DEFAULT_PROVIDERS: NonNullable<ConfigFlags['providers']> = { google: false, apple: false, email: true, phone: true, guest: true };

function ErrorLine({ text }: { text: string | null }) {
    if (!text) return null;
    return (
        <p role="alert" className="rounded-2xl bg-danger px-4 py-2 font-bold text-danger-ink">
            {text}
        </p>
    );
}

function Field({ id, label, children, hint }: { id: string; label: string; children: ReactNode; hint?: string }) {
    return (
        <div className="flex flex-col gap-1">
            <label className="label" htmlFor={id}>
                {label}
            </label>
            {children}
            {hint ? <p className="text-sm text-ink-soft">{hint}</p> : null}
        </div>
    );
}

/** Écran de connexion (08b-§6, FE-2.1) : Google, Apple, email (code), téléphone/WhatsApp, mot de passe parent, invité. */
export default function LoginPage({ initialView = 'home' }: { initialView?: View }) {
    const [params] = useSearchParams();
    const next = safeNext(params.get('next'));
    const navigate = useNavigate();
    const setSession = useAuth((s) => s.setSession);
    const playAsGuest = useAuth((s) => s.playAsGuest);
    const sessionExpired = useAuth((s) => s.sessionExpired);
    const flags = useQuery({ queryKey: ['flags'], queryFn: endpoints.flags, staleTime: 5 * 60_000, retry: 0 });
    const providers = { ...DEFAULT_PROVIDERS, ...(flags.data?.providers ?? {}) };

    const [view, setView] = useState<View>(initialView);
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    // Email (code)
    const [email, setEmail] = useState('');
    const [emailSent, setEmailSent] = useState<OtpSent | null>(null);
    const [pseudo, setPseudo] = useState('');
    // Téléphone
    const [country, setCountry] = useState('CI');
    const [phoneRaw, setPhoneRaw] = useState('');
    const [phone, setPhone] = useState<string | null>(null);
    const [phoneSent, setPhoneSent] = useState<OtpSent | null>(null);
    // Attestation 15+ pour un compte créé par code (email / téléphone).
    const [adult, setAdult] = useState(false);
    // Inscription parent : étape « code reçu par email ».
    const [registerSent, setRegisterSent] = useState<OtpSent | null>(null);
    // Mot de passe
    const [ident, setIdent] = useState('');
    const [password, setPassword] = useState('');
    const [birthYear, setBirthYear] = useState('');
    const [accept, setAccept] = useState(false);
    // Mot de passe oublié
    const [resetSent, setResetSent] = useState(false);
    const [resetCode, setResetCode] = useState('');

    const go = (v: View) => {
        setError(null);
        setView(v);
    };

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

    const done = async (tokens: Parameters<typeof setSession>[0]) => {
        await setSession(tokens);
        navigate(next, { replace: true });
    };

    const guest = () =>
        run(async () => {
            const mode = await playAsGuest();
            navigate(mode === 'local' ? '/play?offline=1' : next, { replace: true });
        });

    const oauth = (p: OAuthProvider) => run(() => startOAuth(p, 'login', next));

    let body: ReactNode;
    if (view === 'home') {
        body = (
            <div className="flex flex-col gap-3">
                {providers.google ? (
                    <Button size="lg" variant="secondary" block disabled={busy} onClick={() => void oauth('google')}>
                        <span aria-hidden="true" className="mr-2 font-black text-[#4285F4]">
                            G
                        </span>
                        Continuer avec Google
                    </Button>
                ) : null}
                {providers.apple ? (
                    <button
                        type="button"
                        disabled={busy}
                        onClick={() => void oauth('apple')}
                        className="flex min-h-[64px] w-full items-center justify-center rounded-3xl border-2 border-black bg-black px-6 text-xl font-extrabold text-white"
                    >
                        <svg aria-hidden="true" viewBox="0 0 24 24" className="mr-2 h-6 w-6" fill="currentColor">
                            <path d="M16.4 12.6c0-2.4 2-3.5 2-3.6-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.1-2.8.9-3.5.9-.7 0-1.8-.8-3-.8-1.5 0-3 .9-3.8 2.3-1.6 2.8-.4 7 1.2 9.3.8 1.1 1.7 2.4 2.9 2.3 1.2 0 1.6-.7 3-.7s1.8.7 3 .7c1.3 0 2.1-1.1 2.8-2.3.9-1.3 1.3-2.6 1.3-2.6s-2.5-1-2.5-3.7zM14.2 5.6c.6-.8 1.1-1.8 1-2.9-.9 0-2.1.6-2.7 1.4-.6.7-1.1 1.8-1 2.8 1 .1 2.1-.5 2.7-1.3z" />
                        </svg>
                        Continuer avec Apple
                    </button>
                ) : null}
                {providers.email ? (
                    <Button size="lg" variant="secondary" block onClick={() => go('email')}>
                        <span aria-hidden="true" className="mr-2">
                            ✉️
                        </span>
                        Email
                    </Button>
                ) : null}
                {providers.phone ? (
                    <Button size="lg" variant="secondary" block onClick={() => go('phone')}>
                        <span aria-hidden="true" className="mr-2">
                            💬
                        </span>
                        Téléphone / WhatsApp
                    </Button>
                ) : null}
                {providers.guest !== false ? (
                    <Button size="lg" block disabled={busy} onClick={() => void guest()}>
                        Jouer sans compte ▶
                    </Button>
                ) : null}
                <div className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-base font-bold">
                    <button type="button" className="min-h-[48px] underline" onClick={() => go('password')}>
                        Parent : mot de passe
                    </button>
                    <button type="button" className="min-h-[48px] underline" onClick={() => go('register')}>
                        Créer un compte parent
                    </button>
                </div>
            </div>
        );
    } else if (view === 'email') {
        body = emailSent ? (
            <OtpStep
                target={email}
                sent={emailSent}
                askPseudo
                pseudo={pseudo}
                onPseudo={setPseudo}
                changeLabel="Changer d’adresse"
                onChangeTarget={() => setEmailSent(null)}
                onResend={() => endpoints.emailCode(email.trim())}
                extra={<AdultCheck checked={adult} onChange={setAdult} />}
                onVerify={async (code) => {
                    const p = pseudo.trim();
                    await done(await endpoints.emailVerify({ email: email.trim(), code, ...(p ? { pseudo: p } : {}), ...attestation(adult) }));
                }}
            />
        ) : (
            <form
                className="flex flex-col gap-4"
                onSubmit={(e: FormEvent) => {
                    e.preventDefault();
                    if (!isEmail(email)) return setError('Cette adresse email ne semble pas valide.');
                    void run(async () => setEmailSent(await endpoints.emailCode(email.trim())));
                }}
            >
                <Field id="email" label="Ton adresse email (ou celle d’un parent)">
                    <input id="email" className="field" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
                </Field>
                <Button type="submit" size="lg" block disabled={busy}>
                    Envoyer le code
                </Button>
            </form>
        );
    } else if (view === 'phone') {
        body =
            phoneSent && phone ? (
                <OtpStep
                    target={maskPhone(phone)}
                    sent={phoneSent}
                    allowSms
                    askPseudo
                    pseudo={pseudo}
                    onPseudo={setPseudo}
                    changeLabel="Changer de numéro"
                    onChangeTarget={() => setPhoneSent(null)}
                    onResend={(ch) => endpoints.phoneCode(phone, ch ?? 'auto')}
                    extra={<AdultCheck checked={adult} onChange={setAdult} />}
                    onVerify={async (code) => {
                        const p = pseudo.trim();
                        await done(await endpoints.phoneVerify({ phone, code, ...(p ? { pseudo: p } : {}), ...attestation(adult) }));
                    }}
                />
            ) : (
                <form
                    className="flex flex-col gap-4"
                    onSubmit={(e: FormEvent) => {
                        e.preventDefault();
                        const e164 = toE164(countryByIso(country), phoneRaw);
                        if (!e164) return setError('Ce numéro ne semble pas valide. Vérifie l’indicatif du pays et les chiffres.');
                        setPhone(e164);
                        void run(async () => setPhoneSent(await endpoints.phoneCode(e164, 'auto')));
                    }}
                >
                    <PhoneInput country={country} onCountry={setCountry} value={phoneRaw} onChange={setPhoneRaw} />
                    <p className="text-base text-ink-soft">On t’envoie un code sur WhatsApp, ou par SMS si besoin.</p>
                    <Button type="submit" size="lg" block disabled={busy}>
                        Recevoir le code
                    </Button>
                </form>
            );
    } else if (view === 'password') {
        body = (
            <form
                className="flex flex-col gap-4"
                onSubmit={(e: FormEvent) => {
                    e.preventDefault();
                    void run(async () => done(await endpoints.login(ident.trim(), password)));
                }}
            >
                <Field id="ident" label="Email ou pseudo">
                    <input id="ident" className="field" autoComplete="username" value={ident} onChange={(e) => setIdent(e.target.value)} required />
                </Field>
                <Field id="pwd" label="Mot de passe">
                    <input id="pwd" className="field" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
                </Field>
                <Button type="submit" size="lg" block disabled={busy}>
                    Se connecter
                </Button>
                <button type="button" className="min-h-[48px] self-start font-bold underline" onClick={() => go('forgot')}>
                    Mot de passe oublié ?
                </button>
            </form>
        );
    } else if (view === 'register') {
        const year = Number(birthYear);
        const age = birthYear ? new Date().getFullYear() - year : null;
        const registerBody = { email: email.trim(), pseudo: pseudo.trim(), password, ...(year ? { birthYear: year } : {}) };
        body = registerSent ? (
            <OtpStep
                target={email.trim()}
                sent={registerSent}
                changeLabel="Modifier mes informations"
                onChangeTarget={() => setRegisterSent(null)}
                onResend={() => endpoints.register(registerBody)}
                onVerify={async (code) => {
                    const tokens: SessionTokens = await endpoints.emailVerify({ email: email.trim(), code });
                    if (tokens.alreadyRegistered) toast('Tu avais déjà un compte avec cette adresse : te voici dedans. Ton mot de passe n’a pas changé.', 'info');
                    await done(tokens);
                }}
            />
        ) : (
            <form
                className="flex flex-col gap-4"
                onSubmit={(e: FormEvent) => {
                    e.preventDefault();
                    if (!isEmail(email)) return setError('Cette adresse email ne semble pas valide.');
                    if (moderatePseudo(pseudo.trim())) return setError(PSEUDO_NOT_ALLOWED_MESSAGE);
                    if (!isPseudo(pseudo)) return setError('Le pseudo doit faire de 3 à 16 caractères : lettres sans accent, chiffres, _ ou -.');
                    if (!isStrongPassword(password)) return setError('Mot de passe trop simple : au moins 8 caractères avec des lettres et des chiffres.');
                    if (age !== null && age < 15) return setError('Il faut avoir 15 ans ou plus. Demande à un parent de créer ton profil enfant.');
                    if (!accept) return setError('Coche la case : tu dois avoir 15 ans ou plus et accepter les conditions d’utilisation.');
                    // Le compte n'est créé qu'après le code reçu par email (revue E1 : pas de pré-inscription d'une adresse).
                    void run(async () => setRegisterSent(await endpoints.register(registerBody)));
                }}
            >
                <p className="rounded-2xl bg-surface-2 px-4 py-2">
                    Compte pour <strong>parents, enseignants et jeunes de 15 ans et plus</strong>. Les plus jeunes jouent avec un profil enfant créé par un parent.
                </p>
                <Field id="r-email" label="Email">
                    <input id="r-email" className="field" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
                </Field>
                <Field id="r-pseudo" label="Pseudo" hint="3 à 16 lettres sans accent ou chiffres, sans ton vrai nom.">
                    <input id="r-pseudo" className="field" autoComplete="nickname" maxLength={16} value={pseudo} onChange={(e) => setPseudo(e.target.value)} required />
                </Field>
                <Field id="r-pwd" label="Mot de passe" hint="Au moins 8 caractères avec des lettres et des chiffres.">
                    <input id="r-pwd" className="field" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
                </Field>
                <Field id="r-year" label="Année de naissance">
                    <input id="r-year" className="field" inputMode="numeric" maxLength={4} value={birthYear} onChange={(e) => setBirthYear(e.target.value.replace(/\D/g, ''))} required />
                </Field>
                <label className="flex min-h-[48px] items-start gap-3 text-base">
                    <input type="checkbox" className="mt-1 h-6 w-6" checked={accept} onChange={(e) => setAccept(e.target.checked)} />
                    <span>
                        J’ai <strong>15 ans ou plus</strong> et j’accepte les{' '}
                        <Link to="/legal/cgu" className="underline">
                            conditions d’utilisation
                        </Link>{' '}
                        et la{' '}
                        <Link to="/legal/confidentialite" className="underline">
                            politique de confidentialité
                        </Link>
                        .
                    </span>
                </label>
                <Button type="submit" size="lg" block disabled={busy}>
                    Recevoir le code de confirmation
                </Button>
            </form>
        );
    } else {
        body = (
            <form
                className="flex flex-col gap-4"
                onSubmit={(e: FormEvent) => {
                    e.preventDefault();
                    if (!resetSent) {
                        if (!isEmail(email)) return setError('Cette adresse email ne semble pas valide.');
                        void run(async () => {
                            await endpoints.passwordForgot(email.trim());
                            setResetSent(true);
                        });
                        return;
                    }
                    if (!isStrongPassword(password)) return setError('Mot de passe trop simple : au moins 8 caractères avec des lettres et des chiffres.');
                    void run(async () => {
                        await endpoints.passwordReset({ email: email.trim(), code: resetCode.trim(), newPassword: password });
                        setIdent(email.trim());
                        setPassword('');
                        setResetSent(false);
                        go('password');
                    });
                }}
            >
                <Field id="f-email" label="Email du compte">
                    <input id="f-email" className="field" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} disabled={resetSent} required />
                </Field>
                {resetSent ? (
                    <>
                        <p aria-live="polite">Si un compte existe avec cette adresse, un code vient d’être envoyé.</p>
                        <Field id="f-code" label="Code reçu">
                            <input id="f-code" className="field" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={resetCode} onChange={(e) => setResetCode(e.target.value.replace(/\D/g, ''))} required />
                        </Field>
                        <Field id="f-pwd" label="Nouveau mot de passe" hint="Au moins 8 caractères avec des lettres et des chiffres.">
                            <input id="f-pwd" className="field" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
                        </Field>
                    </>
                ) : null}
                <Button type="submit" size="lg" block disabled={busy}>
                    {resetSent ? 'Changer le mot de passe' : 'Recevoir un code'}
                </Button>
            </form>
        );
    }

    const TITLES: Record<View, string> = {
        home: 'Connexion',
        email: 'Connexion par email',
        phone: 'Téléphone / WhatsApp',
        password: 'Connexion parent',
        register: 'Créer un compte parent',
        forgot: 'Mot de passe oublié',
    };

    return (
        <main id="main" className="mx-auto flex min-h-screen max-w-md flex-col gap-4 px-4 py-6">
            <Link to="/" className="flex items-center gap-2 self-start text-2xl font-black">
                <Mascot mood="wave" size={56} />
                Ludoskul
            </Link>
            <section className="card flex flex-col gap-4 p-5">
                <h1 className="text-3xl font-black">{TITLES[view]}</h1>
                {sessionExpired && view === 'home' ? <p className="rounded-2xl bg-surface-2 px-4 py-2 font-bold">Ta session a expiré : reconnecte-toi pour continuer.</p> : null}
                {flags.data?.maintenance ? <p className="rounded-2xl bg-surface-2 px-4 py-2 font-bold">Ludoskul fait une petite sieste de maintenance. Reviens dans quelques minutes !</p> : null}
                <ErrorLine text={error} />
                {body}
                {view !== 'home' ? (
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                            setEmailSent(null);
                            setPhoneSent(null);
                            setRegisterSent(null);
                            setResetSent(false);
                            go('home');
                        }}
                    >
                        ← Autres façons de se connecter
                    </Button>
                ) : null}
            </section>
            <p className="text-center text-sm text-ink-soft">
                Un enfant de moins de 15 ans ? Un parent crée son profil puis lui donne un <strong>code famille</strong>.
            </p>
        </main>
    );
}
