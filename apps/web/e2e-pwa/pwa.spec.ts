import { expect, test } from '@playwright/test';

/**
 * PWA (FE-7.1) sur le build de production servi par `vite preview` (le service worker n'existe pas en dev).
 * Lancer : `pnpm --filter @ludoskul/web test:e2e:pwa` (Chromium installé une fois via `playwright install chromium`).
 */

test('manifeste installable et icônes servies', async ({ page, request }) => {
    await page.goto('/');
    const href = await page.locator('link[rel="manifest"]').getAttribute('href');
    expect(href).toBe('/manifest.webmanifest');
    const res = await request.get('/manifest.webmanifest');
    expect(res.ok()).toBe(true);
    const manifest = (await res.json()) as { display: string; icons: Array<{ src: string; purpose?: string }> };
    expect(manifest.display).toBe('standalone');
    expect(manifest.icons.some((i) => i.purpose === 'maskable')).toBe(true);
    for (const icon of manifest.icons) expect((await request.get(icon.src)).ok(), icon.src).toBe(true);
    expect((await request.get('/icons/apple-touch-icon-180.png')).ok()).toBe(true);
});

test("hors ligne : l'appli se rouvre depuis le cache, sans aucune réponse d'API stockée", async ({ page, context }) => {
    await page.goto('/');
    await page.evaluate(async () => {
        await navigator.serviceWorker.ready;
    });
    // Le précache est rempli à l'installation ; la page devient contrôlée après rechargement.
    await page.reload();
    await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);

    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('h1').first()).toBeVisible();
    await page.goto('/play/ADD/training?level=2');
    await expect(page.locator('#root')).not.toBeEmpty();

    const cached = await page.evaluate(async () => {
        const urls: string[] = [];
        for (const name of await caches.keys()) {
            const cache = await caches.open(name);
            for (const req of await cache.keys()) urls.push(new URL(req.url).pathname);
        }
        return urls;
    });
    expect(cached.length).toBeGreaterThan(10);
    expect(cached.filter((u) => /^\/(api|health|socket\.io)/.test(u))).toEqual([]);
    await context.setOffline(false);
});
