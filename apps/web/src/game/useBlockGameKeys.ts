import { useEffect } from 'react';

/** Touches neutralisées en jeu (07-§1, 10-§1) : 1-4, A-D, Entrée, Espace, Tab. */
export const BLOCKED_KEYS = new Set(['1', '2', '3', '4', 'a', 'b', 'c', 'd', 'A', 'B', 'C', 'D', 'Enter', ' ', 'Spacebar', 'Tab', 'NumpadEnter']);

export function shouldBlockKey(e: Pick<KeyboardEvent, 'key' | 'code'>): boolean {
    return BLOCKED_KEYS.has(e.key) || /^(Digit|Numpad)[1-4]$/.test(e.code) || e.code === 'NumpadEnter';
}

/** Pendant une partie, le clavier n'agit pas sur le jeu (pointeur seul, dérogation tracée 10-§1). */
export function useBlockGameKeys(active: boolean): void {
    useEffect(() => {
        if (!active) return;
        const handler = (e: KeyboardEvent) => {
            if (!shouldBlockKey(e)) return;
            e.preventDefault();
            e.stopPropagation();
        };
        window.addEventListener('keydown', handler, true);
        window.addEventListener('keyup', handler, true);
        window.addEventListener('keypress', handler, true);
        return () => {
            window.removeEventListener('keydown', handler, true);
            window.removeEventListener('keyup', handler, true);
            window.removeEventListener('keypress', handler, true);
        };
    }, [active]);
}
