import { NavLink, Link, Outlet } from 'react-router-dom';
import { useAuth } from '../stores/authStore.js';
import { useNetStore } from '../stores/netStore.js';
import { avatarEmoji } from '../data/avatars.js';
import { levelProgress } from '../lib/xp.js';
import { Mascot } from './Mascot.js';

export function OfflinePill() {
    const online = useNetStore((s) => s.browserOnline && s.apiReachable);
    if (online) return null;
    return (
        <span role="status" className="inline-flex items-center gap-1 rounded-full border-2 border-warning bg-surface px-3 py-1 text-sm font-extrabold text-ink">
            <span aria-hidden="true">📴</span> Hors ligne
        </span>
    );
}

/** Bandeau invité (08b-§5) : progression non sauvegardée + bouton Sauvegarder. */
export function GuestBanner() {
    const user = useAuth((s) => s.user);
    const localGuest = useAuth((s) => s.localGuest);
    if (!(user?.guest || localGuest)) return null;
    return (
        <div className="mx-auto mt-2 flex max-w-3xl flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-warning bg-surface-2 px-4 py-2">
            <p className="font-bold">
                <span aria-hidden="true">☁️❌</span> Non sauvegardé{localGuest ? ' (mode local)' : ''} : crée un compte pour garder ta progression.
            </p>
            <Link to="/save" className="inline-flex min-h-[44px] items-center rounded-xl border-2 border-primary bg-primary px-4 font-extrabold text-primary-ink">
                Sauvegarder
            </Link>
        </div>
    );
}

function Header() {
    const user = useAuth((s) => s.user);
    const localGuest = useAuth((s) => s.localGuest);
    const pseudo = user?.pseudo ?? localGuest?.pseudo;
    const xp = user?.xp ?? 0;
    const lp = levelProgress(xp);
    return (
        <header className="sticky top-0 z-30 border-b-2 border-border bg-surface">
            <div className="mx-auto flex h-14 max-w-5xl items-center gap-2 px-3">
                <Link to={pseudo ? '/play' : '/'} className="flex items-center gap-1 rounded-xl pr-2 text-xl font-black" aria-label="Ludoskul, accueil">
                    <Mascot size={34} />
                    <span className="hidden sm:inline">Ludoskul</span>
                </Link>
                <OfflinePill />
                <div className="ml-auto flex items-center gap-2">
                    {pseudo ? (
                        <>
                            <span className="rounded-full bg-accent px-3 py-1 text-sm font-extrabold text-accent-ink" title={`${xp} XP`}>
                                Niv {lp.level}
                            </span>
                            <Link to="/profile" className="flex min-h-[44px] items-center gap-1 rounded-xl px-2 font-bold">
                                <span aria-hidden="true" className="text-2xl">
                                    {avatarEmoji(user?.avatarId)}
                                </span>
                                <span className="max-w-[9rem] truncate">{pseudo}</span>
                            </Link>
                        </>
                    ) : (
                        <Link to="/login" className="min-h-[44px] rounded-xl px-3 py-2 font-bold underline">
                            Se connecter
                        </Link>
                    )}
                </div>
            </div>
        </header>
    );
}

const NAV = [
    { to: '/play', label: 'Jouer', emoji: '🎮' },
    { to: '/ranking', label: 'Classements', emoji: '🏆' },
    { to: '/profile', label: 'Profil', emoji: '👤' },
    { to: '/settings', label: 'Réglages', emoji: '⚙️' },
];

function BottomNav() {
    return (
        <nav aria-label="Navigation principale" className="fixed inset-x-0 bottom-0 z-30 border-t-2 border-border bg-surface pb-[env(safe-area-inset-bottom)]">
            <ul className="mx-auto grid max-w-3xl grid-cols-4">
                {NAV.map((n) => (
                    <li key={n.to}>
                        <NavLink
                            to={n.to}
                            className={({ isActive }) =>
                                `flex min-h-[60px] flex-col items-center justify-center text-sm font-extrabold ${isActive ? 'text-primary' : 'text-ink-soft'}`
                            }
                        >
                            <span aria-hidden="true" className="text-2xl leading-none">
                                {n.emoji}
                            </span>
                            {n.label}
                        </NavLink>
                    </li>
                ))}
            </ul>
        </nav>
    );
}

/** Coquille des écrans hors jeu : en-tête 56 px, bandeau invité, navigation basse. */
export function Layout() {
    return (
        <>
            <a href="#contenu" className="skip-link">
                Aller au contenu
            </a>
            <Header />
            <GuestBanner />
            <main id="contenu" className="mx-auto max-w-5xl px-3 pb-28 pt-4 sm:px-5">
                <Outlet />
            </main>
            <footer className="mx-auto max-w-5xl px-3 pb-24 text-center text-sm text-ink-soft">
                <Link to="/help" className="underline">
                    Aide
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
            <BottomNav />
        </>
    );
}
