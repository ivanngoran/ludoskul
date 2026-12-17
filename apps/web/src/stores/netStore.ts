import { create } from 'zustand';

interface NetState {
    /** Le navigateur se dit connecté. */
    browserOnline: boolean;
    /** Dernier appel API : serveur joignable. */
    apiReachable: boolean;
    setApiReachable: (ok: boolean) => void;
    setBrowserOnline: (ok: boolean) => void;
}

export const useNetStore = create<NetState>((set) => ({
    browserOnline: typeof navigator === 'undefined' ? true : navigator.onLine,
    apiReachable: true,
    setApiReachable: (ok) => set((s) => (s.apiReachable === ok ? s : { apiReachable: ok })),
    setBrowserOnline: (ok) => set({ browserOnline: ok }),
}));

export function isOnline(): boolean {
    const s = useNetStore.getState();
    return s.browserOnline && s.apiReachable;
}
