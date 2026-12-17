import { act } from 'react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render as baseRender } from '../test/render.js';
import { pwaStub } from '../test/pwaRegisterStub.js';
import { useToasts } from '../stores/toastStore.js';
import { NETWORK_ONLY_PATHS, pwaManifest, workboxOptions } from './config.js';
import { InstallCard, InstallSettings } from './InstallPrompt.js';
import { dismissInstallCard, initInstallListeners, installCardDismissed, isIos, promptInstall, useInstall, type BeforeInstallPromptEvent } from './install.js';
import { PwaUpdatePrompt } from './PwaUpdatePrompt.js';
import { isInGame } from './updates.js';

function fakePrompt(outcome: 'accepted' | 'dismissed'): BeforeInstallPromptEvent {
    const e = new Event('beforeinstallprompt') as BeforeInstallPromptEvent;
    Object.assign(e, { prompt: vi.fn(() => Promise.resolve()), userChoice: Promise.resolve({ outcome }) });
    return e;
}

const mounted: Array<() => void> = [];
function render(ui: Parameters<typeof baseRender>[0]) {
    const r = baseRender(ui);
    mounted.push(r.unmount);
    return r;
}

const buttons = (c: HTMLElement) => [...c.querySelectorAll('button')];
function byText(c: HTMLElement, text: string): HTMLButtonElement {
    const b = buttons(c).find((x) => x.textContent?.includes(text));
    if (!b) throw new Error(`Bouton « ${text} » introuvable`);
    return b;
}

beforeEach(() => {
    useInstall.setState({ deferred: null, installed: false });
    useToasts.setState({ toasts: [] });
    pwaStub.needRefresh = false;
});
afterEach(() => {
    while (mounted.length) mounted.pop()?.();
});

describe('manifeste PWA', () => {
    it('installable : nom, standalone, couleurs, langue FR', () => {
        expect(pwaManifest).toMatchObject({ short_name: 'Ludoskul', lang: 'fr', display: 'standalone', start_url: '/', scope: '/' });
        expect(pwaManifest.theme_color).toMatch(/^#[0-9a-f]{6}$/i);
        expect(pwaManifest.background_color).toMatch(/^#[0-9a-f]{6}$/i);
    });

    it('icônes PNG 192 et 512, versions maskable comprises', () => {
        const png = pwaManifest.icons.filter((i) => i.type === 'image/png');
        for (const purpose of ['any', 'maskable']) {
            const sizes = png.filter((i) => i.purpose === purpose).map((i) => i.sizes);
            expect(sizes).toEqual(expect.arrayContaining(['192x192', '512x512']));
        }
    });
});

describe('service worker : rien de privé en cache', () => {
    it("aucune mise en cache à l'exécution (API, auth, socket passent au réseau)", () => {
        expect(workboxOptions.runtimeCaching).toEqual([]);
    });

    it('repli de navigation hors API / santé / socket', () => {
        const denied = (path: string) => NETWORK_ONLY_PATHS.some((r) => r.test(path));
        for (const p of ['/api/auth/refresh', '/api', '/health', '/socket.io/?EIO=4', '/.well-known/security.txt']) expect(denied(p)).toBe(true);
        for (const p of ['/', '/play', '/play/ADD/training', '/auth/google/callback', '/apiculture']) expect(denied(p)).toBe(false);
    });

    it('mise à jour sur demande (pas de skipWaiting automatique)', () => {
        expect(workboxOptions.skipWaiting).toBe(false);
        expect(workboxOptions.clientsClaim).toBe(false);
        expect(workboxOptions.globPatterns.join()).toMatch(/js/);
    });
});

describe('invitation à installer', () => {
    it('capture beforeinstallprompt sans afficher la mini-barre du navigateur', () => {
        initInstallListeners();
        const e = fakePrompt('dismissed');
        const prevent = vi.spyOn(e, 'preventDefault');
        window.dispatchEvent(e);
        expect(prevent).toHaveBeenCalled();
        expect(useInstall.getState().deferred).toBe(e);
        window.dispatchEvent(new Event('appinstalled'));
        expect(useInstall.getState()).toMatchObject({ installed: true, deferred: null });
    });

    it('promptInstall : accepté → installé ; l’événement ne sert qu’une fois', async () => {
        expect(await promptInstall()).toBe(false);
        const e = fakePrompt('accepted');
        useInstall.setState({ deferred: e });
        expect(await promptInstall()).toBe(true);
        expect(e.prompt).toHaveBeenCalledTimes(1);
        expect(useInstall.getState()).toMatchObject({ installed: true, deferred: null });
    });

    it('carte de l’accueil : visible seulement si le navigateur propose, « Plus tard » la masque 30 jours', () => {
        expect(render(<InstallCard />).container.textContent).toBe('');

        act(() => useInstall.setState({ deferred: fakePrompt('dismissed') }));
        const { container } = render(<InstallCard />);
        expect(container.textContent).toContain('Installer Ludoskul');
        act(() => byText(container, 'Plus tard').click());
        expect(container.textContent).toBe('');
        expect(installCardDismissed()).toBe(true);
        expect(installCardDismissed(new Date(Date.now() + 31 * 86_400_000))).toBe(false);
    });

    it('carte masquée si « Plus tard » récent', () => {
        dismissInstallCard();
        useInstall.setState({ deferred: fakePrompt('dismissed') });
        expect(render(<InstallCard />).container.textContent).toBe('');
    });

    it('réglages : bouton si proposé, sinon marche à suivre, « installé » une fois fait', async () => {
        const e = fakePrompt('accepted');
        useInstall.setState({ deferred: e });
        const { container } = render(<InstallSettings />);
        await act(async () => {
            byText(container, 'Installer l’application').click();
            await Promise.resolve();
        });
        expect(e.prompt).toHaveBeenCalled();
        expect(container.textContent).toContain('est installé');

        act(() => useInstall.setState({ deferred: null, installed: false }));
        expect(render(<InstallSettings />).container.textContent).toMatch(/Installer|écran d’accueil/);
    });

    it('détecte iPhone, iPad et iPadOS « bureau »', () => {
        expect(isIos('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)', 5)).toBe(true);
        expect(isIos('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5)).toBe(true);
        expect(isIos('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0)).toBe(false);
        expect(isIos('Mozilla/5.0 (Linux; Android 14; Pixel 7)', 5)).toBe(false);
    });
});

describe('mise à jour de l’application', () => {
    it('isInGame : seulement l’écran de partie', () => {
        expect(isInGame('/play/ADD/training')).toBe(true);
        expect(isInGame('/play/ADD/arcade')).toBe(true);
        expect(isInGame('/play')).toBe(false);
        expect(isInGame('/play/ADD')).toBe(false);
    });

    it('propose « Mettre à jour » et recharge sur demande', () => {
        pwaStub.needRefresh = true;
        const update = vi.fn(() => Promise.resolve());
        pwaStub.updateServiceWorker = update;
        const { container } = render(
            <MemoryRouter initialEntries={['/play']}>
                <PwaUpdatePrompt />
            </MemoryRouter>,
        );
        expect(container.textContent).toContain('nouvelle version');
        act(() => byText(container, 'Mettre à jour').click());
        expect(update).toHaveBeenCalledWith(true);
    });

    it('« Plus tard » referme le bandeau', () => {
        pwaStub.needRefresh = true;
        const { container } = render(
            <MemoryRouter initialEntries={['/settings']}>
                <PwaUpdatePrompt />
            </MemoryRouter>,
        );
        act(() => byText(container, 'Plus tard').click());
        expect(container.textContent).toBe('');
    });

    it('jamais en pleine partie', () => {
        pwaStub.needRefresh = true;
        const { container } = render(
            <MemoryRouter initialEntries={['/play/ADD/arcade']}>
                <PwaUpdatePrompt />
            </MemoryRouter>,
        );
        expect(container.textContent).toBe('');
    });

    it('prêt hors ligne : petit message', () => {
        render(
            <MemoryRouter>
                <PwaUpdatePrompt />
            </MemoryRouter>,
        );
        act(() => pwaStub.options?.onOfflineReady?.());
        expect(useToasts.getState().toasts.map((t) => t.text).join()).toMatch(/sans internet/);
    });
});
