import { expect, test } from '@playwright/test';
import { mockApi } from './mockApi';

test('serveur injoignable : invité local, entraînement hors ligne, Arcade bloquée', async ({ page }) => {
    await mockApi(page, { offline: true });
    await page.goto('/');
    await page.getByRole('button', { name: /Jouer/ }).first().click();
    await expect(page.getByText('Hors ligne').first()).toBeVisible();
    await page.goto('/play/ADD/training?level=3');
    const cards = page.locator('button[aria-label^="Réponse "]');
    await expect(cards).toHaveCount(4);
    await cards.first().click();
    await expect(page.getByText(/La réponse est|Bravo|Super|Génial|Excellent|Parfait|Bien joué|Top/).first()).toBeVisible();
    const pending = await page.evaluate(() => JSON.parse(localStorage.getItem('ludo:v1') ?? '{}').offline?.pending?.length ?? 0);
    expect(pending).toBe(1);
    const stored = await page.evaluate(() => localStorage.getItem('ludo:v1') ?? '');
    expect(stored).not.toMatch(/accessToken|tok/);

    await page.goto('/play/ADD/arcade');
    await expect(page.getByText(/Arcade a besoin d’internet/)).toBeVisible();
});

test('exercice sans générateur hors ligne : « Bientôt »', async ({ page }) => {
    await mockApi(page, { offline: true });
    await page.goto('/');
    await page.getByRole('button', { name: /Jouer/ }).first().click();
    await page.goto('/play?matiere=FRANCAIS');
    await expect(page.getByText('⏳ Bientôt').first()).toBeVisible();
});
