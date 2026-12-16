import { create } from 'zustand';
import { ApiError, onAuthLost, refreshAccessToken, setAccessToken } from '../lib/api/client.js';
import { endpoints } from '../lib/api/endpoints.js';
import type { AuthUser, SessionTokens } from '../lib/api/types.js';
import { readSlice, writeSlice } from '../lib/storage.js';

export interface LocalGuest {
    pseudo: string;
    createdAt: string;
}

export type AuthStatus = 'idle' | 'loading' | 'ready';

interface AuthState {
    status: AuthStatus;
    user: AuthUser | null;
    /** Invité 100 % local (serveur injoignable au démarrage, 08b-§4). */
    localGuest: LocalGuest | null;
    sessionExpired: boolean;
    bootstrap: () => Promise<void>;
    setSession: (tokens: SessionTokens) => Promise<void>;
    refreshMe: () => Promise<void>;
    updateUser: (patch: Partial<AuthUser>) => void;
    playAsGuest: () => Promise<'server' | 'local'>;
    logout: () => Promise<void>;
}

const ANIMALS = ['Hibou', 'Renard', 'Panda', 'Lion', 'Koala', 'Tortue', 'Dauphin', 'Girafe', 'Zebre', 'Loutre', 'Lynx', 'Colibri'];

/** Pseudo invité aléatoire conforme (3-16, lettres/chiffres). */
export function randomGuestPseudo(rand: () => number = Math.random): string {
    const animal = ANIMALS[Math.floor(rand() * ANIMALS.length)] ?? 'Hibou';
    return `${animal}${1000 + Math.floor(rand() * 9000)}`;
}

export const useAuth = create<AuthState>((set, get) => ({
    status: 'idle',
    user: null,
    localGuest: readSlice<LocalGuest>('localGuest') ?? null,
    sessionExpired: false,

    bootstrap: async () => {
        if (get().status !== 'idle') return;
        set({ status: 'loading' });
        try {
            const token = await refreshAccessToken();
            if (token) {
                const me = await endpoints.me();
                set({ user: me });
            }
        } catch {
            // Serveur injoignable : on reste en mode local (pastille « Hors ligne »).
        } finally {
            set({ status: 'ready' });
        }
    },

    setSession: async (tokens) => {
        setAccessToken(tokens.accessToken);
        writeSlice('localGuest', undefined);
        set({ user: tokens.user, localGuest: null, sessionExpired: false, status: 'ready' });
        await get().refreshMe();
    },

    refreshMe: async () => {
        try {
            const me = await endpoints.me();
            set({ user: me });
        } catch {
            // Profil partiel conservé (déjà dans la réponse de connexion).
        }
    },

    updateUser: (patch) => {
        const user = get().user;
        if (user) set({ user: { ...user, ...patch } });
    },

    playAsGuest: async () => {
        const pseudo = randomGuestPseudo();
        try {
            const tokens = await endpoints.guest(pseudo);
            await get().setSession(tokens);
            return 'server';
        } catch (e) {
            if (e instanceof ApiError && !e.isNetwork) throw e;
            const localGuest: LocalGuest = { pseudo, createdAt: new Date().toISOString() };
            writeSlice('localGuest', localGuest);
            set({ localGuest, status: 'ready' });
            return 'local';
        }
    },

    logout: async () => {
        try {
            await endpoints.logout();
        } catch {
            // Hors ligne : on oublie quand même la session locale.
        }
        setAccessToken(null);
        writeSlice('localGuest', undefined);
        set({ user: null, localGuest: null });
    },
}));

onAuthLost(() => {
    if (useAuth.getState().user) useAuth.setState({ user: null, sessionExpired: true });
});

/** Joueur courant (compte, invité serveur ou invité local). */
export function hasPlayer(s: Pick<AuthState, 'user' | 'localGuest'>): boolean {
    return Boolean(s.user || s.localGuest);
}
