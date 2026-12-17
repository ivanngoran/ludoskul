import { useEffect, useState } from 'react';
import type { GameStore } from './gameStore.js';
import { lastInputMode } from '../lib/inputMode.js';

/** Horloge d'affichage (100 ms) + détection du temps écoulé en arcade. */
export function useGameTimer(store: GameStore, running: boolean): number {
    const [elapsed, setElapsed] = useState(0);
    useEffect(() => {
        const update = () => {
            const s = store.getState();
            setElapsed(s.elapsedMs());
            s.tick(lastInputMode());
        };
        update();
        if (!running) return;
        const id = window.setInterval(update, 100);
        return () => window.clearInterval(id);
    }, [store, running]);
    return elapsed;
}
