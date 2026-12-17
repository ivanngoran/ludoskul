/** Vérification d'une nouvelle version : toutes les heures, seulement en ligne. */
export const UPDATE_CHECK_MS = 60 * 60 * 1000;

/** Écran de partie (`/play/:code/:mode`) : aucune interruption pendant le jeu (10-§1). */
export function isInGame(pathname: string): boolean {
    return /^\/play\/[^/]+\/[^/]+/.test(pathname);
}
