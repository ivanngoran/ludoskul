import { describe, expect, it } from 'vitest';
import { act } from 'react';
import { render } from '../test/render.js';
import { shouldBlockKey, useBlockGameKeys } from './useBlockGameKeys.js';

function Probe({ active, onKey }: { active: boolean; onKey: (k: string) => void }) {
    useBlockGameKeys(active);
    return (
        <button type="button" onKeyDown={(e) => onKey(e.key)}>
            carte
        </button>
    );
}

describe('pointeur seul : clavier neutralisé en jeu', () => {
    it('bloque 1-4, A-D, Entrée, Espace, Tab (et pavé numérique)', () => {
        for (const key of ['1', '2', '3', '4', 'a', 'D', 'Enter', ' ', 'Tab']) expect(shouldBlockKey({ key, code: '' })).toBe(true);
        expect(shouldBlockKey({ key: 'Unidentified', code: 'Numpad3' })).toBe(true);
        expect(shouldBlockKey({ key: 'Escape', code: 'Escape' })).toBe(false);
        expect(shouldBlockKey({ key: '5', code: 'Digit5' })).toBe(false);
    });

    it('les touches n’atteignent pas les cartes pendant la partie, puis sont rendues', () => {
        const seen: string[] = [];
        const r = render(<Probe active onKey={(k) => seen.push(k)} />);
        const btn = r.container.querySelector('button') as HTMLButtonElement;
        const press = (key: string) => {
            const ev = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
            act(() => {
                btn.dispatchEvent(ev);
            });
            return ev.defaultPrevented;
        };
        expect(press('1')).toBe(true);
        expect(press('Enter')).toBe(true);
        expect(seen).toEqual([]);
        press('Escape');
        expect(seen).toEqual(['Escape']);
        act(() => r.root.render(<Probe active={false} onKey={(k) => seen.push(k)} />));
        press('Enter');
        expect(seen).toEqual(['Escape', 'Enter']);
        r.unmount();
    });
});
