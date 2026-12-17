/**
 * Configuration PWA (22-§4, FE-7.1) : manifeste et règles du service worker.
 * Données pures, importées par vite.config.ts et vérifiées par les tests.
 *
 * Règle de sécurité (10-§2, 08b) : le service worker ne met en cache QUE le code de l'application
 * (fichiers du build, précache). Aucune réponse d'API, d'authentification ni de socket n'est
 * interceptée ou stockée : ces requêtes passent directement au réseau.
 */

export const THEME_COLOR = '#c2410c';
export const BACKGROUND_COLOR = '#fff8ec';

export const pwaManifest = {
    id: '/',
    name: 'Ludoskul — Apprendre en jouant',
    short_name: 'Ludoskul',
    description: 'Jeux éducatifs gratuits pour les 6-14 ans : maths, français, sciences, histoire-géo et anglais. Sans pub, sans pistage.',
    lang: 'fr',
    dir: 'ltr' as const,
    start_url: '/',
    scope: '/',
    display: 'standalone' as const,
    display_override: ['standalone', 'minimal-ui'] as Array<'standalone' | 'minimal-ui'>,
    orientation: 'any' as const,
    background_color: BACKGROUND_COLOR,
    theme_color: THEME_COLOR,
    categories: ['education', 'games', 'kids'],
    icons: [
        { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
        { src: '/icons/icon-maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
        { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        { src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
    ],
    shortcuts: [
        { name: 'Jouer', short_name: 'Jouer', url: '/play', icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }] },
        { name: 'Classements', short_name: 'Classements', url: '/ranking', icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }] },
    ],
};

/** Chemins jamais servis par le repli de navigation (réseau direct : API, santé, socket, fichiers bien connus). */
export const NETWORK_ONLY_PATHS: RegExp[] = [/^\/api(\/|$)/, /^\/health(\/|$)/, /^\/socket\.io(\/|$)/, /^\/\.well-known\//];

export const workboxOptions = {
    // Tout le build (générateurs inclus) pour jouer hors ligne dès la première visite terminée.
    globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest,woff2,mp3}'],
    // Le morceau « générateurs + banques » dépasse 2 Mo non compressé à terme : marge à 5 Mo.
    maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
    // Fichiers fingerprintés : pas de paramètre anti-cache en plus.
    dontCacheBustURLsMatching: /^assets\//,
    navigateFallback: '/index.html',
    navigateFallbackDenylist: NETWORK_ONLY_PATHS,
    cleanupOutdatedCaches: true,
    // Mise à jour à la demande du joueur (jamais au milieu d'une partie) : voir PwaUpdatePrompt.
    clientsClaim: false,
    skipWaiting: false,
    // Aucune mise en cache à l'exécution : surtout pas l'API (données privées, jetons).
    runtimeCaching: [],
    sourcemap: false,
};
