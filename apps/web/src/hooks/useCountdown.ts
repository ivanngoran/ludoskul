import { useCallback, useEffect, useState } from 'react';

/** Compte à rebours en secondes (minuterie « Renvoyer le code »). */
export function useCountdown(initial = 0) {
    const [left, setLeft] = useState(initial);
    useEffect(() => {
        if (left <= 0) return;
        const id = window.setTimeout(() => setLeft((s) => Math.max(0, s - 1)), 1000);
        return () => window.clearTimeout(id);
    }, [left]);
    const restart = useCallback((s: number) => setLeft(Math.max(0, Math.round(s))), []);
    return { left, restart };
}
