import { defineConfig, devices } from '@playwright/test';

/**
 * E2E Ludoskul (API simulée par `page.route`, aucun backend requis).
 * Lancer : `pnpm --filter @ludoskul/web exec playwright install chromium` (une fois) puis `pnpm --filter @ludoskul/web test:e2e`.
 */
export default defineConfig({
    testDir: './e2e',
    timeout: 30_000,
    fullyParallel: true,
    retries: process.env.CI ? 1 : 0,
    reporter: process.env.CI ? 'github' : 'list',
    use: {
        baseURL: 'http://localhost:5173',
        trace: 'retain-on-failure',
        locale: 'fr-FR',
    },
    projects: [
        { name: 'mobile', use: { ...devices['Pixel 7'] } },
        { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    ],
    webServer: {
        command: 'pnpm dev --port 5173 --strictPort',
        url: 'http://localhost:5173',
        reuseExistingServer: !process.env.CI,
        // Proxy vers un port fermé : toute requête non simulée échoue (pas de vrai backend).
        env: { LUDOSKUL_API_PROXY: 'http://127.0.0.1:9' },
    },
});
