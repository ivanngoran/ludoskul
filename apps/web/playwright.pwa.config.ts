import { defineConfig, devices } from '@playwright/test';

/** E2E PWA : build de production + `vite preview` (service worker actif), API injoignable. */
export default defineConfig({
    testDir: './e2e-pwa',
    timeout: 60_000,
    retries: process.env.CI ? 1 : 0,
    reporter: process.env.CI ? 'github' : 'list',
    use: { baseURL: 'http://localhost:4173', locale: 'fr-FR', serviceWorkers: 'allow' },
    projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
    webServer: {
        command: 'pnpm build && pnpm preview --port 4173 --strictPort',
        url: 'http://localhost:4173',
        timeout: 180_000,
        reuseExistingServer: !process.env.CI,
        env: { LUDOSKUL_API_PROXY: 'http://127.0.0.1:9' },
    },
});
