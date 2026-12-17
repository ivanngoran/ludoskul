import { describe, expect, it, vi } from 'vitest';
import { act, useState } from 'react';
import { render } from '../test/render.js';
import { OtpInput } from './OtpInput.js';

function Harness({ onComplete }: { onComplete: (v: string) => void }) {
    const [v, setV] = useState('');
    return <OtpInput value={v} onChange={setV} onComplete={onComplete} />;
}

describe('OtpInput', () => {
    it('6 cases numériques, collage d’un code complet → onComplete', () => {
        const done = vi.fn();
        const r = render(<Harness onComplete={done} />);
        const inputs = r.container.querySelectorAll('input');
        expect(inputs).toHaveLength(6);
        expect(inputs[0]?.getAttribute('autocomplete')).toBe('one-time-code');
        expect(inputs[0]?.getAttribute('inputmode')).toBe('numeric');
        const ev = new Event('paste', { bubbles: true, cancelable: true }) as Event & { clipboardData: { getData: () => string } };
        Object.defineProperty(ev, 'clipboardData', { value: { getData: () => '12 34-56' } });
        act(() => {
            inputs[0]?.dispatchEvent(ev);
        });
        expect([...r.container.querySelectorAll('input')].map((i) => i.value).join('')).toBe('123456');
        expect(done).toHaveBeenCalledWith('123456');
        r.unmount();
    });
});
