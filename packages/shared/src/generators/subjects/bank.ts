import type { GeneratedQuestion, GeneratorFn } from '../../types/index.js';
import { buildQuestion, generateUnique } from '../common.js';
import { pick, shuffle, type Rng } from '../rng.js';

/**
 * Tranches de niveaux des matières ajoutées :
 * 1 = niveaux 1-3 (CP/CE1, 6-7 ans), 2 = 4-6 (CE2/CM1), 3 = 7-10 (CM1/CM2), 4 = 11-15 (6e → 4e).
 */
export type Band = 1 | 2 | 3 | 4;
export const BANDS: readonly Band[] = [1, 2, 3, 4];

/** Une question de banque : énoncé, bonne réponse, distracteurs (≥ 3, tous faux). */
export interface Item {
    band: Band;
    /** Famille de questions (équilibrage du tirage : une famille d’abord, puis un item). */
    family: string;
    prompt: string;
    answer: string;
    distractors: readonly string[];
    explanation?: string;
    /** Grand emoji illustratif (asset `emoji`). */
    emoji?: string;
    /** `emoji` si les propositions sont des emoji. */
    optionsKind?: 'emoji';
    /**
     * Question « relative » (« quel mot vient en premier ? ») : la bonne réponse dépend des propositions,
     * un même énoncé générique peut donc avoir des réponses différentes d’un item à l’autre.
     */
    relative?: boolean;
}

/** Ligne compacte de banque : [énoncé, réponse, 'd1|d2|d3', explication?, emoji?]. */
export type Row = readonly [string, string, string, string?, string?];

const BAND_START: Record<Band, number> = { 1: 1, 2: 4, 3: 7, 4: 11 };

export function bandOf(level: number): Band {
    if (level <= 3) return 1;
    if (level <= 6) return 2;
    if (level <= 10) return 3;
    return 4;
}

/** Convertit des lignes compactes en items d’une tranche et d’une famille. */
export function rows(band: Band, family: string, list: readonly Row[]): Item[] {
    return list.map(([prompt, answer, distractors, explanation, emoji]) => {
        const item: Item = { band, family, prompt, answer, distractors: distractors.split('|') };
        if (explanation) item.explanation = explanation;
        if (emoji) item.emoji = emoji;
        return item;
    });
}

/**
 * Tranche tirée pour un niveau : la tranche courante, avec une part de révision de la tranche
 * précédente qui diminue au fil des niveaux de la tranche (35 % → 10 %).
 */
export function chooseBand(rng: Rng, level: number): Band {
    const band = bandOf(level);
    if (band === 1) return 1;
    const pos = level - BAND_START[band];
    const pPrev = Math.max(0.1, 0.35 - 0.1 * pos);
    return (rng() < pPrev ? band - 1 : band) as Band;
}

type Index = Map<Band, Item[][]>;

function indexItems(items: readonly Item[]): Index {
    const index: Index = new Map();
    for (const band of BANDS) {
        const fams = new Map<string, Item[]>();
        for (const it of items) {
            if (it.band !== band) continue;
            const list = fams.get(it.family) ?? [];
            list.push(it);
            fams.set(it.family, list);
        }
        index.set(band, [...fams.values()]);
    }
    return index;
}

/** Transforme un item en question QCM (distracteurs mélangés, 3 retenus). */
export function itemToQuestion(item: Item, seed: string, index: number, rng: Rng): GeneratedQuestion {
    return buildQuestion({
        seed,
        index,
        prompt: item.prompt,
        answer: item.answer,
        distractors: shuffle(rng, [...item.distractors]),
        asset: item.emoji ? { type: 'emoji', value: item.emoji } : null,
        optionsKind: item.optionsKind,
        explanation: item.explanation,
        hashKey: item.emoji ? `${item.emoji}:${item.answer}` : item.answer,
    });
}

/**
 * Générateur générique à partir d’une banque (chargée paresseusement une seule fois).
 * Déterministe : même (niveau, seed) → mêmes 3 questions.
 */
export function bankGenerator(load: () => readonly Item[]): GeneratorFn {
    let index: Index | null = null;
    return (level: number, seed: string) => {
        index ??= indexItems(load());
        const idx = index;
        return generateUnique(seed, (rng, i) => {
            let band = chooseBand(rng, level);
            let fams = idx.get(band) ?? [];
            if (fams.length === 0) {
                band = bandOf(level);
                fams = idx.get(band) ?? [];
            }
            if (fams.length === 0) return null;
            const item = pick(rng, pick(rng, fams));
            return itemToQuestion(item, seed, i, rng);
        });
    };
}

/** Mémoïse une fabrique de banque. */
export function lazy<T>(make: () => T): () => T {
    let cache: T | undefined;
    return () => (cache ??= make());
}

/** Éléments de `pool` absents de `exclude` (comparaison exacte). */
export function others<T>(pool: readonly T[], exclude: readonly T[]): T[] {
    return pool.filter((x) => !exclude.includes(x));
}
