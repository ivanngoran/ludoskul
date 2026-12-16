import { endpoints, type OAuthProvider } from './api/endpoints.js';
import { isSafeExternalUrl, saveOAuthIntent, type OAuthIntent } from './authFlow.js';

/** Lance un OAuth Google/Apple : URL fournie par l'API (https vérifié), intention mémorisée pour le retour. */
export async function startOAuth(provider: OAuthProvider, intent: OAuthIntent, next: string): Promise<void> {
    const redirect = `${window.location.origin}/auth/${provider}/callback`;
    const { url } = await endpoints.oauthUrl(provider, redirect);
    if (!isSafeExternalUrl(url)) throw new Error('URL de connexion invalide');
    saveOAuthIntent({ intent, next, provider });
    window.location.assign(url);
}
