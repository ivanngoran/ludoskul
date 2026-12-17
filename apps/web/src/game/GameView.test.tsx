import { afterEach, describe, expect, it } from 'vitest';
import { act } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '../test/render.js';
import { useNetStore } from '../stores/netStore.js';
import { usePrefs } from '../stores/prefsStore.js';
import { LocalBackend } from './backend.js';
import { createGameStore } from './gameStore.js';
import { GameView } from './GameView.js';

async function flush() {
    await act(async () => {
        await new Promise((r) => setTimeout(r, 0));
    });
}

/** Les générateurs locaux sont importés à la demande : on attend la fin du chargement. */
async function ready(store: ReturnType<typeof createGameStore>) {
    for (let i = 0; i < 100 && store.getState().phase === 'loading'; i++) {
        await act(async () => {
            await new Promise((r) => setTimeout(r, 10));
        });
    }
}

function mount(mode: 'TRAINING' | 'ARCADE' = 'TRAINING') {
    useNetStore.setState({ apiReachable: false, browserOnline: false });
    usePrefs.setState({ soundOn: false, reducedMotion: 'on' });
    let t = 10_000;
    const clock = { now: () => t, advance: (ms: number) => (t += ms) };
    const store = createGameStore({ code: 'ADD', mode, level: 2, backend: new LocalBackend(undefined, 'view-test'), now: clock.now });
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const r = render(
        <QueryClientProvider client={qc}>
            <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
                <GameView store={store} onRestart={() => undefined} />
            </MemoryRouter>
        </QueryClientProvider>,
    );
    return { r, store, clock };
}


afterEach(() => {
    document.body.innerHTML = '';
});

describe('écran de jeu (pointeur seul)', () => {
    it('affiche la question, 4 grandes cartes non focalisables et l’indicateur hors ligne', async () => {
        const { r, store } = mount();
        await ready(store);
        expect(store.getState().phase).toBe('question');
        const q = store.getState().questions[0];
        expect(r.container.textContent).toContain(q?.prompt ?? '###');
        const answerButtons = [...r.container.querySelectorAll<HTMLButtonElement>('button')].filter((b) => q?.options.some((o) => b.getAttribute('aria-label')?.includes(o) || b.textContent === o));
        expect(answerButtons.length).toBe(q?.options.length);
        for (const b of answerButtons) expect(b.tabIndex).toBe(-1);
        expect(r.container.textContent).toMatch(/Hors ligne/);
        r.unmount();
    });

    it('un clic pointeur répond ; Entrée / « 1 » ne répondent pas', async () => {
        const { r, store, clock } = mount();
        await ready(store);
        const q = store.getState().questions[0];
        const answerButtons = [...r.container.querySelectorAll<HTMLButtonElement>('button')].filter((b) => q?.options.some((o) => b.getAttribute('aria-label')?.includes(o) || b.textContent === o));
        const first = answerButtons[0] as HTMLButtonElement;
        clock.advance(1_000);
        act(() => {
            first.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
            window.dispatchEvent(new KeyboardEvent('keydown', { key: '1', bubbles: true, cancelable: true }));
        });
        // Activation clavier d'un bouton = clic avec detail 0 : ignoré.
        act(() => {
            first.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 0 }));
        });
        await flush();
        expect(store.getState().answeredCount).toBe(0);
        act(() => {
            first.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse' }));
            first.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
        });
        await flush();
        expect(store.getState().answeredCount).toBe(1);
        expect(store.getState().phase).toBe('feedback');
        expect(r.container.textContent).toMatch(/La réponse est|Bravo|Super|Génial|Excellent|Parfait|Bien joué|Top/);
        r.unmount();
    });
});
