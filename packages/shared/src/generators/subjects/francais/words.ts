/**
 * Données lexicales vérifiées partagées par ACCORD et GRAM.
 * Genre : m / f. Pluriel donné explicitement (pas de règle devinée).
 */
export type Gender = 'm' | 'f';

export interface Noun {
    s: string;
    g: Gender;
    p: string;
    /** Difficulté du pluriel : 1 régulier (-s), 2 -eau/-eu/-au/-al, 3 -ou/-ail, 4 exceptions. */
    lvl: 1 | 2 | 3 | 4;
    /** Commence par un h aspiré (pas d’élision : le hibou). */
    hAsp?: boolean;
    rule?: string;
}

const n = (s: string, g: Gender, p: string, lvl: Noun['lvl'], rule?: string, hAsp?: boolean): Noun => {
    const x: Noun = { s, g, p, lvl };
    if (rule) x.rule = rule;
    if (hAsp) x.hAsp = true;
    return x;
};

const R_EAU = 'Les noms en -eau, -au et -eu prennent un x au pluriel.';
const R_AL = 'Les noms en -al font leur pluriel en -aux.';
const R_OU = 'Sept noms en -ou prennent un x : bijou, caillou, chou, genou, hibou, joujou, pou.';
const R_OUS = 'Les noms en -ou prennent un s, sauf bijou, caillou, chou, genou, hibou, joujou, pou.';
const R_AIL = 'Quelques noms en -ail font -aux : travail, vitrail, corail, émail, bail…';
const R_AILS = 'La plupart des noms en -ail prennent un s au pluriel.';
const R_ALS = 'Exception : bal, carnaval, chacal, festival, récital et régal prennent un s.';
const R_EUS = 'Exception : pneu, bleu et émeu prennent un s au pluriel.';

export const NOUNS: readonly Noun[] = [
    // Pluriel régulier
    n('chat', 'm', 'chats', 1),
    n('chien', 'm', 'chiens', 1),
    n('livre', 'm', 'livres', 1),
    n('arbre', 'm', 'arbres', 1),
    n('ballon', 'm', 'ballons', 1),
    n('crayon', 'm', 'crayons', 1),
    n('cahier', 'm', 'cahiers', 1),
    n('ami', 'm', 'amis', 1),
    n('vélo', 'm', 'vélos', 1),
    n('garçon', 'm', 'garçons', 1),
    n('avion', 'm', 'avions', 1),
    n('éléphant', 'm', 'éléphants', 1),
    n('sac', 'm', 'sacs', 1),
    n('stylo', 'm', 'stylos', 1),
    n('citron', 'm', 'citrons', 1),
    n('lit', 'm', 'lits', 1),
    n('marché', 'm', 'marchés', 1),
    n('œuf', 'm', 'œufs', 1),
    n('maison', 'f', 'maisons', 1),
    n('fleur', 'f', 'fleurs', 1),
    n('table', 'f', 'tables', 1),
    n('mangue', 'f', 'mangues', 1),
    n('porte', 'f', 'portes', 1),
    n('fille', 'f', 'filles', 1),
    n('poule', 'f', 'poules', 1),
    n('école', 'f', 'écoles', 1),
    n('voiture', 'f', 'voitures', 1),
    n('fenêtre', 'f', 'fenêtres', 1),
    n('chemise', 'f', 'chemises', 1),
    n('robe', 'f', 'robes', 1),
    n('pomme', 'f', 'pommes', 1),
    n('banane', 'f', 'bananes', 1),
    n('orange', 'f', 'oranges', 1),
    n('boîte', 'f', 'boîtes', 1),
    n('étoile', 'f', 'étoiles', 1),
    n('île', 'f', 'îles', 1),
    n('herbe', 'f', 'herbes', 1),
    n('heure', 'f', 'heures', 1),
    n('histoire', 'f', 'histoires', 1),
    n('chaise', 'f', 'chaises', 1),
    n('lune', 'f', 'lunes', 1),
    n('trou', 'm', 'trous', 3, R_OUS),
    n('clou', 'm', 'clous', 3, R_OUS),
    n('cou', 'm', 'cous', 3, R_OUS),
    n('kangourou', 'm', 'kangourous', 3, R_OUS),
    n('bambou', 'm', 'bambous', 3, R_OUS),
    // -eau / -au / -eu
    n('oiseau', 'm', 'oiseaux', 2, R_EAU),
    n('bateau', 'm', 'bateaux', 2, R_EAU),
    n('gâteau', 'm', 'gâteaux', 2, R_EAU),
    n('cadeau', 'm', 'cadeaux', 2, R_EAU),
    n('château', 'm', 'châteaux', 2, R_EAU),
    n('chapeau', 'm', 'chapeaux', 2, R_EAU),
    n('couteau', 'm', 'couteaux', 2, R_EAU),
    n('manteau', 'm', 'manteaux', 2, R_EAU),
    n('tuyau', 'm', 'tuyaux', 2, R_EAU),
    n('noyau', 'm', 'noyaux', 2, R_EAU),
    n('jeu', 'm', 'jeux', 2, R_EAU),
    n('cheveu', 'm', 'cheveux', 2, R_EAU),
    n('feu', 'm', 'feux', 2, R_EAU),
    n('neveu', 'm', 'neveux', 2, R_EAU),
    n('eau', 'f', 'eaux', 2, R_EAU),
    // -al
    n('cheval', 'm', 'chevaux', 2, R_AL),
    n('journal', 'm', 'journaux', 2, R_AL),
    n('animal', 'm', 'animaux', 2, R_AL),
    n('hôpital', 'm', 'hôpitaux', 2, R_AL),
    n('canal', 'm', 'canaux', 2, R_AL),
    n('métal', 'm', 'métaux', 2, R_AL),
    n('signal', 'm', 'signaux', 2, R_AL),
    n('tribunal', 'm', 'tribunaux', 2, R_AL),
    // -ou en x
    n('bijou', 'm', 'bijoux', 3, R_OU),
    n('caillou', 'm', 'cailloux', 3, R_OU),
    n('chou', 'm', 'choux', 3, R_OU),
    n('genou', 'm', 'genoux', 3, R_OU),
    n('hibou', 'm', 'hiboux', 3, R_OU, true),
    n('joujou', 'm', 'joujoux', 3, R_OU),
    n('pou', 'm', 'poux', 3, R_OU),
    // -ail
    n('travail', 'm', 'travaux', 3, R_AIL),
    n('vitrail', 'm', 'vitraux', 3, R_AIL),
    n('corail', 'm', 'coraux', 3, R_AIL),
    n('détail', 'm', 'détails', 3, R_AILS),
    n('éventail', 'm', 'éventails', 3, R_AILS),
    n('portail', 'm', 'portails', 3, R_AILS),
    n('rail', 'm', 'rails', 3, R_AILS),
    n('chandail', 'm', 'chandails', 3, R_AILS),
    // Exceptions
    n('bal', 'm', 'bals', 4, R_ALS),
    n('festival', 'm', 'festivals', 4, R_ALS),
    n('carnaval', 'm', 'carnavals', 4, R_ALS),
    n('chacal', 'm', 'chacals', 4, R_ALS),
    n('récital', 'm', 'récitals', 4, R_ALS),
    n('pneu', 'm', 'pneus', 4, R_EUS),
    n('émeu', 'm', 'émeus', 4, R_EUS),
    n('landau', 'm', 'landaus', 4, 'Exception : landau et sarrau prennent un s au pluriel.'),
    n('œil', 'm', 'yeux', 4, 'Pluriel irrégulier : un œil, des yeux.'),
    n('monsieur', 'm', 'messieurs', 4, 'Pluriel irrégulier : monsieur → messieurs.'),
    n('madame', 'f', 'mesdames', 4, 'Pluriel irrégulier : madame → mesdames.'),
    // h aspiré (pas d’élision)
    n('héros', 'm', 'héros', 4, undefined, true),
    n('haricot', 'm', 'haricots', 1, undefined, true),
    n('hamac', 'm', 'hamacs', 1, undefined, true),
    n('hérisson', 'm', 'hérissons', 1, undefined, true),
    n('hache', 'f', 'haches', 1, undefined, true),
    n('homme', 'm', 'hommes', 1),
    n('hôtel', 'm', 'hôtels', 1),
];

/** Noms invariables au pluriel (s, x, z final). */
export const INVARIABLE_NOUNS: readonly string[] = ['nez', 'prix', 'bras', 'repas', 'tapis', 'pays', 'souris', 'noix', 'croix', 'voix', 'ananas', 'colis', 'bois', 'corps'];

export function nounBySing(s: string): Noun {
    const x = NOUNS.find((k) => k.s === s);
    if (!x) throw new Error(`Nom inconnu : ${s}`);
    return x;
}

export function startsWithVowel(word: string): boolean {
    return /^[aeiouyéèêâîôûœ]/i.test(word);
}

/** Article défini correct : le / la / l’ (h muet élidé, h aspiré non). */
export function definite(noun: Noun): string {
    if (startsWithVowel(noun.s) || (noun.s.startsWith('h') && !noun.hAsp)) return 'l’';
    return noun.g === 'm' ? 'le' : 'la';
}
