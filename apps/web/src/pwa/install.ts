import { create } from 'zustand';
import { readSlice, writeSlice } from '../lib/storage.js';

/** Événement non standard (Chromium) qui permet d'afficher l'invite d'installation au bon moment. */
export interface BeforeInstallPromptEvent extends Event {
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform?: string }>;
}

interface InstallState {
    deferred: BeforeInstallPromptEvent | null;
    installed: boolean;
    setDeferred: (e: BeforeInstallPromptEvent | null) => void;
    setInstalled: (v: boolean) => void;
}

export const useInstall = create<InstallState>((set) => ({
    deferred: null,
    installed: false,
    setDeferred: (deferred) => set({ deferred }),
    setInstalled: (installed) => set(installed ? { installed, deferred: null } : { installed }),
}));

/** L'appli tourne déjà comme une appli installée (écran d'accueil / bureau). */
export function isStandalone(): boolean {
    if (typeof window === 'undefined') return false;
    const nav = window.navigator as Navigator & { standalone?: boolean };
    return Boolean(nav.standalone) || (typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches);
}

/** iPhone / iPad (Safari ne propose pas d'invite : on explique « Partager → Sur l'écran d'accueil »). */
export function isIos(ua: string = typeof navigator === 'undefined' ? '' : navigator.userAgent, touchPoints = typeof navigator === 'undefined' ? 0 : navigator.maxTouchPoints): boolean {
    if (/iPad|iPhone|iPod/.test(ua)) return true;
    // iPadOS se présente comme un Mac : seul l'écran tactile le trahit.
    return /Macintosh/.test(ua) && touchPoints > 1;
}

let listening = false;

/** À appeler une fois au démarrage : `beforeinstallprompt` arrive tôt et ne se répète pas. */
export function initInstallListeners(): void {
    if (listening || typeof window === 'undefined') return;
    listening = true;
    useInstall.getState().setInstalled(isStandalone());
    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault(); // pas de mini-barre du navigateur : on propose l'installation nous-mêmes, discrètement
        useInstall.getState().setDeferred(e as BeforeInstallPromptEvent);
    });
    window.addEventListener('appinstalled', () => useInstall.getState().setInstalled(true));
}

/** Ouvre l'invite du navigateur ; `true` si le joueur a accepté. */
export async function promptInstall(): Promise<boolean> {
    const { deferred, setDeferred, setInstalled } = useInstall.getState();
    if (!deferred) return false;
    await deferred.prompt();
    const choice = await deferred.userChoice;
    setDeferred(null); // un événement ne sert qu'une fois
    if (choice.outcome === 'accepted') setInstalled(true);
    return choice.outcome === 'accepted';
}

interface PwaSlice {
    installCardDismissedAt?: string;
}

const DISMISS_DAYS = 30;

/** Carte « Installer » de l'accueil masquée 30 jours après « Plus tard ». */
export function installCardDismissed(now: Date = new Date()): boolean {
    const at = readSlice<PwaSlice>('pwa')?.installCardDismissedAt;
    if (!at) return false;
    const t = Date.parse(at);
    return Number.isFinite(t) && now.getTime() - t < DISMISS_DAYS * 86_400_000;
}

export function dismissInstallCard(now: Date = new Date()): void {
    writeSlice('pwa', { ...(readSlice<PwaSlice>('pwa') ?? {}), installCardDismissedAt: now.toISOString() });
}
