import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Button } from '@ludoskul/ui';
import { Mascot } from '../components/Mascot.js';
import { errorMessage, isApiError, refreshAccessToken } from '../lib/api/client.js';
import { endpoints, type OAuthProvider } from '../lib/api/endpoints.js';
import type { SessionTokens } from '../lib/api/types.js';
import { safeNext, takeOAuthIntent } from '../lib/authFlow.js';
import { useAuth } from '../stores/authStore.js';
import { toast } from '../stores/toastStore.js';

function Shell({ title, children }: { title: string; children: ReactNode }) {
    return (
        <main id="main" className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 px-4 py-8 text-center">
            {children}
            <h1 className="sr-only">{title}</h1>
        </main>
    );
}

function Failure({ message }: { message: string }) {
    return (
        <>
            <Mascot mood="oops" size={140} />
            <p role="alert" className="text-xl font-bold">
                {message}
            </p>
            <Link to="/login" className="inline-flex min-h-[56px] items-center rounded-2xl bg-primary px-6 text-lg font-extrabold text-primary-ink">
                Revenir à la connexion
            </Link>
        </>
    );
}

function Checking() {
    return (
        <>
            <Mascot mood="think" size={140} />
            <p className="text-xl font-bold" aria-live="polite">
                Vérification…
            </p>
        </>
    );
}

/** Exécute une action asynchrone une seule fois (StrictMode double-monte les effets en dev). */
function useOnce(fn: () => Promise<void>, onError: (e: unknown) => void) {
    const started = useRef(false);
    useEffect(() => {
        if (started.current) return;
        started.current = true;
        fn().catch(onError);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
}

/** Retour OAuth Google/Apple : connexion, sauvegarde d'un invité (upgrade) ou liaison depuis les réglages. */
export function OAuthCallback() {
    const { provider = '' } = useParams();
    const [params] = useSearchParams();
    const navigate = useNavigate();
    const setSession = useAuth((s) => s.setSession);
    const [error, setError] = useState<string | null>(null);

    useOnce(
        async () => {
            if (provider !== 'google' && provider !== 'apple') throw new Error('provider');
            const p: OAuthProvider = provider;
            if (params.get('error')) throw new Error('refused');
            const intent = takeOAuthIntent();
            const code = params.get('code');
            const state = params.get('state') ?? '';
            // Revue M2 : le `state` (lié au cookie signé posé par /url) accompagne TOUS les flux qui échangent un code.
            if (intent?.intent === 'link' && code) {
                await endpoints.oauthLink(p, code, state);
                toast('Compte relié ✓', 'success');
                navigate('/settings', { replace: true });
                return;
            }
            if (intent?.intent === 'upgrade' && code) {
                await setSession(await endpoints.guestUpgrade({ type: 'oauth', provider: p, code, state }));
                toast('Ta progression est sauvegardée ☁️✓', 'success');
                navigate(intent.next, { replace: true });
                return;
            }
            if (code) {
                await setSession(await endpoints.oauthCallback(p, code, state));
            } else {
                // Le serveur a déjà posé le cookie de rafraîchissement (302 vers l'app).
                const token = await refreshAccessToken();
                if (!token) throw new Error('no-session');
                useAuth.setState({ user: await endpoints.me(), localGuest: null, sessionExpired: false, status: 'ready' });
            }
            navigate(intent?.next ?? '/play', { replace: true });
        },
        (e) => setError(isApiError(e) ? errorMessage(e) : 'La connexion n’a pas pu être vérifiée. Réessaie ou choisis un autre moyen.'),
    );

    return <Shell title="Connexion">{error ? <Failure message={error} /> : <Checking />}</Shell>;
}

/** Lien magique reçu par email (15 min, usage unique). */
export function MagicLink() {
    const [params] = useSearchParams();
    const navigate = useNavigate();
    const setSession = useAuth((s) => s.setSession);
    const [error, setError] = useState<string | null>(null);

    useOnce(
        async () => {
            const token = params.get('token');
            if (!token) throw new Error('token');
            await setSession(await endpoints.emailMagic(token));
            navigate(safeNext(params.get('next')), { replace: true });
        },
        (e) => setError(isApiError(e) ? errorMessage(e) : 'Ce lien n’est plus valable. Demande un nouveau code de connexion.'),
    );

    return <Shell title="Connexion par lien">{error ? <Failure message={error} /> : <Checking />}</Shell>;
}

/** Connexion d'un enfant avec le code famille / QR (token 10 min, usage unique). */
export function FamilyJoin() {
    const [params] = useSearchParams();
    const navigate = useNavigate();
    const setSession = useAuth((s) => s.setSession);
    const [code, setCode] = useState(params.get('token') ?? '');
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const auto = useRef(false);

    const join = async (token: string) => {
        setBusy(true);
        setError(null);
        try {
            const tokens: SessionTokens = await endpoints.familyJoin(token.trim());
            await setSession(tokens);
            toast(`Bienvenue ${tokens.user.pseudo} ! 🎉`, 'success');
            navigate('/play', { replace: true });
        } catch (e) {
            setError(
                isApiError(e) && (e.status === 422 || e.status === 410 || e.status === 404)
                    ? 'Ce code famille a expiré ou a déjà servi. Demande à ton parent un nouveau code.'
                    : errorMessage(e),
            );
        } finally {
            setBusy(false);
        }
    };

    useEffect(() => {
        const t = params.get('token');
        if (t && !auto.current) {
            auto.current = true;
            void join(t);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return (
        <Shell title="Code famille">
            <Mascot mood="wave" size={120} />
            <p className="text-2xl font-black">Entre le code famille</p>
            <p className="text-lg">Ton parent le trouve dans son espace « Famille ». Il est valable 10 minutes.</p>
            <form
                className="flex w-full flex-col gap-3"
                onSubmit={(e: FormEvent) => {
                    e.preventDefault();
                    if (code.trim()) void join(code);
                }}
            >
                <label className="label text-left" htmlFor="family-code">
                    Code famille
                </label>
                <input id="family-code" className="field text-center text-2xl font-black tracking-widest" autoComplete="off" value={code} onChange={(e) => setCode(e.target.value)} />
                {error ? (
                    <p role="alert" className="rounded-2xl bg-danger px-4 py-2 font-bold text-danger-ink">
                        {error}
                    </p>
                ) : null}
                <Button type="submit" size="lg" block disabled={busy || !code.trim()}>
                    {busy ? 'Vérification…' : 'C’est parti !'}
                </Button>
            </form>
            <Link to="/login" className="min-h-[48px] font-bold underline">
                Autres façons de se connecter
            </Link>
        </Shell>
    );
}
