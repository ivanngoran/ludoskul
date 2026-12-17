import type { GeneratedQuestion, OptionsKind, QuestionAsset } from '../types/index.js';
import { questionHash, rngFromSeed, shuffle } from './rng.js';

export interface BuildQuestionInput {
    seed: string;
    index: number;
    prompt: string;
    answer: string;
    /** Distracteurs candidats (ordre de préférence). Doublons et bonne réponse ignorés. Au moins 3 distincts requis. */
    distractors: string[];
    asset?: QuestionAsset | null;
    optionsKind?: OptionsKind;
    explanation?: string;
    /**
     * Clé additionnelle pour le hash quand le prompt seul n'identifie pas la question
     * (ex : `Sélectionne le carré` avec des formes différentes). Défaut : rien.
     */
    hashKey?: string;
}

/**
 * Construit une question QCM 4 propositions uniques, mélangées par RNG seedé (règle anti-hasard 06).
 * Lève une erreur si moins de 3 distracteurs distincts : un générateur ne doit jamais produire de QCM incomplet.
 */
export function buildQuestion(input: BuildQuestionInput): GeneratedQuestion {
    const rng = rngFromSeed(`${input.seed}:${input.index}:opts`);
    const picked: string[] = [];
    for (const d of input.distractors) {
        if (picked.length >= 3) break;
        if (d === input.answer || picked.includes(d) || d.trim() === '') continue;
        picked.push(d);
    }
    if (picked.length < 3) {
        throw new Error(`Distracteurs insuffisants pour « ${input.prompt} » (${picked.length}/3)`);
    }
    const options = shuffle(rng, [input.answer, ...picked]);
    const q: GeneratedQuestion = {
        index: input.index,
        hash: questionHash(input.seed, input.index, input.hashKey ? `${input.prompt}:${input.hashKey}` : input.prompt),
        prompt: input.prompt,
        options,
        asset: input.asset ?? null,
        answer: input.answer,
    };
    if (input.optionsKind && input.optionsKind !== 'text') q.optionsKind = input.optionsKind;
    if (input.explanation) q.explanation = input.explanation;
    return q;
}

/**
 * Boucle standard « 3 questions uniques par bloc » : appelle `make(rng, index)` jusqu'à obtenir 3 énoncés distincts
 * (clé = prompt + hashKey). `make` renvoie null pour rejeter un tirage.
 */
export function generateUnique(
    seed: string,
    make: (rng: () => number, index: number) => GeneratedQuestion | null,
    count = 3,
): GeneratedQuestion[] {
    const rng = rngFromSeed(seed);
    const out: GeneratedQuestion[] = [];
    const seen = new Set<string>();
    let guard = 0;
    while (out.length < count && guard++ < 500) {
        const q = make(rng, out.length);
        if (!q) continue;
        const key = `${q.prompt}|${q.answer}|${JSON.stringify(q.asset)}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(q);
    }
    if (out.length < count) throw new Error(`Impossible de générer ${count} questions uniques (seed ${seed.slice(0, 8)})`);
    return out;
}

/** Pioche k éléments distincts. */
export function sample<T>(rng: () => number, arr: readonly T[], k: number): T[] {
    return shuffle(rng, [...arr]).slice(0, k);
}

/** Distracteurs numériques 06-§4 : ±1/±2/±3, ±10 si >20, inversion de chiffres, jamais négatifs. */
export function numericDistractors(answer: number, extra: number[] = []): string[] {
    const out: number[] = [...extra];
    const push = (n: number) => {
        if (Number.isFinite(n) && n >= 0 && n !== answer && !out.includes(n)) out.push(n);
    };
    const s = String(answer);
    if (/^\d\d$/.test(s) && s[0] !== s[1] && s[1] !== '0') push(Number(s[1] + s[0]));
    push(answer + 1);
    push(answer - 1);
    if (answer > 20) {
        push(answer + 10);
        push(answer - 10);
    }
    push(answer + 2);
    push(answer - 2);
    push(answer + 3);
    push(answer - 3);
    for (let i = 4; out.length < 8; i++) push(answer + i);
    return out.filter((n) => n >= 0 && n !== answer).map(String);
}

/**
 * Distracteurs numériques « proches » (06-§4) tirés au hasard seedé, pour que la bonne réponse ne soit pas
 * toujours au milieu des voisins. `extra` = erreurs typiques (prioritaires, 1 ou 2 retenues au hasard),
 * puis voisins ±1/±2/±3 (× `step`) et ±10 (× `step`) si la réponse dépasse 20 pas. Jamais < `min` (défaut 0),
 * jamais égal à la réponse, sans doublon. Renvoie des nombres (en unités entières : centimes, dixièmes…).
 */
export function nearDistractors(
    rng: () => number,
    answer: number,
    opts: { extra?: number[]; step?: number; min?: number; max?: number; offsets?: number[] } = {},
): number[] {
    const step = opts.step ?? 1;
    const min = opts.min ?? 0;
    const max = opts.max ?? Number.POSITIVE_INFINITY;
    const out: number[] = [];
    const ok = (n: number) => Number.isFinite(n) && Number.isInteger(n) && n >= min && n <= max && n !== answer && !out.includes(n);
    const extras = shuffle(rng, (opts.extra ?? []).filter((n) => Number.isFinite(n) && Number.isInteger(n) && n !== answer));
    const keepExtras = extras.length === 0 ? 0 : 1 + Math.floor(rng() * Math.min(2, extras.length));
    for (const n of extras.slice(0, keepExtras)) if (ok(n)) out.push(n);
    const base = opts.offsets ?? [1, 2, 3, -1, -2, -3, ...(answer >= 20 * step ? [10, -10] : [])];
    for (const o of shuffle(rng, base)) {
        const n = answer + o * step;
        if (ok(n)) out.push(n);
    }
    for (const n of extras.slice(keepExtras)) if (ok(n)) out.push(n);
    for (let i = 4; out.length < 6 && i < 200; i++) {
        if (ok(answer + i * step)) out.push(answer + i * step);
        else if (ok(answer - i * step)) out.push(answer - i * step);
    }
    return out;
}

/** Vrai si `answer` apparaît comme « mot » ou nombre entier dans `prompt` (fuite de la réponse dans l'énoncé). */
export function promptLeaks(prompt: string, answer: string): boolean {
    const norm = (s: string) => s.replace(/(\d)[\u00A0\u202F ](?=\d{3}\b)/g, '$1').replace(/[\u00A0\u202F]/g, ' ');
    const p = norm(prompt);
    const a = norm(answer).trim();
    if (a === '') return false;
    const esc = a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`(^|[^\\p{L}\\p{N},/])${esc}($|[^\\p{L}\\p{N},/]|,(?!\\d))`, 'u');
    return re.test(p);
}
