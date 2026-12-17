/** Messages d'erreur FR lisibles par un enfant ou un parent (08-§7, 08b-§4). Jamais « Faux ». */
const MESSAGES: Record<string, string> = {
    NETWORK: 'Pas de connexion au serveur. Vérifie ta connexion internet puis réessaie.',
    RATE_LIMITED: 'Doucement ! Réessaie dans quelques secondes.',
    UNAUTHORIZED: 'Ta session a expiré. Reconnecte-toi pour continuer.',
    TOKEN_EXPIRED: 'Ta session a expiré. Reconnecte-toi pour continuer.',
    FORBIDDEN: 'Tu n’as pas accès à cette action.',
    NOT_FOUND: 'Introuvable. Il a peut-être été supprimé.',
    INVALID_OTP: 'Ce code n’est pas le bon. Vérifie les chiffres et réessaie.',
    OTP_EXPIRED: 'Code expiré — demande un nouveau code.',
    OTP_TOO_MANY_ATTEMPTS: 'Trop d’essais avec ce code. Demande un nouveau code.',
    RESEND_TOO_SOON: 'Patiente un peu avant de redemander un code.',
    PHONE_INVALID: 'Ce numéro ne semble pas valide. Vérifie l’indicatif du pays et les chiffres.',
    EMAIL_INVALID: 'Cette adresse email ne semble pas valide.',
    INVALID_CREDENTIALS: 'Identifiant ou mot de passe incorrect.',
    EMAIL_TAKEN: 'Cette adresse est déjà utilisée. Essaie de te connecter.',
    PSEUDO_TAKEN: 'Ce pseudo est déjà pris : essaie-en un autre !',
    WEAK_PASSWORD: 'Mot de passe trop simple : au moins 8 caractères avec des lettres et des chiffres, et pas un mot de passe courant.',
    PSEUDO_NOT_ALLOWED: 'Ce pseudo n’est pas possible. Choisis un surnom rigolo, sans gros mot, sans ton vrai nom ni numéro de téléphone 🙂',
    AGE_RESTRICTED: 'Il faut avoir 15 ans ou plus. Demande à un parent de créer ton profil enfant.',
    AGE_CONFIRMATION_REQUIRED: 'Coche la case « J’ai 15 ans ou plus » pour apparaître dans le classement public.',
    TERMS_OUTDATED: 'Les conditions d’utilisation ont changé : relis-les puis coche à nouveau la case.',
    CHILDREN_LIMIT: 'Tu as déjà 10 profils enfants. Supprime-en un pour en créer un nouveau.',
    OAUTH_PROVIDER_NOT_CONFIGURED: 'Ce moyen de connexion n’est pas disponible pour le moment. Choisis-en un autre.',
    OAUTH_STATE_INVALID: 'La connexion a pris trop de temps ou a été ouverte dans un autre onglet. Recommence.',
    TOO_MANY_CONNECTIONS: 'Trop d’onglets ouverts sur le classement. Ferme-en un et réessaie.',
    LAST_AUTH_METHOD: 'Impossible : c’est ton dernier moyen de connexion. Ajoutes-en un autre d’abord.',
    ALREADY_LINKED: 'Ce compte est déjà relié à un autre profil Ludoskul.',
    EMAIL_CONFLICT: 'Un autre compte utilise déjà cette adresse. Tu peux fusionner les deux comptes.',
    PROVIDER_ERROR: 'La connexion n’a pas pu être vérifiée. Réessaie ou choisis un autre moyen.',
    PARENTAL_CONSENT_REQUIRED: 'L’accord d’un parent est nécessaire pour continuer.',
    GUEST_UPGRADE_REQUIRED: 'Sauvegarde d’abord ta progression en créant un compte.',
    BLOCK_IN_PROGRESS: 'Termine d’abord ce bloc de 3 questions, puis tu pourras changer.',
    SESSION_ACTIVE: 'Une partie est déjà en cours sur cet exercice.',
    KEYBOARD_NOT_ALLOWED: 'En jeu, on répond avec la souris ou le doigt.',
    ANSWER_REJECTED: 'Cette réponse n’a pas pu être comptée (temps dépassé).',
    MAINTENANCE: 'Ludoskul fait une petite sieste de maintenance. Reviens dans quelques minutes !',
    SERVER: 'Le serveur fait une petite pause. Réessaie dans un instant.',
    OFFLINE_ARCADE: 'L’Arcade a besoin d’internet pour le classement. Joue en Entraînement en attendant !',
    NOT_PLAYABLE: 'Cet exercice arrive bientôt : il n’est pas encore jouable.',
};

/** Message FR pour un code d'erreur API (repli : message serveur s'il existe, sinon générique par statut). */
export function frMessage(code: string | undefined, status: number, serverMessage?: string): string {
    if (code && MESSAGES[code]) return MESSAGES[code] as string;
    if (status === 429) return MESSAGES.RATE_LIMITED as string;
    if (serverMessage && serverMessage.trim()) return serverMessage;
    if (status === 0) return MESSAGES.NETWORK as string;
    if (status >= 500) return MESSAGES.SERVER as string;
    if (status === 401) return MESSAGES.UNAUTHORIZED as string;
    if (status === 404) return MESSAGES.NOT_FOUND as string;
    return 'Oups, quelque chose n’a pas marché. Réessaie.';
}

export function messageFor(code: keyof typeof MESSAGES | string): string {
    return MESSAGES[code] ?? 'Oups, quelque chose n’a pas marché. Réessaie.';
}
