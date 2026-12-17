import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { pwaManifest, workboxOptions } from './src/pwa/config';

/**
 * CSP opposable 10-§2, injectée au build uniquement (le serveur de dev injecte du CSS inline).
 * `connect-src` s'adapte à VITE_API_URL / VITE_WS_URL (défaut : même origine).
 */
function cspPlugin(env: Record<string, string>): Plugin {
    const origins = new Set<string>();
    for (const raw of [env.VITE_API_URL, env.VITE_WS_URL]) {
        if (!raw) continue;
        try {
            const u = new URL(raw);
            origins.add(u.origin);
            origins.add(`${u.protocol === 'https:' ? 'wss:' : 'ws:'}//${u.host}`);
        } catch {
            // URL invalide : ignorée (même origine).
        }
    }
    const connect = ["'self'", ...origins].join(' ');
    const policy = [
        "default-src 'self'",
        "script-src 'self'",
        "style-src 'self'",
        `connect-src ${connect}`,
        "img-src 'self' data:",
        "manifest-src 'self'",
        "worker-src 'self'",
        "media-src 'self'",
        "font-src 'self'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
    ].join('; ');
    return {
        name: 'ludoskul-csp',
        apply: 'build',
        transformIndexHtml(html) {
            return html.replace('<!-- CSP -->', `<meta http-equiv="Content-Security-Policy" content="${policy}" />`);
        },
    };
}

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, process.cwd(), 'VITE_');
    const apiTarget = process.env.LUDOSKUL_API_PROXY ?? 'http://localhost:3001';
    return {
        plugins: [
            react(),
            cspPlugin(env),
            // PWA (22-§4, FE-7.1) : manifeste + service worker Workbox (précache du build, rien d'autre).
            VitePWA({
                registerType: 'prompt',
                // Enregistrement via `virtual:pwa-register/react` (PwaUpdatePrompt) : aucun script en ligne (CSP).
                injectRegister: false,
                manifestFilename: 'manifest.webmanifest',
                includeAssets: ['favicon.svg', 'icons/*.png'],
                manifest: pwaManifest,
                workbox: workboxOptions,
                // Pas de service worker en dev : HMR et E2E (API simulée) restent inchangés.
                devOptions: { enabled: false },
            }),
        ],
        server: {
            port: 5173,
            proxy: {
                '/api': { target: apiTarget, changeOrigin: false },
                '/health': { target: apiTarget },
                '/socket.io': { target: apiTarget, ws: true },
            },
        },
        preview: {
            port: 4173,
            proxy: {
                '/api': { target: apiTarget },
                '/health': { target: apiTarget },
                '/socket.io': { target: apiTarget, ws: true },
            },
        },
        build: {
            // Générateurs + banques (~440 kB) chargés seulement hors ligne.
            chunkSizeWarningLimit: 460,
            rollupOptions: {
                // @ludoskul/shared est un « barrel » sans effets de bord : on n'embarque que ce qui est importé.
                treeshake: {
                    moduleSideEffects: (id: string) => !/packages[\\/]shared[\\/]dist[\\/]/.test(id),
                },
            },
        },
    };
});
