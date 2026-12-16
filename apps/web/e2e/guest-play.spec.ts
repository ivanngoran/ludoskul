import { expect, test } from '@playwright/test';
import { mockApi } from './mockApi';

test('invité : « Jouer » → hub en moins de 10 s → entraînement Addition au pointeur', async ({ page }) => {
    const api = await mockApi(page);
    const t0 = Date.now();
    await page.goto('/');
    await page.getByRole('button', { name: /Jouer/ }).first().click();
    await expect(page.getByRole('heading', { name: 'Calcul' })).toBeVisible();
    expect(Date.now() - t0).toBeLessThan(10_000);
    await expect(page.getByText('Non sauvegardé', { exact: false })).toBeVisible();
    await expect(page.getByText('Défi du jour')).toBeVisible();

    await page.getByRole('link', { name: /Addition/ }).first().click();
    await page.getByRole('button', { name: /S’entraîner au niveau 1/ }).click();

    const card = page.getByRole('button', { name: 'Réponse 3' });
    await expect(card).toBeVisible();
    const box = await card.boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(48);
    await card.click();
    await expect.poll(() => api.answers.length).toBe(1);
    expect(api.answers[0]).toMatchObject({ chosen: '3', index: 0, level: 1 });
    expect(['mouse', 'touch']).toContain(api.answers[0]?.inputMode);
    expect(api.sessions[0]).toMatchObject({ exerciseCode: 'ADD', mode: 'TRAINING', level: 1 });
});

test('mauvaise réponse : la bonne réponse et l’explication s’affichent', async ({ page }) => {
    const api = await mockApi(page);
    await page.goto('/');
    await page.getByRole('button', { name: /Jouer/ }).first().click();
    await page.goto('/play/ADD/training?level=4');
    await page.getByRole('button', { name: 'Réponse 7' }).click();
    await expect(page.getByText(/La réponse est/)).toBeVisible();
    await expect(page.getByText('4 + 2 = 6')).toBeVisible();
    expect(api.answers).toHaveLength(1);
});
