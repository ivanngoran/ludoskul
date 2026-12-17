/**
 * Géométrie : SHAPE_2D, SHAPE_3D, PROP, SYM, PERIM, AREA (06) et ANGLE, VOL, REP (06b-§C).
 *
 * Identifiants d'illustration utilisés (rendus en SVG par le front) :
 * - `shape2d` (SHAPE_2D_IDS) : cercle, carre, triangle, rectangle, losange, trapeze, parallelogramme, pentagone,
 *   hexagone, octogone, ellipse, decagone.
 * - `shape3d` (SHAPE_3D_IDS) : sphere, cube, cylindre, cone, pave (pavé droit), pyramide (base carrée),
 *   prisme (prisme droit à base triangulaire), pyramide_tri (pyramide à base triangulaire), prisme_hex (prisme hexagonal).
 * - `symmetry.figure` (SYMMETRY_FIGURE_IDS) : les ids 2D ci-dessus, une lettre majuscule (police bâton), et
 *   triangle_isocele, triangle_equilateral, triangle_quelconque, coeur, fleche, maison, croix, etoile (étoile à 5 branches).
 * - `grid` : colonnes 1..cols (1 = A, à gauche), lignes 1..rows (1 = en bas), comme un repère (x ; y).
 * - `cubes` : heights[rangée][colonne] = nombre de cubes empilés.
 */
import type { GeneratedQuestion, QuestionAsset } from '../../types/index.js';
import { generateUnique } from '../common.js';
import type { Rng } from '../rng.js';
import { shuffle } from '../rng.js';
import { choiceQuestion, numericQuestion } from './build.js';
import { choose, colLetter, fmtDeg, NBSP, rint, withUnit } from './format.js';

// ---------------------------------------------------------------------------------------------------------------
// SHAPE_2D
// ---------------------------------------------------------------------------------------------------------------

export const SHAPE_2D_IDS = ['cercle', 'carre', 'triangle', 'rectangle', 'losange', 'trapeze', 'parallelogramme', 'pentagone', 'hexagone', 'octogone', 'ellipse', 'decagone'] as const;
export const SHAPE_3D_IDS = ['sphere', 'cube', 'cylindre', 'cone', 'pave', 'pyramide', 'prisme', 'pyramide_tri', 'prisme_hex'] as const;
export const SYMMETRY_FIGURE_IDS = [...SHAPE_2D_IDS, 'triangle_isocele', 'triangle_equilateral', 'triangle_quelconque', 'coeur', 'fleche', 'maison', 'croix', 'etoile'] as const;

const SHAPE_2D_LABEL: Record<string, string> = {
    cercle: 'le cercle',
    carre: 'le carré',
    triangle: 'le triangle',
    rectangle: 'le rectangle',
    losange: 'le losange',
    trapeze: 'le trapèze',
    parallelogramme: 'le parallélogramme',
    pentagone: 'le pentagone',
    hexagone: 'l’hexagone',
    octogone: 'l’octogone',
    ellipse: 'l’ellipse',
    decagone: 'le décagone',
};
const SHAPE_2D_HINT: Record<string, string> = {
    cercle: 'tout rond, sans coin',
    carre: '4 côtés égaux et 4 angles droits',
    triangle: '3 côtés',
    rectangle: '4 angles droits, côtés opposés égaux',
    losange: '4 côtés égaux, pas forcément d’angle droit',
    trapeze: '4 côtés, dont 2 côtés opposés parallèles',
    parallelogramme: '2 paires de côtés opposés parallèles',
    pentagone: '5 côtés',
    hexagone: '6 côtés',
    octogone: '8 côtés',
    ellipse: 'ronde mais allongée, sans coin',
    decagone: '10 côtés',
};
const CONFUSABLE_2D: Record<string, string[]> = {
    carre: ['losange', 'rectangle'],
    losange: ['carre', 'parallelogramme'],
    rectangle: ['carre', 'parallelogramme'],
    parallelogramme: ['rectangle', 'losange', 'trapeze'],
    trapeze: ['parallelogramme', 'rectangle'],
    cercle: ['ellipse', 'octogone'],
    ellipse: ['cercle'],
    pentagone: ['hexagone'],
    hexagone: ['pentagone', 'octogone'],
    octogone: ['decagone', 'hexagone'],
    decagone: ['octogone'],
    triangle: ['trapeze', 'losange'],
};

/**
 * Familles de figures : un cas particulier appartient aussi à sa famille (un carré est un rectangle, un losange,
 * un parallélogramme et un trapèze ; un cercle est une ellipse particulière). Ces figures ne sont jamais proposées
 * ensemble quand l’une est la cible : la consigne aurait deux bonnes réponses.
 */
const FAMILY_2D: Record<string, string[]> = {
    carre: ['rectangle', 'losange', 'parallelogramme', 'trapeze'],
    rectangle: ['carre', 'parallelogramme', 'trapeze'],
    losange: ['carre', 'parallelogramme', 'trapeze'],
    parallelogramme: ['carre', 'rectangle', 'losange', 'trapeze'],
    trapeze: ['carre', 'rectangle', 'losange', 'parallelogramme'],
    cercle: ['ellipse'],
    ellipse: ['cercle'],
};

const P2 = {
    l1: ['cercle', 'carre'],
    l2: ['cercle', 'carre', 'triangle'],
    l4: ['cercle', 'carre', 'triangle', 'rectangle'],
    l5: ['cercle', 'carre', 'triangle', 'rectangle', 'losange'],
    l7: ['cercle', 'carre', 'triangle', 'rectangle', 'losange', 'trapeze', 'parallelogramme'],
    l9: ['cercle', 'carre', 'triangle', 'rectangle', 'losange', 'trapeze', 'parallelogramme', 'pentagone', 'hexagone'],
    l11: ['cercle', 'carre', 'triangle', 'rectangle', 'losange', 'trapeze', 'parallelogramme', 'pentagone', 'hexagone', 'octogone', 'ellipse'],
    all: [...SHAPE_2D_IDS],
};
const POOLS_2D = [P2.l1, P2.l2, P2.l2, P2.l4, P2.l5, P2.l5, P2.l7, P2.l7, P2.l9, P2.l9, P2.l11, P2.l11, P2.all, P2.all, P2.all];
/** Cibles « nouvelles » mises en avant à chaque niveau (06 : exemples de consigne). */
const FOCUS_2D: string[][] = [[], ['triangle'], [], ['rectangle'], ['losange'], [], ['trapeze', 'parallelogramme'], ['parallelogramme'], ['pentagone', 'hexagone'], ['pentagone', 'hexagone'], ['octogone', 'ellipse'], ['octogone'], ['decagone'], [], ['losange', 'carre']];

const SELECT_VERBS = ['Sélectionne', 'Touche', 'Montre'];
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

function selectShape(
    seed: string,
    index: number,
    rng: Rng,
    pool: string[],
    focus: string[],
    all: readonly string[],
    labels: Record<string, string>,
    confusables: Record<string, string[]>,
    kind: 'shape2d' | 'shape3d',
    hint: (id: string) => string,
    family: Record<string, string[]> = {},
): GeneratedQuestion | null {
    const target = focus.length > 0 && rng() < 0.4 ? choose(rng, focus) : choose(rng, pool);
    const ok = (id: string) => !(family[target] ?? []).includes(id);
    const conf = shuffle(rng, (confusables[target] ?? []).filter((id) => pool.includes(id) && ok(id)));
    const others = shuffle(rng, pool.filter((id) => id !== target && !conf.includes(id) && ok(id)));
    const fallback = shuffle(rng, all.filter((id) => !pool.includes(id) && ok(id)));
    // Petit pool (L1 : 2 formes) : la consigne varie pour garder 3 questions distinctes.
    const verb = pool.length < 3 ? choose(rng, SELECT_VERBS) : SELECT_VERBS[0];
    return choiceQuestion(seed, index, rng, {
        prompt: `${verb} ${labels[target]}`,
        answer: target,
        distractors: [...conf.slice(0, 2), ...others, ...fallback],
        optionsKind: kind,
        explanation: `${cap(labels[target] as string)} : ${hint(target)}`,
        allowLeak: true,
    });
}

export function generateShape2d(level: number, seed: string): GeneratedQuestion[] {
    const pool = POOLS_2D[level - 1] as string[];
    const focus = FOCUS_2D[level - 1] as string[];
    return generateUnique(seed, (rng, index) =>
        selectShape(seed, index, rng, pool, focus, SHAPE_2D_IDS, SHAPE_2D_LABEL, CONFUSABLE_2D, 'shape2d', (id) => SHAPE_2D_HINT[id] as string, FAMILY_2D),
    );
}

// ---------------------------------------------------------------------------------------------------------------
// SHAPE_3D
// ---------------------------------------------------------------------------------------------------------------

const SHAPE_3D_LABEL: Record<string, string> = {
    sphere: 'la sphère',
    cube: 'le cube',
    cylindre: 'le cylindre',
    cone: 'le cône',
    pave: 'le pavé droit',
    pyramide: 'la pyramide',
    prisme: 'le prisme',
    pyramide_tri: 'la pyramide à base triangulaire',
    prisme_hex: 'le prisme hexagonal',
};
/** À partir de L11, deux pyramides et deux prismes : on précise la base. */
const SHAPE_3D_LABEL_FULL: Record<string, string> = { ...SHAPE_3D_LABEL, pyramide: 'la pyramide à base carrée', prisme: 'le prisme triangulaire' };
const SHAPE_3D_HINT: Record<string, string> = {
    sphere: 'une boule, toute ronde',
    cube: '6 faces carrées toutes pareilles',
    cylindre: '2 disques et une face courbe, comme une boîte de conserve',
    cone: 'un disque et une pointe, comme un cornet',
    pave: '6 faces rectangulaires, comme une boîte à chaussures',
    pyramide: 'une base carrée et 4 faces triangulaires',
    prisme: '2 triangles et 3 rectangles',
    pyramide_tri: 'une base triangulaire et 3 faces triangulaires',
    prisme_hex: '2 hexagones et 6 rectangles',
};
const CONFUSABLE_3D: Record<string, string[]> = {
    cube: ['pave'],
    pave: ['cube', 'prisme'],
    cylindre: ['prisme_hex', 'prisme', 'cone'],
    cone: ['pyramide', 'cylindre'],
    pyramide: ['cone', 'pyramide_tri'],
    pyramide_tri: ['pyramide', 'prisme'],
    prisme: ['pave', 'pyramide_tri', 'cylindre'],
    prisme_hex: ['cylindre', 'prisme'],
    sphere: ['cylindre', 'cone'],
};
const P3 = {
    l1: ['sphere', 'cube'],
    l2: ['sphere', 'cube', 'cylindre'],
    l4: ['sphere', 'cube', 'cylindre', 'cone'],
    l5: ['sphere', 'cube', 'cylindre', 'cone', 'pave'],
    l7: ['sphere', 'cube', 'cylindre', 'cone', 'pave', 'pyramide'],
    l9: ['sphere', 'cube', 'cylindre', 'cone', 'pave', 'pyramide', 'prisme'],
    all: [...SHAPE_3D_IDS],
};
const POOLS_3D = [P3.l1, P3.l2, P3.l2, P3.l4, P3.l5, P3.l5, P3.l7, P3.l7, P3.l9, P3.l9, P3.all, P3.all, P3.all, P3.all, P3.all];
const FOCUS_3D: string[][] = [[], ['cylindre'], [], ['cone'], ['pave'], [], ['pyramide'], [], ['prisme'], [], ['pyramide_tri', 'prisme_hex'], ['pyramide_tri', 'prisme_hex'], ['cylindre', 'prisme_hex', 'cone', 'pyramide'], ['cube', 'pave'], ['cone', 'pyramide', 'cylindre', 'prisme']];

/**
 * Familles de solides (même principe que FAMILY_2D) : un cube est un pavé droit. Avant L11, « le prisme » et
 * « la pyramide » sans précision désignent toute la famille (un pavé est aussi un prisme).
 */
const FAMILY_3D_FULL: Record<string, string[]> = { cube: ['pave'], pave: ['cube'] };
const FAMILY_3D_SHORT: Record<string, string[]> = {
    cube: ['pave', 'prisme', 'prisme_hex'],
    pave: ['cube', 'prisme', 'prisme_hex'],
    prisme: ['cube', 'pave', 'prisme_hex'],
    prisme_hex: ['cube', 'pave', 'prisme'],
    pyramide: ['pyramide_tri'],
    pyramide_tri: ['pyramide'],
};

export function generateShape3d(level: number, seed: string): GeneratedQuestion[] {
    const pool = POOLS_3D[level - 1] as string[];
    const focus = FOCUS_3D[level - 1] as string[];
    const labels = level >= 11 ? SHAPE_3D_LABEL_FULL : SHAPE_3D_LABEL;
    const family = level >= 11 ? FAMILY_3D_FULL : FAMILY_3D_SHORT;
    return generateUnique(seed, (rng, index) =>
        selectShape(seed, index, rng, pool, focus, SHAPE_3D_IDS, labels, CONFUSABLE_3D, 'shape3d', (id) => SHAPE_3D_HINT[id] as string, family),
    );
}

// ---------------------------------------------------------------------------------------------------------------
// PROP — côtés, sommets, faces, arêtes, angles droits, côtés parallèles
// ---------------------------------------------------------------------------------------------------------------

type Prop = 'cotes' | 'sommets' | 'angles' | 'paralleles' | 'faces' | 'planes' | 'aretes';
const PROP_LABEL: Record<Prop, [string, string, boolean]> = {
    // [pluriel, singulier, féminin]
    cotes: ['côtés', 'côté', false],
    sommets: ['sommets', 'sommet', false],
    angles: ['angles droits', 'angle droit', false],
    paralleles: ['paires de côtés parallèles', 'paire de côtés parallèles', true],
    faces: ['faces', 'face', true],
    // Solides à surface courbe : on ne compte que les faces planes (une surface courbe n’est pas une face).
    planes: ['faces planes', 'face plane', true],
    aretes: ['arêtes', 'arête', true],
};

interface Solid {
    name: string;
    art: string;
    asset: QuestionAsset | null;
    props: Partial<Record<Prop, number>>;
    note?: Partial<Record<Prop, string>>;
}

const s2 = (id: string): QuestionAsset => ({ type: 'shape2d', id });
const s3 = (id: string): QuestionAsset => ({ type: 'shape3d', id });

const PROP_SHAPES: Record<string, Solid> = {
    carre: { name: 'Carré', art: 'Le carré', asset: s2('carre'), props: { cotes: 4, sommets: 4, angles: 4, paralleles: 2 } },
    rectangle: { name: 'Rectangle', art: 'Le rectangle', asset: s2('rectangle'), props: { cotes: 4, sommets: 4, angles: 4, paralleles: 2 } },
    triangle: { name: 'Triangle', art: 'Le triangle', asset: s2('triangle'), props: { cotes: 3, sommets: 3 } },
    triangle_rect: { name: 'Triangle rectangle', art: 'Le triangle rectangle', asset: null, props: { cotes: 3, sommets: 3, angles: 1 } },
    cercle: { name: 'Cercle', art: 'Le cercle', asset: s2('cercle'), props: { cotes: 0, sommets: 0 }, note: { cotes: 'c’est une ligne courbe' } },
    losange: { name: 'Losange', art: 'Le losange', asset: s2('losange'), props: { cotes: 4, sommets: 4, paralleles: 2 } },
    parallelogramme: { name: 'Parallélogramme', art: 'Le parallélogramme', asset: s2('parallelogramme'), props: { cotes: 4, sommets: 4, angles: 0, paralleles: 2 } },
    trapeze: { name: 'Trapèze', art: 'Le trapèze', asset: s2('trapeze'), props: { cotes: 4, sommets: 4, paralleles: 1 } },
    pentagone: { name: 'Pentagone', art: 'Le pentagone', asset: s2('pentagone'), props: { cotes: 5, sommets: 5 } },
    hexagone: { name: 'Hexagone', art: 'L’hexagone', asset: s2('hexagone'), props: { cotes: 6, sommets: 6 } },
    octogone: { name: 'Octogone', art: 'L’octogone', asset: s2('octogone'), props: { cotes: 8, sommets: 8 } },
    decagone: { name: 'Décagone', art: 'Le décagone', asset: s2('decagone'), props: { cotes: 10, sommets: 10 } },
    cube: { name: 'Cube', art: 'Le cube', asset: s3('cube'), props: { faces: 6, sommets: 8, aretes: 12 } },
    pave: { name: 'Pavé droit', art: 'Le pavé droit', asset: s3('pave'), props: { faces: 6, sommets: 8, aretes: 12 } },
    pyramide: { name: 'Pyramide à base carrée', art: 'La pyramide à base carrée', asset: s3('pyramide'), props: { faces: 5, sommets: 5, aretes: 8 } },
    cylindre: { name: 'Cylindre', art: 'Le cylindre', asset: s3('cylindre'), props: { planes: 2, sommets: 0 }, note: { planes: 'ses 2 disques, le reste est une surface courbe' } },
    cone: { name: 'Cône', art: 'Le cône', asset: s3('cone'), props: { planes: 1, sommets: 1 }, note: { planes: 'son disque, le reste est une surface courbe', sommets: 'sa pointe' } },
    sphere: { name: 'Sphère', art: 'La sphère', asset: s3('sphere'), props: { planes: 0, sommets: 0 }, note: { planes: 'elle n’a qu’une surface courbe' } },
    prisme: { name: 'Prisme triangulaire', art: 'Le prisme triangulaire', asset: s3('prisme'), props: { faces: 5, sommets: 6, aretes: 9 } },
};

function pairs(ids: string[], props: Prop[]): Array<[string, Prop]> {
    const out: Array<[string, Prop]> = [];
    for (const id of ids) for (const p of props) if ((PROP_SHAPES[id] as Solid).props[p] !== undefined) out.push([id, p]);
    return out;
}

const ALL_PROP_PAIRS = pairs(Object.keys(PROP_SHAPES), ['cotes', 'sommets', 'angles', 'paralleles', 'faces', 'planes', 'aretes']);
const PROP_POOLS: Array<Array<[string, Prop]>> = [
    pairs(['carre', 'triangle', 'rectangle'], ['cotes']),
    pairs(['carre', 'triangle', 'cercle', 'rectangle'], ['cotes']),
    pairs(['carre', 'triangle', 'rectangle'], ['cotes', 'sommets']),
    pairs(['carre', 'triangle', 'rectangle', 'losange'], ['cotes', 'sommets']),
    [...pairs(['carre', 'rectangle', 'triangle_rect'], ['angles']), ...pairs(['losange', 'triangle'], ['cotes', 'sommets'])],
    pairs(['parallelogramme', 'trapeze', 'carre', 'rectangle'], ['angles', 'paralleles']),
    pairs(['cube'], ['faces', 'sommets', 'aretes']),
    pairs(['cube', 'pave'], ['faces', 'sommets', 'aretes']),
    pairs(['pentagone', 'hexagone'], ['cotes', 'sommets']),
    [...pairs(['pyramide'], ['faces', 'sommets', 'aretes']), ...pairs(['hexagone', 'cube'], ['sommets'])],
    pairs(['octogone', 'cylindre'], ['cotes', 'sommets', 'planes']),
    pairs(['cone', 'sphere'], ['planes', 'sommets']),
    [...pairs(['prisme'], ['faces', 'sommets', 'aretes']), ...pairs(['pyramide'], ['aretes'])],
    ALL_PROP_PAIRS,
    ALL_PROP_PAIRS,
];
const PROP_TRAPS: Array<[string, Prop]> = [
    ['cercle', 'cotes'],
    ['pave', 'aretes'],
    ['sphere', 'sommets'],
    ['cylindre', 'planes'],
    ['parallelogramme', 'angles'],
    ['cone', 'sommets'],
    ['prisme', 'aretes'],
];

export function generateProp(level: number, seed: string): GeneratedQuestion[] {
    const pool = level === 15 ? [...ALL_PROP_PAIRS, ...PROP_TRAPS, ...PROP_TRAPS] : (PROP_POOLS[level - 1] as Array<[string, Prop]>);
    return generateUnique(seed, (rng, index) => {
        const [id, prop] = choose(rng, pool);
        const sh = PROP_SHAPES[id] as Solid;
        const n = sh.props[prop] as number;
        const [plural, singular, fem] = PROP_LABEL[prop];
        const others = Object.values(sh.props).filter((v) => v !== n);
        const note = sh.note?.[prop];
        const stated = n === 0 ? `${sh.art} n’a aucun${fem ? 'e' : ''} ${singular}` : `${sh.art} a ${n} ${n > 1 ? plural : singular}`;
        // Figure dessinée dont la propriété dépend du dessin (angles droits d’un parallélogramme) : « Ce … ».
        const subject = id === 'parallelogramme' && prop === 'angles' ? 'Ce parallélogramme' : sh.name;
        return numericQuestion(seed, index, rng, {
            prompt: `${subject} : combien ${/^[aeiouéèêh]/i.test(plural) ? 'd’' : 'de '}${plural} ?`,
            answer: n,
            min: 0,
            extra: others,
            offsets: [1, -1, 2, -2, 4, -4],
            asset: sh.asset,
            explanation: note ? `${stated} : ${note}` : stated,
        });
    });
}

// ---------------------------------------------------------------------------------------------------------------
// SYM — axes de symétrie
// ---------------------------------------------------------------------------------------------------------------

/** Nombre d'axes ; Infinity = « beaucoup » (niveaux 1-9) ou « une infinité » (niveaux 10-15). */
const SYM_AXES: Record<string, number> = {
    cercle: Infinity,
    carre: 4,
    rectangle: 2,
    losange: 2,
    parallelogramme: 0,
    ellipse: 2,
    triangle_isocele: 1,
    triangle_equilateral: 3,
    triangle_quelconque: 0,
    coeur: 1,
    fleche: 1,
    maison: 1,
    croix: 4,
    etoile: 5,
    pentagone: 5,
    hexagone: 6,
    octogone: 8,
    decagone: 10,
};
const SYM_NAME: Record<string, string> = {
    cercle: 'ce cercle',
    carre: 'ce carré',
    rectangle: 'ce rectangle',
    losange: 'ce losange',
    parallelogramme: 'ce parallélogramme',
    ellipse: 'cette ellipse',
    triangle_isocele: 'ce triangle isocèle',
    triangle_equilateral: 'ce triangle équilatéral',
    triangle_quelconque: 'ce triangle quelconque',
    coeur: 'ce cœur',
    fleche: 'cette flèche',
    maison: 'cette maison',
    croix: 'cette croix',
    etoile: 'cette étoile',
    pentagone: 'ce pentagone régulier',
    hexagone: 'cet hexagone régulier',
    octogone: 'cet octogone régulier',
    decagone: 'ce décagone régulier',
};
/**
 * Lettres en police bâton : nombre d'axes sans ambiguïté. Pas de X : dans une police grasse, il est presque aussi
 * large que haut et pourrait sembler avoir aussi des axes en diagonale.
 */
const SYM_LETTERS: Record<string, number> = { A: 1, C: 1, D: 1, E: 1, H: 2, I: 2, M: 1, T: 1, U: 1, V: 1, W: 1, Y: 1, N: 0, S: 0, Z: 0, F: 0, G: 0, J: 0, L: 0, P: 0, R: 0 };

const SYM_POOLS: string[][] = [
    ['cercle', 'carre', 'coeur'],
    ['triangle_isocele', 'coeur', 'fleche', 'maison'],
    ['triangle_quelconque', 'triangle_isocele', 'coeur', 'fleche', 'parallelogramme'],
    ['rectangle', 'carre', 'triangle_isocele', 'triangle_quelconque', 'maison'],
    ['cercle', 'ellipse', 'rectangle', 'carre', 'fleche'],
    ['losange', 'parallelogramme', 'rectangle', 'ellipse', 'carre'],
    ['triangle_equilateral', 'triangle_isocele', 'triangle_quelconque', 'losange', 'carre'],
    ['pentagone', 'triangle_equilateral', 'rectangle', 'parallelogramme', 'cercle'],
    ['hexagone', 'pentagone', 'triangle_equilateral', 'carre', 'losange'],
    [],
    ['croix', 'etoile', 'maison', 'fleche', 'coeur'],
    ['croix', 'etoile', 'maison', 'hexagone', 'parallelogramme'],
    ['octogone', 'decagone', 'hexagone', 'pentagone', 'croix'],
    ['octogone', 'decagone', 'etoile', 'triangle_equilateral', 'ellipse', 'parallelogramme'],
    Object.keys(SYM_AXES),
];
const SYM_VALUES = [0, 1, 2, 3, 4, 5, 6, 8, 10, Infinity];
const symLabel = (v: number, level: number) => (v === Infinity ? (level >= 10 ? 'une infinité' : 'beaucoup') : String(v));

export function generateSym(level: number, seed: string): GeneratedQuestion[] {
    const letters = level === 10 || level === 11 || level === 12 || level === 15;
    return generateUnique(seed, (rng, index) => {
        const useLetter = letters && (level === 10 || rng() < 0.4);
        const fig = useLetter ? choose(rng, Object.keys(SYM_LETTERS)) : choose(rng, SYM_POOLS[level - 1] as string[]);
        const axes = useLetter ? (SYM_LETTERS[fig] as number) : (SYM_AXES[fig] as number);
        const name = useLetter ? `la lettre ${fig}` : (SYM_NAME[fig] as string);
        const young = level <= 3;
        const near = shuffle(rng, SYM_VALUES.filter((v) => v !== axes))
            .sort((a, b) => Math.abs(Math.min(a, 12) - Math.min(axes, 12)) - Math.abs(Math.min(b, 12) - Math.min(axes, 12)))
            .slice(0, 5);
        const distractors = shuffle(rng, near).map((v) => symLabel(v, level));
        const ans = symLabel(axes, level);
        const expl =
            axes === Infinity
                ? `Le cercle se plie en 2 parties pareilles par n’importe quel diamètre : il y en a ${level >= 10 ? 'une infinité' : 'beaucoup'}`
                : axes === 0
                  ? `Aucun pli ne coupe ${name} en 2 parties qui se superposent`
                  : `${name.charAt(0).toUpperCase()}${name.slice(1)} a ${axes} axe${axes > 1 ? 's' : ''} de symétrie`;
        return choiceQuestion(seed, index, rng, {
            prompt: young
                ? `De combien de façons peut-on plier ${name} en 2 parties pareilles ?`
                : `Combien d’axes de symétrie a ${name} ?`,
            answer: ans,
            distractors,
            asset: { type: 'symmetry', figure: fig, showAxis: null },
            explanation: young && axes !== Infinity ? expl.replace(/axes? de symétrie/, axes > 1 ? 'plis possibles' : 'pli possible') : expl,
        });
    });
}

// ---------------------------------------------------------------------------------------------------------------
// PERIM — périmètres (cm, entiers)
// ---------------------------------------------------------------------------------------------------------------

const cm = (n: number) => withUnit(n, 'cm');
const cm2 = (n: number) => withUnit(n, 'cm²');
const cm3 = (n: number) => withUnit(n, 'cm³');

function triangleSides(rng: Rng, min: number, max: number): [number, number, number] {
    for (;;) {
        const a = rint(rng, min, max);
        const b = rint(rng, min, max);
        const c = rint(rng, min, max);
        if (a + b > c && a + c > b && b + c > a) return [a, b, c];
    }
}

interface PerimSpec {
    prompt: string;
    answer: number;
    extra: number[];
    asset: QuestionAsset | null;
    explanation: string;
    unit?: string;
}

function perimSquare(c: number): PerimSpec {
    return { prompt: 'Quel est le périmètre de ce carré ?', answer: 4 * c, extra: [c * c, 2 * c, 3 * c, 4 * c + 4], asset: { type: 'rect', w: c, h: c, unit: 'cm' }, explanation: `P = 4 × ${c} = ${4 * c} cm` };
}
function perimRect(L: number, l: number): PerimSpec {
    return {
        prompt: 'Quel est le périmètre de ce rectangle ?',
        answer: 2 * (L + l),
        extra: [L * l, L + l, 2 * L + l, L + 2 * l],
        asset: { type: 'rect', w: L, h: l, unit: 'cm' },
        explanation: `P = 2 × (${L} + ${l}) = ${2 * (L + l)} cm`,
    };
}
function perimTriangle([a, b, c]: [number, number, number]): PerimSpec {
    return {
        prompt: 'Quel est le périmètre de ce triangle ?',
        answer: a + b + c,
        extra: [a + b, a * b, a + b + c + 1, 3 * Math.max(a, b, c)],
        asset: { type: 'triangle', a, b, c, unit: 'cm' },
        explanation: `P = ${a} + ${b} + ${c} = ${a + b + c} cm`,
    };
}
function perimPolygon(id: 'pentagone' | 'hexagone' | 'octogone', c: number): PerimSpec {
    const n = id === 'pentagone' ? 5 : id === 'hexagone' ? 6 : 8;
    const name = id === 'hexagone' ? 'Hexagone' : id === 'octogone' ? 'Octogone' : 'Pentagone';
    return {
        prompt: `${name} régulier de côté ${c}${NBSP}cm : quel est son périmètre ?`,
        answer: n * c,
        extra: [(n - 1) * c, (n + 1) * c, 4 * c, n + c],
        asset: { type: 'shape2d', id },
        explanation: `${n} côtés de ${c} cm : P = ${n} × ${c} = ${n * c} cm`,
    };
}

function perimLevel(rng: Rng, level: number): PerimSpec {
    switch (level) {
        case 1:
            return perimSquare(rint(rng, 2, 5));
        case 2:
            return perimSquare(rint(rng, 4, 8));
        case 3: {
            const L = rint(rng, 4, 8);
            return perimRect(L, rint(rng, 2, Math.min(5, L - 1)));
        }
        case 4: {
            const L = rint(rng, 5, 10);
            return perimRect(L, rint(rng, 3, Math.min(7, L - 1)));
        }
        case 5:
            return perimTriangle(triangleSides(rng, 3, 8));
        case 6:
            return perimTriangle(triangleSides(rng, 5, 12));
        case 7:
            return perimPolygon(choose(rng, ['pentagone', 'hexagone'] as const), rint(rng, 3, 6));
        case 8:
            return perimLevel(rng, choose(rng, [2, 4, 6]));
        case 9:
            return perimSquare(rint(rng, 10, 20));
        case 10: {
            const L = rint(rng, 10, 20);
            return perimRect(L, rint(rng, 5, Math.min(12, L - 1)));
        }
        case 11:
            return perimTriangle(triangleSides(rng, 10, 20));
        case 12:
            return perimPolygon(choose(rng, ['hexagone', 'octogone'] as const), rint(rng, 5, 10));
        case 13: {
            const c = rint(rng, 2, 9);
            const k = choose(rng, [2, 3]);
            const P = 2 * (k * c + c);
            return {
                prompt: `${k} carrés de côté ${c}${NBSP}cm sont collés en ligne. Quel est le périmètre de la figure ?`,
                answer: P,
                extra: [4 * c * k, P + 2 * c, k * c * c, P - 2 * c],
                asset: { type: 'rect', w: k * c, h: c, unit: 'cm' },
                explanation: `Le contour fait ${2 * k + 2} côtés de ${c} cm : ${2 * k + 2} × ${c} = ${P} cm`,
            };
        }
        case 14: {
            if (rng() < 0.5) {
                const c = rint(rng, 2, 9);
                return {
                    prompt: `Un carré a des côtés de ${c * 10}${NBSP}mm. Quel est son périmètre en cm ?`,
                    answer: 4 * c,
                    extra: [40 * c, 4 * c * 100, c * 10, 4 * c + 10],
                    asset: null,
                    explanation: `${c * 10} mm = ${c} cm, donc P = 4 × ${c} = ${4 * c} cm`,
                };
            }
            const L = rint(rng, 3, 9);
            const l = rint(rng, 1, L - 1);
            return {
                prompt: `Un rectangle mesure ${L * 10}${NBSP}mm sur ${l * 10}${NBSP}mm. Quel est son périmètre en cm ?`,
                answer: 2 * (L + l),
                extra: [20 * (L + l), L + l, L * l, 2 * (L + l) + 10],
                asset: null,
                explanation: `${L * 10} mm = ${L} cm et ${l * 10} mm = ${l} cm : P = 2 × (${L} + ${l}) = ${2 * (L + l)} cm`,
            };
        }
        default: {
            const r = rint(rng, 0, 2);
            if (r === 0) {
                const c = rint(rng, 3, 15);
                return { prompt: `Un carré a un périmètre de ${4 * c}${NBSP}cm. Combien mesure son côté ?`, answer: c, extra: [2 * c, 4 * c - 4, c * 4 / 2 + 1], asset: null, explanation: `Côté = ${4 * c} ÷ 4 = ${c} cm` };
            }
            if (r === 1) {
                const c = rint(rng, 3, 15);
                return {
                    prompt: `Un triangle équilatéral a un périmètre de ${3 * c}${NBSP}cm. Combien mesure un côté ?`,
                    answer: c,
                    extra: [3 * c - 3, c + 3, Math.round((3 * c) / 4)],
                    asset: null,
                    explanation: `3 côtés égaux : ${3 * c} ÷ 3 = ${c} cm`,
                };
            }
            const L = rint(rng, 6, 15);
            const l = rint(rng, 2, L - 1);
            const P = 2 * (L + l);
            return {
                prompt: `Un rectangle a un périmètre de ${P}${NBSP}cm et une longueur de ${L}${NBSP}cm. Quelle est sa largeur ?`,
                answer: l,
                extra: [P - L, P / 2, P - 2 * L, l + 2],
                asset: null,
                explanation: `${P} ÷ 2 = ${P / 2} = longueur + largeur, donc largeur = ${P / 2} − ${L} = ${l} cm`,
            };
        }
    }
}

export function generatePerim(level: number, seed: string): GeneratedQuestion[] {
    return generateUnique(seed, (rng, index) => {
        const p = perimLevel(rng, level);
        return numericQuestion(seed, index, rng, { prompt: p.prompt, answer: p.answer, fmt: cm, min: 1, extra: p.extra, asset: p.asset, explanation: p.explanation });
    });
}

// ---------------------------------------------------------------------------------------------------------------
// AREA — aires (cm², entiers)
// ---------------------------------------------------------------------------------------------------------------

function fullGrid(cols: number, rows: number): QuestionAsset {
    const filled: Array<{ col: number; row: number }> = [];
    for (let r = 1; r <= rows; r++) for (let c = 1; c <= cols; c++) filled.push({ col: c, row: r });
    return { type: 'grid', cols, rows, marks: [], filled };
}

interface AreaSpec {
    prompt: string;
    answer: number;
    extra: number[];
    asset: QuestionAsset | null;
    explanation: string;
    fmt?: (n: number) => string;
}

function areaRect(L: number, l: number, grid: boolean): AreaSpec {
    const sq = L === l;
    return {
        prompt: grid ? `Chaque carreau mesure 1${NBSP}cm². Quelle est l’aire du ${sq ? 'carré' : 'rectangle'} ?` : `Quelle est l’aire de ce ${sq ? 'carré' : 'rectangle'} ?`,
        answer: L * l,
        extra: [2 * (L + l), L + l, L * (l + 1), sq ? 4 * L : 2 * L * l],
        asset: grid ? fullGrid(L, l) : { type: 'rect', w: L, h: l, unit: 'cm' },
        explanation: grid ? `${l} rangées de ${L} carreaux : ${L} × ${l} = ${L * l} cm²` : `A = ${L} × ${l} = ${L * l} cm²`,
    };
}

function rightTriangle(rng: Rng, min: number, max: number): AreaSpec {
    for (;;) {
        const a = rint(rng, min, max);
        const b = rint(rng, min, max);
        if ((a * b) % 2 !== 0) continue;
        return {
            prompt: `Triangle rectangle : les côtés de l’angle droit mesurent ${a}${NBSP}cm et ${b}${NBSP}cm. Quelle est son aire ?`,
            answer: (a * b) / 2,
            extra: [a * b, a + b, (a * b) / 2 + a],
            asset: null,
            explanation: `C’est la moitié d’un rectangle ${a} × ${b} : ${a * b} ÷ 2 = ${(a * b) / 2} cm²`,
        };
    }
}

function areaLevel(rng: Rng, level: number): AreaSpec {
    switch (level) {
        case 1: {
            const c = rint(rng, 2, 4);
            return areaRect(c, c, true);
        }
        case 2: {
            const c = rint(rng, 3, 6);
            return areaRect(c, c, false);
        }
        case 3: {
            const L = rint(rng, 2, 5);
            const l = rint(rng, 2, 4);
            return areaRect(Math.max(L, l), Math.min(L, l), true);
        }
        case 4:
            return areaRect(rint(rng, 4, 8), rint(rng, 3, 6), false);
        case 5: {
            const c = rint(rng, 5, 10);
            return areaRect(c, c, false);
        }
        case 6:
            return areaRect(rint(rng, 5, 10), rint(rng, 4, 8), false);
        case 7:
            return rightTriangle(rng, 3, 6);
        case 8:
            return rightTriangle(rng, 4, 10);
        case 9:
            return rng() < 0.5 ? areaLevel(rng, 5) : areaLevel(rng, 6);
        case 10: {
            const c = rint(rng, 10, 15);
            return areaRect(c, c, false);
        }
        case 11:
            return areaRect(rint(rng, 10, 15), rint(rng, 5, 10), false);
        case 12:
            return rightTriangle(rng, 6, 12);
        case 13: {
            // Figure en L : rectangle 1 (w1×h1) en bas à gauche + rectangle 2 (w2×h2) collé à droite, sur la ligne du bas.
            const w1 = rint(rng, 2, 4);
            const h1 = rint(rng, 3, 5);
            const w2 = rint(rng, 2, 4);
            const h2 = rint(rng, 1, h1 - 1);
            const filled: Array<{ col: number; row: number }> = [];
            for (let r = 1; r <= h1; r++) for (let c = 1; c <= w1; c++) filled.push({ col: c, row: r });
            for (let r = 1; r <= h2; r++) for (let c = w1 + 1; c <= w1 + w2; c++) filled.push({ col: c, row: r });
            const A = w1 * h1 + w2 * h2;
            return {
                prompt: `Chaque carreau mesure 1${NBSP}cm². Quelle est l’aire de la figure ?`,
                answer: A,
                extra: [(w1 + w2) * h1, A + h2, 2 * (w1 + w2 + h1), A - 1],
                asset: { type: 'grid', cols: w1 + w2, rows: h1, marks: [], filled },
                explanation: `${w1} × ${h1} = ${w1 * h1} et ${w2} × ${h2} = ${w2 * h2}, total ${A} cm²`,
            };
        }
        case 14: {
            const c = rint(rng, 3, 12);
            return {
                prompt: `Un carré a une aire de ${c * c}${NBSP}cm². Combien mesure son côté ?`,
                answer: c,
                extra: [Math.round((c * c) / 2), Math.round((c * c) / 4), 2 * c],
                asset: null,
                explanation: `${c} × ${c} = ${c * c}, donc le côté mesure ${c} cm`,
                fmt: cm,
            };
        }
        default:
            return areaLevel(rng, choose(rng, [9, 11, 12, 13, 14]));
    }
}

/** L15 : aire ou périmètre ? Les 4 propositions croisent les deux nombres et les deux unités (cm / cm²). */
function areaOrPerimeter(seed: string, index: number, rng: Rng): GeneratedQuestion | null {
    const L = rint(rng, 3, 12);
    const l = rint(rng, 2, L);
    const A = L * l;
    const P = 2 * (L + l);
    if (A === P) return null;
    const askArea = rng() < 0.5;
    const ans = askArea ? cm2(A) : cm(P);
    const figure = L === l ? `Carré de ${L}${NBSP}cm de côté` : `Rectangle de ${L}${NBSP}cm sur ${l}${NBSP}cm`;
    return choiceQuestion(seed, index, rng, {
        prompt: `${figure} : quel${askArea ? 'le' : ''} est son ${askArea ? 'aire' : 'périmètre'} ?`,
        answer: ans,
        distractors: shuffle(rng, [cm2(A), cm(P), cm(A), cm2(P), cm2(L + l)].filter((x) => x !== ans)),
        asset: { type: 'rect', w: L, h: l, unit: 'cm' },
        explanation: askArea ? `Aire = ${L} × ${l} = ${A} cm² (le périmètre ${P} cm est le tour)` : `Périmètre = 2 × (${L} + ${l}) = ${P} cm (l’aire ${A} cm² est la surface)`,
    });
}

export function generateArea(level: number, seed: string): GeneratedQuestion[] {
    return generateUnique(seed, (rng, index) => {
        if (level === 15 && rng() < 0.7) return areaOrPerimeter(seed, index, rng);
        const a = areaLevel(rng, level);
        return numericQuestion(seed, index, rng, { prompt: a.prompt, answer: a.answer, fmt: a.fmt ?? cm2, min: 1, extra: a.extra, asset: a.asset, explanation: a.explanation });
    });
}

// ---------------------------------------------------------------------------------------------------------------
// ANGLE — droit, aigu, obtus ; mesures en degrés
// ---------------------------------------------------------------------------------------------------------------

type AngleKind = 'droit' | 'aigu' | 'obtus' | 'plat';
const KIND_YOUNG: Record<AngleKind, string> = {
    droit: 'droit (coin carré)',
    aigu: 'plus petit qu’un angle droit',
    obtus: 'plus grand qu’un angle droit',
    plat: 'plat (une ligne droite)',
};
const KIND_EXPL: Record<AngleKind, string> = {
    droit: 'Un angle droit mesure 90°, comme le coin d’une feuille',
    aigu: 'Un angle aigu est plus petit qu’un angle droit (moins de 90°)',
    obtus: 'Un angle obtus est plus grand qu’un angle droit (entre 90° et 180°)',
    plat: 'Un angle plat mesure 180°',
};

function angleOfKind(rng: Rng, kind: AngleKind, near = false): number {
    if (kind === 'droit') return 90;
    if (kind === 'aigu') return near ? rint(rng, 80, 87) : 5 * rint(rng, 4, 14);
    return near ? rint(rng, 93, 100) : 5 * rint(rng, 22, 32);
}

function classifyAngle(seed: string, index: number, rng: Rng, level: number, near = false) {
    const kind: AngleKind = level <= 2 ? (rng() < 0.5 ? 'droit' : choose(rng, ['aigu', 'obtus'] as const)) : choose(rng, ['droit', 'aigu', 'obtus'] as const);
    const kinds: AngleKind[] = ['droit', 'aigu', 'obtus', 'plat'];
    const label = (k: AngleKind) => (level <= 2 ? KIND_YOUNG[k] : k);
    const deg = angleOfKind(rng, kind, near);
    return choiceQuestion(seed, index, rng, {
        prompt: level <= 2 ? 'Comment est cet angle ?' : 'Cet angle est-il droit, aigu ou obtus ?',
        answer: label(kind),
        distractors: kinds.filter((k) => k !== kind).map(label),
        asset: { type: 'angle', degrees: deg },
        explanation: `${KIND_EXPL[kind]}${near ? ` : ici ${deg}°` : ''}`,
        allowLeak: true,
    });
}

const DEG_FACTS: Array<[string, number]> = [
    ['Combien mesure un angle droit ?', 90],
    ['Combien mesure un angle plat ?', 180],
    ['Un quart de tour, c’est un angle de combien ?', 90],
    ['Un demi-tour, c’est un angle de combien ?', 180],
    ['Un tour complet, c’est un angle de combien ?', 360],
];
const POLY_FACTS: Array<[string, number, string | null]> = [
    ['Combien mesure chaque angle d’un carré ?', 90, 'carre'],
    ['Combien mesure chaque angle d’un triangle équilatéral ?', 60, null],
    ['Combien mesure chaque angle d’un hexagone régulier ?', 120, 'hexagone'],
    ['Combien mesure chaque angle d’un pentagone régulier ?', 108, 'pentagone'],
    ['Combien mesure chaque angle d’un octogone régulier ?', 135, 'octogone'],
    ['Combien vaut la somme des angles d’un triangle ?', 180, 'triangle'],
    ['Combien vaut la somme des angles d’un rectangle ?', 360, 'rectangle'],
];

function degQuestion(seed: string, index: number, rng: Rng, prompt: string, ans: number, explanation: string, asset: QuestionAsset | null = null, pool = [30, 45, 60, 90, 120, 135, 150, 180, 270, 360]) {
    return choiceQuestion(seed, index, rng, {
        prompt,
        answer: fmtDeg(ans),
        distractors: shuffle(rng, pool.filter((d) => d !== ans)).sort((a, b) => Math.abs(a - ans) - Math.abs(b - ans)).slice(0, 5).map(fmtDeg),
        shuffleDistractors: true,
        asset,
        explanation,
    });
}

function angleLevel(seed: string, index: number, rng: Rng, level: number): GeneratedQuestion | null {
    switch (level) {
        case 1:
        case 2:
        case 3:
        case 4:
            return classifyAngle(seed, index, rng, level);
        case 5: {
            const [id, n] = choose(rng, [
                ['carre', 4],
                ['rectangle', 4],
                ['losange', 0],
                ['parallelogramme', 0],
                ['hexagone', 0],
                ['pentagone', 0],
            ] as Array<[string, number]>);
            return numericQuestion(seed, index, rng, {
                prompt: `Combien d’angles droits a ${SYM_NAME[id]?.replace(' régulier', '')} ?`,
                answer: n,
                min: 0,
                max: 6,
                offsets: [1, 2, 3, 4, -1, -2],
                asset: { type: 'shape2d', id },
                explanation: n === 0 ? 'Aucun de ses coins n’est un angle droit' : `Ses ${n} coins sont des angles droits`,
            });
        }
        case 6: {
            const facts: Array<[string, number, string]> = [
                ['Un triangle rectangle a combien d’angles droits ?', 1, 'Un triangle rectangle a exactement 1 angle droit'],
                ['Un triangle rectangle a combien d’angles aigus ?', 2, 'Ses 2 autres angles sont aigus : ensemble, ils font 90°'],
                ['Un triangle équilatéral a combien d’angles droits ?', 0, 'Ses 3 angles mesurent 60° : ils sont aigus'],
                ['Un rectangle a combien d’angles droits ?', 4, 'Les 4 coins d’un rectangle sont droits'],
            ];
            if (rng() < 0.5) return classifyAngle(seed, index, rng, level);
            const [prompt, n, expl] = choose(rng, facts);
            return numericQuestion(seed, index, rng, { prompt, answer: n, min: 0, max: 5, offsets: [1, 2, 3, -1, -2], explanation: expl });
        }
        case 7: {
            if (rng() < 0.35) return degQuestion(seed, index, rng, 'Combien mesure cet angle ?', 90, KIND_EXPL.droit, { type: 'angle', degrees: 90 });
            const [p, d] = choose(rng, DEG_FACTS);
            return degQuestion(seed, index, rng, p, d, d === 360 ? 'Un tour complet = 4 angles droits = 360°' : d === 180 ? 'Un demi-tour = 2 angles droits = 180°' : 'Un quart de tour = un angle droit = 90°');
        }
        case 8: {
            if (rng() < 0.3) return degQuestion(seed, index, rng, 'Combien mesure la moitié d’un angle droit ?', 45, '90° ÷ 2 = 45°');
            const d = choose(rng, [45, 135]);
            return degQuestion(seed, index, rng, 'Combien mesure cet angle ?', d, d === 45 ? 'C’est la moitié d’un angle droit : 45°' : 'C’est un angle droit et demi : 90° + 45° = 135°', { type: 'angle', degrees: d });
        }
        case 9: {
            const d = choose(rng, [30, 60, 120, 150]);
            return choiceQuestion(seed, index, rng, {
                prompt: 'Combien mesure environ cet angle ?',
                answer: fmtDeg(d),
                // Propositions espacées d’au moins 30° : « environ » ne laisse pas deux réponses plausibles.
                distractors: shuffle(rng, [d - 30, d + 30, d - 60, d + 60, 180 - d].filter((x) => x > 0 && x < 180 && Math.abs(x - d) >= 30)).map(fmtDeg),
                asset: { type: 'angle', degrees: d },
                explanation: d < 90 ? `Il est plus petit qu’un angle droit : environ ${d}°` : `Il dépasse l’angle droit de ${d - 90}° : environ ${d}°`,
            });
        }
        case 10: {
            const a = 10 * rint(rng, 3, 10);
            const b = 10 * rint(rng, 2, 9);
            const c = 180 - a - b;
            if (c < 20 || c === a || c === b) return null;
            return numericQuestion(seed, index, rng, {
                prompt: `Dans un triangle : ${a}° + ${b}° + ? = 180°`,
                answer: c,
                fmt: fmtDeg,
                step: 10,
                min: 10,
                extra: [180 - a, 360 - a - b, 90 - c > 0 ? 90 - c : c + 30],
                explanation: `La somme des angles d’un triangle vaut 180° : 180 − ${a} − ${b} = ${c}°`,
            });
        }
        case 11: {
            const h = rint(rng, 1, 11);
            const ang = Math.min(h, 12 - h) * 30;
            return numericQuestion(seed, index, rng, {
                prompt: 'Quel angle forment les deux aiguilles ?',
                answer: ang,
                fmt: fmtDeg,
                step: 30,
                min: 30,
                max: 180,
                extra: [h * 10, 90],
                asset: { type: 'clock', h, m: 0 },
                explanation: `Entre deux chiffres de l’horloge, il y a 30° : ${Math.min(h, 12 - h)} × 30° = ${ang}°`,
            });
        }
        case 12:
        case 13: {
            const tot = level === 12 ? 90 : 180;
            const a = 5 * rint(rng, 2, tot / 5 - 2);
            if (a * 2 === tot) return null;
            return numericQuestion(seed, index, rng, {
                prompt: `${a}° + ? = ${tot}°`,
                answer: tot - a,
                fmt: fmtDeg,
                step: 5,
                min: 5,
                extra: [(level === 12 ? 180 : 90) - a, tot - a + 10, tot - a - 10],
                explanation: `${a}° + ${tot - a}° = ${tot}°`,
            });
        }
        case 14: {
            if (rng() < 0.25) {
                return choiceQuestion(seed, index, rng, {
                    prompt: 'Les angles d’un hexagone régulier sont :',
                    answer: 'obtus',
                    distractors: ['aigus', 'droits', 'plats'],
                    shuffleDistractors: true,
                    asset: { type: 'shape2d', id: 'hexagone' },
                    explanation: 'Ils mesurent 120°, plus qu’un angle droit : ils sont obtus',
                });
            }
            const [p, d, id] = choose(rng, POLY_FACTS);
            return degQuestion(seed, index, rng, p, d, `${p.replace(/^Combien (mesure|vaut) /, '').replace(' ?', '')} : ${d}°`.replace(/^./, (c) => c.toUpperCase()), id ? { type: 'shape2d', id } : null, [60, 90, 100, 108, 120, 135, 150, 180, 270, 360]);
        }
        default:
            return rng() < 0.5 ? classifyAngle(seed, index, rng, 15, true) : angleLevel(seed, index, rng, choose(rng, [9, 10, 11, 12, 13, 14]));
    }
}

export function generateAngle(level: number, seed: string): GeneratedQuestion[] {
    return generateUnique(seed, (rng, index) => angleLevel(seed, index, rng, level));
}

// ---------------------------------------------------------------------------------------------------------------
// VOL — volumes (comptage de cubes puis formules)
// ---------------------------------------------------------------------------------------------------------------

const cubesWord = (n: number) => `${n} cube${n > 1 ? 's' : ''}`;

/** « 3 rangées de 4 cubes : 3 × 4 = 12 », « 2 couches de 4 cubes… » ou la somme des piles. */
function cubesExplanation(heights: number[][], n: number): string {
    const cols = heights.flat().filter((h) => h > 0);
    if (cols.length === 1) return `Une pile de ${n} cubes : ${n}`;
    const full = heights.every((r) => r.length === (heights[0] as number[]).length) && cols.length === heights.flat().length;
    const h0 = cols[0] as number;
    if (full && cols.every((h) => h === h0)) {
        const rows = heights.length;
        const per = (heights[0] as number[]).length;
        const layer = rows === 1 ? `${per}` : `${rows} × ${per} = ${rows * per}`;
        return h0 === 1 ? (rows === 1 ? `Une rangée de ${per} cubes : ${n}` : `${rows} rangées de ${per} cubes : ${layer}`) : `Une couche : ${layer} cubes, et ${h0} couches : ${rows * per} × ${h0} = ${n}`;
    }
    return `On compte pile par pile : ${cols.join(' + ')} = ${n}`;
}

function countCubes(seed: string, index: number, rng: Rng, heights: number[][], level: number, hidden: boolean) {
    const n = heights.flat().reduce((a, b) => a + b, 0);
    const visibleTops = heights.flat().filter((h) => h > 0).length;
    const unitCm = level >= 6;
    return numericQuestion(seed, index, rng, {
        prompt: unitCm
            ? `Chaque petit cube mesure 1${NBSP}cm³. Quel est le volume${hidden ? ' (compte les cubes cachés)' : ''} ?`
            : `Combien de cubes${hidden ? ' en tout, même cachés' : ''} ?`,
        answer: n,
        fmt: unitCm ? cm3 : cubesWord,
        min: 1,
        extra: [visibleTops, n - 1, n + heights.length],
        asset: { type: 'cubes', heights },
        explanation: cubesExplanation(heights, n),
    });
}

function grid(rows: number, cols: number, f: (r: number, c: number) => number): number[][] {
    return Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_, c) => f(r, c)));
}

function volFormula(seed: string, index: number, rng: Rng, L: number, l: number, h: number, trap = false) {
    const V = L * l * h;
    const cube = L === l && l === h;
    const prompt = cube ? `Un cube a une arête de ${L}${NBSP}cm. Quel est son volume ?` : `Un pavé mesure ${L}${NBSP}cm × ${l}${NBSP}cm × ${h}${NBSP}cm. Quel est son volume ?`;
    const explanation = cube ? `V = ${L} × ${L} × ${L} = ${V} cm³` : `V = ${L} × ${l} × ${h} = ${V} cm³`;
    if (trap) {
        return choiceQuestion(seed, index, rng, {
            prompt,
            answer: cm3(V),
            distractors: shuffle(rng, [withUnit(V, 'cm²'), cm(V), cm3(L * l), cm3(L + l + h)]),
            explanation: `${explanation} : un volume se mesure en cm³`,
        });
    }
    return numericQuestion(seed, index, rng, { prompt, answer: V, fmt: cm3, min: 1, extra: [L * l, L + l + h, 2 * (L * l + l * h + L * h), V + L * l], explanation });
}

/** Cube d’arête c : trois formulations (volume, nombre de petits cubes, calcul) pour varier les questions. */
function cubeVolume(seed: string, index: number, rng: Rng, c: number) {
    const V = c * c * c;
    const kind = rint(rng, 0, 2);
    if (kind === 0) return volFormula(seed, index, rng, c, c, c);
    if (kind === 1) {
        return numericQuestion(seed, index, rng, {
            prompt: `Combien de petits cubes de 1${NBSP}cm³ faut-il pour remplir un cube de ${c}${NBSP}cm d’arête ?`,
            answer: V,
            min: 1,
            extra: [c * c, 3 * c, 6 * c * c],
            explanation: `${c} × ${c} × ${c} = ${V} petits cubes`,
        });
    }
    return choiceQuestion(seed, index, rng, {
        prompt: `Quel calcul donne le volume d’un cube de ${c}${NBSP}cm d’arête ?`,
        answer: `${c} × ${c} × ${c}`,
        distractors: [...new Set([`${c} × 3`, `${c} + ${c} + ${c}`, `${c} × ${c}`, `6 × ${c}`])].filter((d) => d !== `${c} × ${c} × ${c}`).slice(0, 3),
        explanation: `V = arête × arête × arête = ${c} × ${c} × ${c} = ${V} cm³`,
    });
}

function volLevel(seed: string, index: number, rng: Rng, level: number): GeneratedQuestion | null {
    switch (level) {
        case 1: {
            const n = rint(rng, 2, 4);
            return countCubes(seed, index, rng, rng() < 0.7 ? [Array(n).fill(1) as number[]] : [[n]], level, false);
        }
        case 2: {
            const k = rint(rng, 2, 4);
            const up = rint(rng, 1, 2);
            // Forme en L à plat : une rangée de k cubes + `up` cubes au bout.
            const heights = grid(2, k, (r, c) => (r === 0 ? 1 : c < up ? 1 : 0));
            return countCubes(seed, index, rng, heights, level, false);
        }
        case 3:
            return countCubes(seed, index, rng, grid(rint(rng, 2, 3), rint(rng, 2, 4), () => 1), level, false);
        case 4:
            return countCubes(seed, index, rng, grid(rint(rng, 1, 2), rint(rng, 2, 3), () => 2), level, true);
        case 5: {
            const cube = rng() < 0.5;
            // Cube 2×2×2 face à des pavés (3×2×1, 3×1×2…) : même aspect, nombres différents.
            const [rows, cols, h] = cube ? [2, 2, 2] : choose(rng, [[2, 3, 1], [1, 3, 2], [3, 2, 1], [2, 3, 2], [1, 2, 2]] as Array<[number, number, number]>);
            return countCubes(seed, index, rng, grid(rows, cols, () => h), level, h > 1);
        }
        case 6:
            return cubeVolume(seed, index, rng, rint(rng, 2, 3));
        case 7:
            return volFormula(seed, index, rng, rint(rng, 2, 4), rint(rng, 2, 3), rint(rng, 1, 3));
        case 8:
            return cubeVolume(seed, index, rng, rint(rng, 3, 4));
        case 9: {
            const c = rng() < 0.5;
            return c ? volFormula(seed, index, rng, 3, 3, 3, true) : volFormula(seed, index, rng, rint(rng, 2, 5), rint(rng, 2, 4), rint(rng, 2, 3), true);
        }
        case 10: {
            const heights = grid(rint(rng, 2, 3), rint(rng, 2, 3), () => rint(rng, 1, 2));
            if (!heights.flat().includes(2)) return null;
            return countCubes(seed, index, rng, heights, level, true);
        }
        case 11: {
            const heights = grid(rint(rng, 2, 3), rint(rng, 2, 3), () => rint(rng, 1, 3));
            if (heights.flat().filter((h) => h === 3).length < 1) return null;
            return countCubes(seed, index, rng, heights, level, true);
        }
        case 12:
            return volFormula(seed, index, rng, rint(rng, 3, 6), rint(rng, 2, 5), rint(rng, 2, 4));
        case 13: {
            const c = choose(rng, [4, 5, 6, 10]);
            return volFormula(seed, index, rng, c, c, c);
        }
        case 14: {
            const solids: Array<[string, number]> = [];
            const seen = new Set<number>();
            for (let t = 0; t < 40 && solids.length < 4; t++) {
                const isCube = rng() < 0.4;
                const dims = isCube ? ((c) => [c, c, c])(rint(rng, 2, 5)) : [rint(rng, 2, 6), rint(rng, 2, 5), rint(rng, 1, 4)];
                const v = (dims[0] as number) * (dims[1] as number) * (dims[2] as number);
                if (seen.has(v)) continue;
                seen.add(v);
                solids.push([isCube ? `cube d’arête ${dims[0]}${NBSP}cm` : `pavé ${dims.join(' × ')}${NBSP}cm`, v]);
            }
            if (solids.length < 4) return null;
            const wantMax = rng() < 0.6;
            const sorted = [...solids].sort((a, b) => a[1] - b[1]);
            const ans = (wantMax ? sorted[3] : sorted[0]) as [string, number];
            return choiceQuestion(seed, index, rng, {
                prompt: `Quel solide a le ${wantMax ? 'plus grand' : 'plus petit'} volume ?`,
                answer: ans[0],
                distractors: solids.filter((s) => s !== ans).map((s) => s[0]),
                hashKey: sorted.map((s) => s[0]).join('|'),
                explanation: sorted.map(([n, v]) => `${n} : ${v} cm³`).join(' ; '),
            });
        }
        default: {
            const L = rint(rng, 2, 6);
            const l = rint(rng, 2, 5);
            const h = rint(rng, 2, 9);
            const V = L * l * h;
            return numericQuestion(seed, index, rng, {
                prompt: `Un pavé a un volume de ${V}${NBSP}cm³ et une base de ${L}${NBSP}cm × ${l}${NBSP}cm. Quelle est sa hauteur ?`,
                answer: h,
                fmt: cm,
                min: 1,
                extra: [V - L * l, Math.round(V / L), h + L],
                explanation: `Base : ${L} × ${l} = ${L * l} cm², hauteur = ${V} ÷ ${L * l} = ${h} cm`,
            });
        }
    }
}

export function generateVol(level: number, seed: string): GeneratedQuestion[] {
    return generateUnique(seed, (rng, index) => volLevel(seed, index, rng, level));
}

// ---------------------------------------------------------------------------------------------------------------
// REP — repérage sur quadrillage (colonnes A.., lignes 1.. en partant du bas)
// ---------------------------------------------------------------------------------------------------------------

type Cell = { col: number; row: number };
const cellName = (c: Cell) => `${colLetter(c.col)}${c.row}`;
const MARKS = ['⭐', '💎', '🍎', '🐢', '🚩', '🎈'];
const DIRS: Record<string, [number, number, string]> = {
    '→': [1, 0, 'à droite'],
    '←': [-1, 0, 'à gauche'],
    '↑': [0, 1, 'vers le haut'],
    '↓': [0, -1, 'vers le bas'],
};

function randomCell(rng: Rng, size: number): Cell {
    return { col: rint(rng, 1, size), row: rint(rng, 1, size) };
}
const inside = (c: Cell, size: number) => c.col >= 1 && c.row >= 1 && c.col <= size && c.row <= size;

function cellDistractors(rng: Rng, c: Cell, size: number, extra: Cell[] = []): string[] {
    const cands: Cell[] = [
        ...extra,
        { col: c.row, row: c.col },
        { col: c.col, row: size + 1 - c.row },
        { col: c.col + 1, row: c.row },
        { col: c.col - 1, row: c.row },
        { col: c.col, row: c.row + 1 },
        { col: c.col, row: c.row - 1 },
        { col: c.col + 1, row: c.row + 1 },
        { col: c.col - 1, row: c.row - 1 },
    ];
    const out = cands.filter((x) => inside(x, size)).map(cellName);
    const tail = shuffle(rng, out.slice(extra.length));
    return [...new Set([...out.slice(0, extra.length), ...tail])].filter((x) => x !== cellName(c));
}

function readCell(seed: string, index: number, rng: Rng, size: number, colored: boolean) {
    const c = randomCell(rng, size);
    const mark = choose(rng, MARKS);
    const asset: QuestionAsset = colored ? { type: 'grid', cols: size, rows: size, marks: [], filled: [c] } : { type: 'grid', cols: size, rows: size, marks: [{ ...c, label: mark }] };
    const ds = size === 2 ? shuffle(rng, [1, 2].flatMap((col) => [1, 2].map((row) => cellName({ col, row })))).filter((x) => x !== cellName(c)) : cellDistractors(rng, c, size);
    return choiceQuestion(seed, index, rng, {
        prompt: colored ? 'Quelle case est coloriée ?' : `Dans quelle case est ${mark === '⭐' ? 'l’étoile' : mark === '💎' ? 'le trésor' : mark === '🍎' ? 'la pomme' : mark === '🐢' ? 'la tortue' : mark === '🚩' ? 'le drapeau' : 'le ballon'} ?`,
        answer: cellName(c),
        distractors: ds,
        asset,
        explanation: `Colonne ${colLetter(c.col)}, ligne ${c.row} : ${cellName(c)} (d’abord la lettre, puis le chiffre)`,
    });
}

function findObject(seed: string, index: number, rng: Rng, size: number) {
    const cells: Cell[] = [];
    while (cells.length < 4) {
        const c = randomCell(rng, size);
        if (!cells.some((x) => x.col === c.col && x.row === c.row)) cells.push(c);
    }
    const labels = shuffle(rng, MARKS).slice(0, 4);
    const target = rint(rng, 0, 3);
    const t = cells[target] as Cell;
    return choiceQuestion(seed, index, rng, {
        prompt: `Qu’y a-t-il dans la case ${cellName(t)} ?`,
        answer: labels[target] as string,
        distractors: labels.filter((_, i) => i !== target),
        asset: { type: 'grid', cols: size, rows: size, marks: cells.map((c, i) => ({ ...c, label: labels[i] as string })) },
        optionsKind: 'emoji',
        explanation: `${cellName(t)} : colonne ${colLetter(t.col)}, ligne ${t.row}`,
    });
}

function applyMoves(c: Cell, moves: string[]): Cell {
    let { col, row } = c;
    for (const m of moves) {
        const [dc, dr] = DIRS[m] as [number, number, string];
        col += dc;
        row += dr;
    }
    return { col, row };
}

function describeMoves(moves: string[]): string {
    const groups: Array<[string, number]> = [];
    for (const m of moves) {
        const last = groups[groups.length - 1];
        if (last && last[0] === m) last[1]++;
        else groups.push([m, 1]);
    }
    return groups.map(([m, n]) => `${n} case${n > 1 ? 's' : ''} ${(DIRS[m] as [number, number, string])[2]}`).join(', puis ');
}

function moveQuestion(seed: string, index: number, rng: Rng, size: number, moves: string[]): GeneratedQuestion | null {
    const start = randomCell(rng, size);
    const end = applyMoves(start, moves);
    if (!inside(end, size)) return null;
    const flip: Record<string, string> = { '→': '←', '←': '→', '↑': '↓', '↓': '↑' };
    const wrong = [applyMoves(start, moves.map((m) => flip[m] as string)), start, applyMoves(start, moves.slice(0, -1)), applyMoves(start, [...moves, moves[moves.length - 1] as string])];
    return choiceQuestion(seed, index, rng, {
        prompt: `Le robot 🤖 est en ${cellName(start)}. Il avance de ${describeMoves(moves)}. Où arrive-t-il ?`,
        answer: cellName(end),
        distractors: cellDistractors(rng, end, size, wrong.filter((w) => inside(w, size))),
        asset: { type: 'grid', cols: size, rows: size, marks: [{ ...start, label: '🤖' }] },
        explanation: `On part de ${cellName(start)}, on suit ${moves.join(' ')} et on arrive en ${cellName(end)}`,
    });
}

function randomMoves(rng: Rng, n: number, segments: number): string[] {
    const dirs = shuffle(rng, Object.keys(DIRS));
    const h = dirs.find((d) => d === '→' || d === '←') as string;
    const v = dirs.find((d) => d === '↑' || d === '↓') as string;
    if (segments === 1) return Array(n).fill(choose(rng, Object.keys(DIRS))) as string[];
    const k = rint(rng, 1, n - 1);
    const first = rng() < 0.5 ? h : v;
    const second = first === h ? v : h;
    return [...(Array(k).fill(first) as string[]), ...(Array(n - k).fill(second) as string[])];
}

function codePath(seed: string, index: number, rng: Rng, size: number): GeneratedQuestion | null {
    const start = randomCell(rng, size);
    const dx = rint(rng, -3, 3);
    const dy = rint(rng, -3, 3);
    if (dx === 0 || dy === 0 || Math.abs(dx) + Math.abs(dy) > 5) return null;
    const end = { col: start.col + dx, row: start.row + dy };
    if (!inside(end, size)) return null;
    const hx = dx > 0 ? '→' : '←';
    const vy = dy > 0 ? '↑' : '↓';
    const path = (a: number, ha: string, b: number, vb: string) => [...(Array(a).fill(ha) as string[]), ...(Array(b).fill(vb) as string[])];
    const ans = path(Math.abs(dx), hx, Math.abs(dy), vy);
    const flipH = hx === '→' ? '←' : '→';
    const flipV = vy === '↑' ? '↓' : '↑';
    const cands = [
        path(Math.abs(dx), hx, Math.abs(dy), flipV),
        path(Math.abs(dx), flipH, Math.abs(dy), vy),
        path(Math.abs(dy), hx, Math.abs(dx), vy),
        path(Math.abs(dx) + 1, hx, Math.abs(dy), vy),
        path(Math.abs(dx), hx, Math.abs(dy) + 1, vy),
        path(Math.abs(dx), hx, Math.max(0, Math.abs(dy) - 1), vy),
    ].filter((p) => {
        const e = applyMoves(start, p);
        return !(e.col === end.col && e.row === end.row);
    });
    return choiceQuestion(seed, index, rng, {
        prompt: 'Quel chemin mène le robot 🤖 jusqu’à l’étoile ⭐ ?',
        answer: ans.join(' '),
        distractors: shuffle(rng, cands.map((p) => p.join(' '))),
        asset: { type: 'grid', cols: size, rows: size, marks: [{ ...start, label: '🤖' }, { ...end, label: '⭐' }] },
        explanation: `De ${cellName(start)} à ${cellName(end)} : ${describeMoves(ans)}`,
    });
}

function repLevel(seed: string, index: number, rng: Rng, level: number): GeneratedQuestion | null {
    switch (level) {
        case 1:
            return readCell(seed, index, rng, 2, true);
        case 2:
            return readCell(seed, index, rng, 3, false);
        case 3:
            return readCell(seed, index, rng, 4, false);
        case 4:
            return findObject(seed, index, rng, 4);
        case 5:
            return readCell(seed, index, rng, 5, rng() < 0.3);
        case 6:
            return moveQuestion(seed, index, rng, 5, randomMoves(rng, 1, 1));
        case 7:
            return moveQuestion(seed, index, rng, 5, randomMoves(rng, 2, 1));
        case 8:
            return moveQuestion(seed, index, rng, 5, randomMoves(rng, rint(rng, 2, 3), 2));
        case 9:
            return codePath(seed, index, rng, 5);
        case 10:
            return rng() < 0.5 ? moveQuestion(seed, index, rng, 5, randomMoves(rng, 3, 2)) : findObject(seed, index, rng, 5);
        case 11:
            return readCell(seed, index, rng, 8, false);
        case 12:
            return moveQuestion(seed, index, rng, 8, randomMoves(rng, rint(rng, 3, 4), 2));
        case 13: {
            const a = randomCell(rng, 8);
            const b = randomCell(rng, 8);
            const dx = Math.abs(a.col - b.col);
            const dy = Math.abs(a.row - b.row);
            if (dx === 0 || dy === 0 || dx + dy < 3) return null;
            return numericQuestion(seed, index, rng, {
                prompt: 'En combien de pas au minimum le robot 🤖 rejoint-il l’étoile ⭐ (sans diagonale) ?',
                answer: dx + dy,
                min: 1,
                extra: [Math.max(dx, dy), dx * dy, dx + dy + 2],
                asset: { type: 'grid', cols: 8, rows: 8, marks: [{ ...a, label: '🤖' }, { ...b, label: '⭐' }] },
                explanation: `${dx} pas en largeur + ${dy} pas en hauteur = ${dx + dy} pas`,
            });
        }
        case 14: {
            const c = randomCell(rng, 8);
            const lbl = ([x, y]: [number, number]) => `(${x} ; ${y})`;
            const cands = ([[c.row, c.col], [c.col + 1, c.row], [c.col, c.row - 1], [c.col - 1, c.row + 1], [c.col, 9 - c.row], [c.col + 1, c.row + 1], [c.col - 1, c.row], [c.col, c.row + 1], [c.col - 1, c.row - 1]] as Array<[number, number]>)
                .filter(([x, y]) => x >= 1 && y >= 1 && x <= 8 && y <= 8 && !(x === c.col && y === c.row))
                .map(lbl)
                .filter((v, i, arr) => arr.indexOf(v) === i)
                .slice(0, 5);
            return choiceQuestion(seed, index, rng, {
                prompt: 'Si A = 1, B = 2, C = 3…, quelles sont les coordonnées (x ; y) de l’étoile ?',
                answer: lbl([c.col, c.row]),
                distractors: shuffle(rng, cands),
                asset: { type: 'grid', cols: 8, rows: 8, marks: [{ ...c, label: '⭐' }] },
                explanation: `Colonne ${colLetter(c.col)} = ${c.col}, ligne ${c.row} : (${c.col} ; ${c.row}), d’abord x puis y`,
            });
        }
        default:
            return repLevel(seed, index, rng, choose(rng, [9, 11, 12, 13, 14]));
    }
}

export function generateRep(level: number, seed: string): GeneratedQuestion[] {
    return generateUnique(seed, (rng, index) => repLevel(seed, index, rng, level));
}

