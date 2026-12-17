/**
 * Modération des pseudos (10-§2 « Pseudos modérés », 08b-§2, revue sécurité E5).
 * Partagée front/back : le front pré-vérifie pour un message immédiat, le serveur fait foi.
 *
 * Refusés :
 *  - gros mots / insultes / termes haineux ou sexuels courants FR/EN (y compris l3375p34k, lettres répétées) ;
 *  - identité réelle probable : « Prénom Nom » avec espace, suite de ≥ 6 chiffres (téléphone, date) ;
 *  - coordonnées : email, URL, nom de messagerie (gmail, whatsapp…).
 * Limites assumées : liste courte et volontairement prudente (pas de faux positifs sur « Unique »,
 * « Computer », « Faucon »…) ; complétée par le signalement 09-§4 et la revue humaine.
 */

export type PseudoRejection = 'PROFANITY' | 'REAL_NAME' | 'DIGITS' | 'CONTACT';

/** Mots refusés même à l'intérieur d'un autre mot (assez longs/spécifiques pour éviter les faux positifs). */
const SUBSTRING_WORDS = [
    // FR
    'connard',
    'connasse',
    'salope',
    'salaud',
    'putain',
    'encule',
    'batard',
    'merde',
    'niquer',
    'nique ta',
    'tapette',
    'gouine',
    'negre',
    'bougnoul',
    'youpin',
    'couille',
    'branleur',
    'branlette',
    'pouffiasse',
    'grognasse',
    'enfoire',
    'trouduc',
    'pedophile',
    'violeur',
    'porno',
    'cochonne',
    'sodomie',
    'hitler',
    // EN
    'fuck',
    'shit',
    'bitch',
    'asshole',
    'pussy',
    'nigger',
    'nigga',
    'faggot',
    'slut',
    'whore',
    'bastard',
    'dildo',
    'blowjob',
    'motherf',
    'wank',
    'jizz',
];

/** Mots refusés seulement s'ils forment un segment entier (évite « unique », « computer », « violet »…). */
const TOKEN_WORDS = [
    'con',
    'conne',
    'pute',
    'putes',
    'nique',
    'ntm',
    'fdp',
    'bite',
    'cul',
    'pd',
    'pede',
    'chatte',
    'viol',
    'pedo',
    'sexe',
    'sex',
    'sexy',
    'porn',
    'nazi',
    'cunt',
    'dick',
    'cock',
    'ass',
    'fag',
    'kkk',
    'daech',
];

/** Coordonnées / messageries (un pseudo n'est jamais un moyen de contact). */
const CONTACT_WORDS = ['http', 'www', 'gmail', 'hotmail', 'yahoo', 'outlook', 'icloud', 'whatsapp', 'snapchat', 'instagram', 'tiktok', 'telegram', 'facebook'];

const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '8': 'b', '@': 'a', $: 's', '!': 'i', '|': 'i' };

function stripAccents(s: string): string {
    return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function deLeet(s: string): string {
    return s.replace(/[0134578@$!|]/g, (c) => LEET[c] ?? c);
}

/** Supprime les lettres répétées (« fuuuck » → « fuck »). */
function squeeze(s: string): string {
    return s.replace(/(.)\1+/g, '$1');
}

/** Segments : séparateurs `_ - . espace`, chiffres, et changement de casse (« GrosCon » → gros, con). */
function tokens(raw: string): string[] {
    return stripAccents(raw)
        .replace(/([a-z])([A-Z])/g, '$1 $2')
        .split(/[\s_\-.0-9]+/)
        .map((t) => t.toLowerCase())
        .filter(Boolean);
}

const SUBSTRING_SQUEEZED = SUBSTRING_WORDS.map((w) => squeeze(w.replace(/\s+/g, '')));
const TOKEN_SET = new Set(TOKEN_WORDS);
/** Formes « sans lettres doublées » (« fuuck » → « fuck ») ; seulement si ≥ 3 lettres (« kkk » → « k » ne bannit pas « K »). */
const TOKEN_SQUEEZED = new Set(TOKEN_WORDS.map(squeeze).filter((w) => w.length >= 3));

/** `null` si le pseudo est acceptable, sinon la raison du refus. */
export function moderatePseudo(pseudo: string): PseudoRejection | null {
    const raw = pseudo.trim();
    if (/[@]|https?:|www\.|\.(com|fr|net|org|io|ci|sn)\b/i.test(raw)) return 'CONTACT';
    if (/\d{6,}/.test(raw.replace(/[\s_.-]/g, ''))) return 'DIGITS';
    // « Prénom Nom » : deux mots alphabétiques séparés par une espace (le schéma refuse déjà l'espace).
    if (/^\p{Lu}\p{Ll}+\s+\p{Lu}[\p{L}'-]+$/u.test(raw)) return 'REAL_NAME';

    const flat = stripAccents(raw).toLowerCase().replace(/[\s_\-.]+/g, '');
    const variants = new Set([flat, deLeet(flat), squeeze(flat), squeeze(deLeet(flat))]);
    for (const v of variants) {
        if (CONTACT_WORDS.some((w) => v.includes(w))) return 'CONTACT';
        if (SUBSTRING_SQUEEZED.some((w) => v.includes(w))) return 'PROFANITY';
    }
    const toks = tokens(raw);
    const leetToks = tokens(deLeet(stripAccents(raw)));
    for (const t of [...toks, ...leetToks]) {
        if (TOKEN_SET.has(t) || TOKEN_SQUEEZED.has(squeeze(t))) return 'PROFANITY';
    }
    return null;
}

/** Message bienveillant (enfants) commun front/back. */
export const PSEUDO_NOT_ALLOWED_MESSAGE =
    'Ce pseudo n’est pas possible. Choisis un surnom rigolo, sans gros mot, sans ton vrai nom ni numéro de téléphone 🙂';
