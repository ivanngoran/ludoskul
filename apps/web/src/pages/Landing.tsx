import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@ludoskul/ui';
import { Mascot } from '../components/Mascot.js';
import { errorMessage } from '../lib/api/client.js';
import { hasPlayer, useAuth } from '../stores/authStore.js';
import { toast } from '../stores/toastStore.js';

const WORLDS = [
    { emoji: '🔢', name: 'Maths', text: 'Calcul, formes, heures, monnaie…', color: '#c2410c' },
    { emoji: '📖', name: 'Français', text: 'Conjugaison, homophones, vocabulaire', color: '#b91c1c' },
    { emoji: '🔬', name: 'Sciences', text: 'Animaux, corps humain, espace', color: '#0f766e' },
    { emoji: '🌍', name: 'Histoire-Géo', text: 'Capitales, continents, grandes dates', color: '#a16207' },
    { emoji: '🗣️', name: 'Anglais', text: 'Mots, couleurs, petites phrases', color: '#4338ca' },
];

/** Accueil public joyeux (22-§2) : « Jouer » mène au jeu en moins de 10 s (invité). */
export default function Landing() {
    const navigate = useNavigate();
    const isPlayer = useAuth(hasPlayer);
    const status = useAuth((s) => s.status);
    const playAsGuest = useAuth((s) => s.playAsGuest);
    const [busy, setBusy] = useState(false);

    const play = async () => {
        if (isPlayer) {
            navigate('/play');
            return;
        }
        setBusy(true);
        try {
            const where = await playAsGuest();
            if (where === 'local') toast('Serveur injoignable : tu joues en mode local (Entraînement).', 'info');
            navigate('/play');
        } catch (e) {
            toast(errorMessage(e), 'error');
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="min-h-screen">
            <header className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
                <span className="flex items-center gap-2 text-2xl font-black">
                    <Mascot size={40} /> Ludoskul
                </span>
                {isPlayer ? null : (
                    <Link to="/login" className="min-h-[48px] rounded-2xl border-2 border-border bg-surface px-4 py-2 font-extrabold">
                        Se connecter
                    </Link>
                )}
            </header>

            <main id="contenu" className="mx-auto max-w-5xl px-4 pb-16">
                <section className="grid items-center gap-6 py-6 md:grid-cols-2 md:py-12">
                    <div className="order-2 text-center md:order-1 md:text-left">
                        <h1 className="text-4xl font-black leading-tight sm:text-5xl">
                            Apprends en t’amusant avec <span className="text-primary">Ludo</span> !
                        </h1>
                        <p className="mt-3 text-xl text-ink-soft">
                            Des jeux de maths, de français, de sciences, d’histoire-géo et d’anglais pour les 6-14 ans.
                            <strong className="text-ink"> 100 % gratuit, sans pub, sans pistage.</strong>
                        </p>
                        <div className="mt-6 flex flex-col items-center gap-3 sm:flex-row md:items-start">
                            <Button size="lg" onClick={play} disabled={busy || status === 'loading'} className="text-2xl">
                                ▶ {busy ? 'C’est parti…' : 'Jouer'}
                            </Button>
                            {isPlayer ? null : (
                                <Link to="/login" className="min-h-[64px] rounded-3xl border-2 border-border bg-surface px-6 py-4 text-xl font-extrabold shadow-pop">
                                    J’ai un compte
                                </Link>
                            )}
                        </div>
                        <p className="mt-3 text-sm text-ink-soft">Pas besoin de compte pour essayer : tu peux sauvegarder plus tard.</p>
                    </div>
                    <div className="order-1 flex justify-center md:order-2">
                        <Mascot mood="wave" size={240} label="Ludo, le hibou mascotte de Ludoskul, te fait coucou" className="anim-float" />
                    </div>
                </section>

                <section aria-labelledby="mondes" className="py-6">
                    <h2 id="mondes" className="text-3xl font-black">
                        5 univers à explorer
                    </h2>
                    <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                        {WORLDS.map((w) => (
                            <li key={w.name} className="card flex flex-col items-center gap-1 p-4 text-center" style={{ borderColor: w.color }}>
                                <span aria-hidden="true" className="text-5xl">
                                    {w.emoji}
                                </span>
                                <span className="text-xl font-black">{w.name}</span>
                                <span className="text-sm text-ink-soft">{w.text}</span>
                            </li>
                        ))}
                    </ul>
                </section>

                <section aria-labelledby="modes" className="grid gap-4 py-6 md:grid-cols-2">
                    <h2 id="modes" className="sr-only">
                        Deux façons de jouer
                    </h2>
                    <article className="card p-5">
                        <h3 className="text-2xl font-black">🛠️ Entraînement</h3>
                        <p className="mt-2 text-lg">Choisis ton niveau de 1 à 15 et joue sans pression, à l’infini. Une erreur ? Ludo t’explique.</p>
                    </article>
                    <article className="card p-5">
                        <h3 className="text-2xl font-black">🏆 Arcade</h3>
                        <p className="mt-2 text-lg">15 niveaux, 3 vies, un chrono : vise le haut du classement de la semaine !</p>
                    </article>
                </section>

                <section aria-labelledby="parents" className="card my-6 p-5">
                    <h2 id="parents" className="text-2xl font-black">
                        👨‍👩‍👧 Pour les parents
                    </h2>
                    <ul className="mt-3 list-disc space-y-1 pl-6 text-lg">
                        <li>Aucune publicité, aucun traceur, aucune revente de données.</li>
                        <li>Moins de 15 ans : le parent crée le profil enfant, sans email ni téléphone de l’enfant.</li>
                        <li>Classement public désactivé par défaut pour les enfants.</li>
                        <li>Export et suppression des données en un clic.</li>
                    </ul>
                </section>

                <section aria-labelledby="faq" className="py-6">
                    <h2 id="faq" className="text-2xl font-black">
                        Questions fréquentes
                    </h2>
                    <details className="card mt-3 p-4">
                        <summary className="cursor-pointer text-lg font-bold">C’est vraiment gratuit ?</summary>
                        <p className="mt-2">Oui, totalement, et sans publicité.</p>
                    </details>
                    <details className="card mt-3 p-4">
                        <summary className="cursor-pointer text-lg font-bold">Ça marche sans internet ?</summary>
                        <p className="mt-2">L’Entraînement fonctionne même hors ligne. L’Arcade a besoin d’internet pour le classement.</p>
                    </details>
                    <details className="card mt-3 p-4">
                        <summary className="cursor-pointer text-lg font-bold">Mon enfant ne lit pas encore bien.</summary>
                        <p className="mt-2">Appuie sur 🔊 à côté de la question : Ludo la lit à voix haute.</p>
                    </details>
                </section>
            </main>
            <footer className="border-t-2 border-border py-6 text-center text-sm text-ink-soft">
                <Link to="/help" className="underline">
                    Aide
                </Link>{' '}
                ·{' '}
                <Link to="/legal/cgu" className="underline">
                    Conditions d’utilisation
                </Link>{' '}
                ·{' '}
                <Link to="/legal/confidentialite" className="underline">
                    Confidentialité
                </Link>{' '}
                ·{' '}
                <Link to="/legal/mentions" className="underline">
                    Mentions légales
                </Link>
            </footer>
        </div>
    );
}
