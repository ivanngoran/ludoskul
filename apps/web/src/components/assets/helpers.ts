import type { OptionsKind } from '@ludoskul/shared/catalog';

/** Constantes et libellés des illustrations (séparés des composants pour le rechargement à chaud). */
export const STROKE = '#1f2937';
export const PALETTE = ['#fde68a', '#bfdbfe', '#fbcfe8', '#bbf7d0', '#ddd6fe', '#fed7aa', '#a5f3fc', '#fecaca'];

/** Nombre au format français (virgule décimale). */
export function frNumber(n: number): string {
    return String(Math.round(n * 1000) / 1000).replace('.', ',');
}

export const SHAPE_2D_IDS = [
    'cercle',
    'carre',
    'triangle',
    'rectangle',
    'losange',
    'trapeze',
    'parallelogramme',
    'pentagone',
    'hexagone',
    'octogone',
    'ellipse',
    'decagone',
] as const;

/** Doit rester égal à `SHAPE_3D_IDS` de `@ludoskul/shared/generators` (vérifié par test, sans alourdir le bundle). */
export const SHAPE_3D_IDS = ['sphere', 'cube', 'cylindre', 'cone', 'pave', 'pyramide', 'prisme', 'pyramide_tri', 'prisme_hex'] as const;

/** Figures propres à la symétrie (en plus des formes 2D et des lettres majuscules). */
export const SYMMETRY_EXTRA_IDS = ['triangle_isocele', 'triangle_equilateral', 'triangle_quelconque', 'coeur', 'fleche', 'maison', 'croix', 'etoile'] as const;

const SYMMETRY_NAMES: Record<string, string> = {
    cercle: 'un cercle',
    carre: 'un carré',
    triangle: 'un triangle',
    rectangle: 'un rectangle',
    losange: 'un losange',
    trapeze: 'un trapèze',
    parallelogramme: 'un parallélogramme',
    pentagone: 'un pentagone régulier',
    hexagone: 'un hexagone régulier',
    octogone: 'un octogone régulier',
    ellipse: 'une ellipse',
    decagone: 'un décagone régulier',
    triangle_isocele: 'un triangle isocèle',
    triangle_equilateral: 'un triangle équilatéral',
    triangle_quelconque: 'un triangle quelconque',
    coeur: 'un cœur',
    fleche: 'une flèche',
    maison: 'une maison',
    croix: 'une croix',
    etoile: 'une étoile à 5 branches',
};

/** Libellé FR d'une figure de symétrie : la figure est nommée dans l'énoncé, la réponse (nombre d'axes) jamais. */
export function symmetryFigureLabel(figure: string): string {
    if (/^[A-Z0-9]$/.test(figure)) return `Lettre ${figure}`;
    const name = SYMMETRY_NAMES[figure];
    return name ? `Figure : ${name}` : 'Figure à examiner';
}

const SIDES: Record<string, number> = {
    cercle: 0,
    ellipse: 0,
    triangle: 3,
    carre: 4,
    rectangle: 4,
    losange: 4,
    trapeze: 4,
    parallelogramme: 4,
    pentagone: 5,
    hexagone: 6,
    octogone: 8,
    decagone: 10,
};

/** Description accessible d'une forme, sans en donner le nom (la réponse). */
export function shape2dLabel(id: string): string {
    const sides = SIDES[id];
    if (sides === undefined) return 'Forme à reconnaître';
    if (sides === 0) return 'Forme arrondie, sans côté droit';
    return `Forme à ${sides} côtés`;
}

const HOUR_WORDS = ['12', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11'];

function dialPosition(value: number): string {
    // value en « graduations d'heure » (0-12) → « sur le 3 » ou « entre le 3 et le 4 ».
    const v = ((value % 12) + 12) % 12;
    const lo = Math.floor(v + 1e-9);
    if (Math.abs(v - lo) < 1e-6) return `sur le ${HOUR_WORDS[lo % 12]}`;
    return `entre le ${HOUR_WORDS[lo % 12]} et le ${HOUR_WORDS[(lo + 1) % 12]}`;
}

/** Ce que l'on voit sur l'horloge (position des aiguilles), sans donner l'heure. */
export function clockLabel(h: number, m: number): string {
    return `Horloge : la petite aiguille est ${dialPosition((h % 12) + m / 60)}, la grande aiguille est ${dialPosition(m / 5)}`;
}

export function colLetter(i: number): string {
    return String.fromCharCode(65 + (i % 26));
}

export function coinLabel(cents: number): string {
    if (cents < 100) return `${cents} c`;
    // Montant en euros : 2 € / 2,50 € (jamais « 2,5 € »).
    return cents % 100 === 0 ? `${cents / 100} €` : `${(cents / 100).toFixed(2).replace('.', ',')} €`;
}

const NICE = [0.01, 0.02, 0.05, 0.1, 0.2, 0.25, 0.5, 1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000, 10000];

/** Pas de graduation « rond » pour au plus `maxTicks` intervalles. */
export function niceStep(range: number, maxTicks = 10): number {
    for (const s of NICE) if (range / s <= maxTicks) return s;
    return Math.pow(10, Math.ceil(Math.log10(range / maxTicks)));
}

/** Nom accessible d'une proposition : la valeur pour du texte, un numéro pour les formes (ne révèle pas la réponse). */
export function optionAriaLabel(kind: OptionsKind | undefined, value: string, index: number): string {
    if (kind === 'shape2d' || kind === 'shape3d') return `Proposition ${index + 1}`;
    return `Réponse ${value}`;
}
