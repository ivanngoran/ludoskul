import { expect, test } from '@playwright/test';
import { mockApi } from './mockApi';

test('en jeu, le clavier ne répond pas (1-4, A-D, Entrée, Espace, Tab)', async ({ page }) => {
    const api = await mockApi(page);
    await page.goto('/');
    await page.getByRole('button', { name: /Jouer/ }).first().click();
    await page.goto('/play/ADD/training?level=1');
    await expect(page.getByRole('button', { name: 'Réponse 3' })).toBeVisible();
    for (const key of ['1', '2', 'a', 'D', 'Enter', ' ', 'Tab', 'Tab', 'Enter']) await page.keyboard.press(key);
    await page.waitForTimeout(500);
    expect(api.answers).toHaveLength(0);
    await page.getByRole('button', { name: 'Réponse 3' }).click();
    await expect.poll(() => api.answers.length).toBe(1);
});

test('hors jeu, la connexion se fait au clavier', async ({ page }) => {
    await mockApi(page);
    await page.goto('/login');
    await page.keyboard.press('Tab');
    const focused = await page.evaluate(() => document.activeElement?.textContent ?? '');
    expect(focused.length).toBeGreaterThan(0);
    await page.getByRole('button', { name: /Email/ }).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByLabel(/adresse email/i)).toBeVisible();
});
