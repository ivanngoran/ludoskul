import type { GeneratedQuestion, OptionsKind, QuestionAsset } from '../../types/index.js';
import { buildQuestion, nearDistractors, promptLeaks } from '../common.js';
import type { Rng } from '../rng.js';
import { shuffle } from '../rng.js';
import { fmtInt } from './format.js';

export interface NumericSpec {
    prompt: string;
    /** Réponse en unités entières (centimes, dixièmes… selon `fmt`). */
    answer: number;
    fmt?: (n: number) => string;
    /** Erreurs typiques (même unité que `answer`). */
    extra?: number[];
    step?: number;
    min?: number;
    max?: number;
    offsets?: number[];
    explanation: string;
    asset?: QuestionAsset | null;
    hashKey?: string;
    /** Autorise la réponse à figurer dans l'énoncé (ex : 4 ÷ 2 = 2). Défaut : refus → nouveau tirage. */
    allowLeak?: boolean;
}

/** QCM numérique : distracteurs proches mélangés + erreurs typiques ; `null` si la réponse fuit dans l'énoncé. */
export function numericQuestion(seed: string, index: number, rng: Rng, spec: NumericSpec): GeneratedQuestion | null {
    const fmt = spec.fmt ?? fmtInt;
    const answer = fmt(spec.answer);
    if (!spec.allowLeak && promptLeaks(spec.prompt, answer)) return null;
    const nums = nearDistractors(rng, spec.answer, {
        extra: spec.extra,
        step: spec.step,
        min: spec.min,
        max: spec.max,
        offsets: spec.offsets,
    });
    return buildQuestion({
        seed,
        index,
        prompt: spec.prompt,
        answer,
        distractors: nums.map(fmt),
        asset: spec.asset ?? null,
        explanation: spec.explanation,
        hashKey: spec.hashKey,
    });
}

export interface ChoiceSpec {
    prompt: string;
    answer: string;
    /** Distracteurs (ordre de préférence) ; mélangés si `shuffleDistractors`. */
    distractors: string[];
    explanation: string;
    asset?: QuestionAsset | null;
    optionsKind?: OptionsKind;
    hashKey?: string;
    allowLeak?: boolean;
    /** Mélange les distracteurs avant d'en retenir 3 (variété). */
    shuffleDistractors?: boolean;
}

/** QCM à réponses textuelles ; `null` si la réponse fuit dans l'énoncé. */
export function choiceQuestion(seed: string, index: number, rng: Rng, spec: ChoiceSpec): GeneratedQuestion | null {
    if (!spec.allowLeak && promptLeaks(spec.prompt, spec.answer)) return null;
    const ds = spec.shuffleDistractors ? shuffle(rng, spec.distractors) : spec.distractors;
    return buildQuestion({
        seed,
        index,
        prompt: spec.prompt,
        answer: spec.answer,
        distractors: ds,
        asset: spec.asset ?? null,
        optionsKind: spec.optionsKind,
        explanation: spec.explanation,
        hashKey: spec.hashKey,
    });
}

/**
 * Question « relation » (06b CMP/FRAC/MES/TIME : `<, >, =`) : 4 affirmations dont une seule vraie.
 * `cmp` = signe de (gauche ? droite) : -1, 0 ou 1.
 */
export function relationQuestion(
    seed: string,
    index: number,
    rng: Rng,
    left: string,
    right: string,
    cmp: -1 | 0 | 1,
    explanation: string,
    asset: QuestionAsset | null = null,
): GeneratedQuestion {
    const sign = cmp < 0 ? '<' : cmp > 0 ? '>' : '=';
    const answer = `${left} ${sign} ${right}`;
    const wrong = ['<', '>', '='].filter((s) => s !== sign).map((s) => `${left} ${s} ${right}`);
    // 4e affirmation fausse, termes inversés : si gauche > droite, « droite > gauche » est faux (et « droite < gauche » vrai).
    const reversed = `${right} ${cmp > 0 ? '>' : '<'} ${left}`;
    return buildQuestion({
        seed,
        index,
        prompt: `Quelle phrase est vraie ? ${left} … ${right}`,
        answer,
        // Si les deux termes s'écrivent pareil (12 = 12), « droite < gauche » double une option : « ≠ » (faux) complète.
        distractors: [...shuffle(rng, [...wrong, reversed]), ...(cmp === 0 ? [`${left} ≠ ${right}`] : [])],
        asset,
        explanation,
    });
}

/** Ordre (croissant ou décroissant) : options = 4 permutations, séparateur « < » ou « > » (jamais la virgule, réservée aux décimaux). */
export function orderQuestion(
    seed: string,
    index: number,
    rng: Rng,
    items: Array<{ label: string; value: number }>,
    ascending: boolean,
    explanation: string,
): GeneratedQuestion | null {
    if (items.length < 3 || new Set(items.map((x) => x.value)).size < items.length) return null;
    const sorted = [...items].sort((a, b) => (ascending ? a.value - b.value : b.value - a.value));
    const sep = ascending ? ' < ' : ' > ';
    const fmt = (arr: Array<{ label: string }>) => arr.map((x) => x.label).join(sep);
    const answer = fmt(sorted);
    const shown = shuffle(rng, items);
    if (shown.every((x, i) => x.label === sorted[i]?.label)) shown.reverse();
    const perms: string[] = [fmt([...sorted].reverse()), fmt(shown)];
    for (let i = 0; i < 12; i++) perms.push(fmt(shuffle(rng, sorted)));
    for (let i = 0; i + 1 < sorted.length; i++) {
        const s = [...sorted];
        [s[i], s[i + 1]] = [s[i + 1] as { label: string; value: number }, s[i] as { label: string; value: number }];
        perms.push(fmt(s));
    }
    const prompt = `Range ${ascending ? 'du plus petit au plus grand' : 'du plus grand au plus petit'} : ${shown.map((x) => x.label).join(' ; ')}`;
    return buildQuestion({
        seed,
        index,
        prompt,
        answer,
        distractors: [perms[0] as string, ...shuffle(rng, perms.slice(1))],
        explanation,
    });
}
