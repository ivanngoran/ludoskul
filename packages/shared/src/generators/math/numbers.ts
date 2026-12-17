/**
 * Nombres : CMP, FRAC, DECI, POURC (06b-§A).
 * - « Le plus grand / le plus petit » : les nombres candidats sont les 4 propositions (l'énoncé ne les répète pas).
 * - `<, >, =` : 4 affirmations dont une seule vraie (voir `relationQuestion`).
 * - Rangements : 4 ordres proposés (`orderQuestion`).
 * - Fractions : aucun distracteur de même valeur que la bonne réponse (pas de 1/2 face à 2/4).
 */
import type { GeneratedQuestion, QuestionAsset } from '../../types/index.js';
import { generateUnique } from '../common.js';
import type { Rng } from '../rng.js';
import { shuffle } from '../rng.js';
import { choiceQuestion, numericQuestion, orderQuestion, relationQuestion } from './build.js';
import { choose, fmtEuro, fmtFcfa, fmtHundredths, fmtInt, fmtPct, fmtTenths, fmtUnits, gcd, NBSP, rint } from './format.js';
import { range } from './arithmetic.js';

/** « 1 dixième », « 3 dixièmes » (accord au pluriel). */
const dix = (n: number) => `${n} dixième${n > 1 ? 's' : ''}`;

// ---------------------------------------------------------------------------------------------------------------
// Outils communs
// ---------------------------------------------------------------------------------------------------------------

/** 4 nombres distincts → QCM « plus grand / plus petit ». */
function extremeQuestion(
    seed: string,
    index: number,
    rng: Rng,
    values: number[],
    fmt: (n: number) => string,
    wantMax: boolean,
    noun = 'nombre',
): GeneratedQuestion | null {
    const uniq = [...new Set(values)];
    if (uniq.length < 4) return null;
    const four = uniq.slice(0, 4);
    const sorted = [...four].sort((a, b) => a - b);
    const ans = wantMax ? (sorted[3] as number) : (sorted[0] as number);
    const masc = noun === 'nombre';
    const adj = wantMax ? (masc ? 'le plus grand' : 'la plus grande') : masc ? 'le plus petit' : 'la plus petite';
    return choiceQuestion(seed, index, rng, {
        prompt: `Quel${masc ? '' : 'le'} est ${adj} ${noun} ?`,
        answer: fmt(ans),
        distractors: four.filter((v) => v !== ans).map(fmt),
        explanation: `Du plus petit au plus grand : ${sorted.map(fmt).join(' < ')}`,
        hashKey: sorted.join('|'),
    });
}

/** Tire `k` entiers distincts dans [min, max] dont les écarts deux à deux sont ≥ `gap`. */
function spreadValues(rng: Rng, k: number, min: number, max: number, gap: number): number[] {
    for (let t = 0; t < 200; t++) {
        const vals = shuffle(rng, range(min, max)).slice(0, k);
        const s = [...vals].sort((a, b) => a - b);
        if (s.every((v, i) => i === 0 || v - (s[i - 1] as number) >= gap)) return vals;
    }
    return range(0, k - 1).map((i) => min + i * gap);
}

const cmpSign = (a: number, b: number): -1 | 0 | 1 => (a < b ? -1 : a > b ? 1 : 0);

// ---------------------------------------------------------------------------------------------------------------
// CMP — comparaison, ordre, encadrement
// ---------------------------------------------------------------------------------------------------------------

/** Nombres « confusables » : mêmes chiffres permutés (34/43, 3 402/3 420). */
function permutedNumbers(rng: Rng, digits: number, min: number, max: number): number[] {
    for (let t = 0; t < 100; t++) {
        const ds = shuffle(rng, range(0, 9)).slice(0, digits);
        if (ds[0] === 0) continue;
        const perms = new Set<number>();
        for (let i = 0; i < 30; i++) {
            const p = shuffle(rng, ds);
            if (p[0] !== 0) perms.add(Number(p.join('')));
        }
        const ok = [...perms].filter((n) => n >= min && n <= max);
        if (ok.length >= 2) return ok;
    }
    return [];
}

function confusableSet(rng: Rng, digits: number, min: number, max: number): number[] {
    const out = new Set(shuffle(rng, permutedNumbers(rng, digits, min, max)).slice(0, 3));
    while (out.size < 6) out.add(rint(rng, min, max));
    return shuffle(rng, [...out]);
}

function cmpRelation(seed: string, index: number, rng: Rng, min: number, max: number): GeneratedQuestion {
    const a = rint(rng, min, max);
    let b: number;
    const r = rng();
    if (r < 0.2) b = a;
    else if (r < 0.5 && a >= 100) {
        const s = String(a);
        b = Number(s[0] + (s[2] ?? '') + (s[1] ?? '')); // 505 / 550
        if (b === a || b < min) b = a + rint(rng, 1, 9);
    } else b = rint(rng, min, max);
    const sign = cmpSign(a, b);
    const expl = sign === 0 ? `${fmtInt(a)} et ${fmtInt(b)} sont égaux` : `${fmtInt(Math.max(a, b))} est plus grand que ${fmtInt(Math.min(a, b))}`;
    return relationQuestion(seed, index, rng, fmtInt(a), fmtInt(b), sign, expl);
}

function bracketQuestion(seed: string, index: number, rng: Rng, n: number, unit: 10 | 100 | 1000) {
    // Un nombre rond (40, 300…) serait ambigu : il est à la frontière de deux intervalles.
    if (n % unit === 0) return null;
    const lo = Math.floor(n / unit) * unit;
    const label = (x: number) => `${fmtInt(x)} et ${fmtInt(x + unit)}`;
    const noun = unit === 10 ? 'dizaines' : unit === 100 ? 'centaines' : 'milliers';
    const ds = [lo - unit, lo + unit, lo + 2 * unit, lo - 2 * unit].filter((x) => x >= 0).map(label);
    return choiceQuestion(seed, index, rng, {
        prompt: `Entre ${unit === 1000 ? 'quels' : 'quelles'} ${noun} se trouve ${fmtInt(n)} ?`,
        answer: label(lo),
        distractors: ds,
        explanation: `${fmtInt(lo)} < ${fmtInt(n)} < ${fmtInt(lo + unit)}`,
    });
}

/** Ensembles de décimaux « pièges » (1,5 / 1,05 / 1,45 / 0,58…) en centièmes. */
function decimalTraps(rng: Rng): number[] {
    const k = rint(rng, 1, 8);
    const a = rint(rng, 2, 9);
    const b = rint(rng, 1, 9);
    const c = rint(rng, 1, 9);
    const pool = [100 * k + 10 * a, 100 * k + a, 100 * k + 10 * (a - 1) + b, 100 * (k - 1) + 10 * a + c, 100 * k + 10 * a + c, 100 * (k + 1) + a];
    return shuffle(rng, [...new Set(pool.filter((v) => v > 0))]);
}

const FRAC_DEC: Array<[number, number, number]> = [
    [1, 2, 50],
    [1, 4, 25],
    [3, 4, 75],
    [1, 5, 20],
    [2, 5, 40],
    [1, 10, 10],
    [3, 10, 30],
];

function cmpLevel(seed: string, index: number, rng: Rng, level: number): GeneratedQuestion | null {
    switch (level) {
        case 1:
            return extremeQuestion(seed, index, rng, spreadValues(rng, 4, 1, 10, 2), fmtInt, true);
        case 2:
            return extremeQuestion(seed, index, rng, spreadValues(rng, 4, 1, 20, 2), fmtInt, rng() < 0.7);
        case 3:
            return cmpRelation(seed, index, rng, 1, 20);
        case 4:
            return extremeQuestion(seed, index, rng, confusableSet(rng, 2, 10, 50), fmtInt, true);
        case 5:
            return extremeQuestion(seed, index, rng, spreadValues(rng, 4, 1, 50, 1), fmtInt, rng() < 0.5);
        case 6: {
            const vals = confusableSet(rng, 2, 10, 99).slice(0, 3);
            return orderQuestion(seed, index, rng, vals.map((v) => ({ label: fmtInt(v), value: v })), true, `${[...vals].sort((x, y) => x - y).join(' < ')}`);
        }
        case 7:
            return extremeQuestion(seed, index, rng, confusableSet(rng, 3, 50, 200), fmtInt, true);
        case 8:
            return bracketQuestion(seed, index, rng, choose(rng, range(11, 99).filter((x) => x % 10 !== 0)), 10);
        case 9:
            return extremeQuestion(seed, index, rng, confusableSet(rng, 3, 100, 999), fmtInt, rng() < 0.5);
        case 10:
            return cmpRelation(seed, index, rng, 100, 999);
        case 11:
            return extremeQuestion(seed, index, rng, confusableSet(rng, 4, 1000, 9999), fmtInt, true);
        case 12: {
            const vals = confusableSet(rng, 4, 1000, 9999).slice(0, 4);
            const asc = rng() < 0.5;
            const s = [...vals].sort((x, y) => (asc ? x - y : y - x));
            return orderQuestion(seed, index, rng, vals.map((v) => ({ label: fmtInt(v), value: v })), asc, s.map(fmtInt).join(asc ? ' < ' : ' > '));
        }
        case 13: {
            const n = choose(rng, range(1001, 9999).filter((x) => x % 100 !== 0));
            return bracketQuestion(seed, index, rng, n, rng() < 0.6 ? 100 : 1000);
        }
        case 14:
            return extremeQuestion(seed, index, rng, decimalTraps(rng), fmtHundredths, rng() < 0.6);
        default: {
            if (rng() < 0.5) return cmpLevel(seed, index, rng, choose(rng, [3, 10, 13, 14]));
            const [n, d, pct] = choose(rng, FRAC_DEC);
            const r = rng();
            const dec = r < 0.4 ? pct : r < 0.7 ? choose(rng, [d * 10, pct + 5, pct - 5, pct + 10].filter((x) => x > 0 && x < 100 && x !== pct)) : rint(rng, 1, 9) * 10;
            const sign = cmpSign(pct, dec);
            const right = fmtHundredths(dec);
            return relationQuestion(seed, index, rng, `${n}/${d}`, right, sign, `${n}/${d} = ${fmtHundredths(pct)}`);
        }
    }
}

export function generateCmp(level: number, seed: string): GeneratedQuestion[] {
    return generateUnique(seed, (rng, index) => cmpLevel(seed, index, rng, level));
}

// ---------------------------------------------------------------------------------------------------------------
// FRAC — fractions simples
// ---------------------------------------------------------------------------------------------------------------

type Frac = [number, number];
const fl = ([n, d]: Frac): string => `${n}/${d}`;
const sameValue = (a: Frac, b: Frac) => a[0] * b[1] === b[0] * a[1];

const NUM_WORDS = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix'];
const DEN_WORDS: Record<number, string> = { 5: 'cinquième', 6: 'sixième', 7: 'septième', 8: 'huitième', 9: 'neuvième', 10: 'dixième' };

export function fracWords([n, d]: Frac): string {
    const num = NUM_WORDS[n] ?? String(n);
    if (d === 2) return n === 1 ? 'un demi' : `${num} demis`;
    if (d === 3) return `${num} tiers`;
    if (d === 4) return n === 1 ? 'un quart' : `${num} quarts`;
    const w = DEN_WORDS[d] ?? `${d}e`;
    return n === 1 ? `un ${w}` : `${num} ${w}s`;
}

/** Distracteurs de fraction : jamais la même valeur que la réponse, jamais de dénominateur nul. */
function fracDistractors(ans: Frac, cands: Frac[]): string[] {
    const out: string[] = [];
    for (const c of cands) {
        if (c[1] <= 0 || c[0] < 0 || sameValue(c, ans)) continue;
        const l = fl(c);
        if (!out.includes(l)) out.push(l);
    }
    return out;
}

function classicFracErrors([n, d]: Frac): Frac[] {
    return [
        [d, n],
        [n, d - n],
        [d - n, d],
        [n + 1, d],
        [n - 1, d],
        [n, d + 1],
        [n, d - 1],
        [n + 1, d + 1],
        [1, d + 2],
        [n + 2, d],
    ];
}

function readImage(seed: string, index: number, rng: Rng, f: Frac): GeneratedQuestion | null {
    const style = rng() < 0.5 ? 'pie' : 'bar';
    return choiceQuestion(seed, index, rng, {
        prompt: `Quelle fraction ${style === 'pie' ? 'du disque' : 'de la barre'} est coloriée ?`,
        answer: fl(f),
        distractors: fracDistractors(f, shuffle(rng, classicFracErrors(f))),
        asset: { type: 'fraction', parts: f[1], filled: f[0], style },
        explanation: `${f[0]} part${f[0] > 1 ? 's' : ''} coloriée${f[0] > 1 ? 's' : ''} sur ${f[1]} parts égales : ${fl(f)}`,
    });
}

function writeWords(seed: string, index: number, rng: Rng, f: Frac, pool: Frac[]): GeneratedQuestion | null {
    if (rng() < 0.5) {
        return choiceQuestion(seed, index, rng, {
            prompt: `Comment écrit-on « ${fracWords(f)} » ?`,
            answer: fl(f),
            distractors: fracDistractors(f, shuffle(rng, [...classicFracErrors(f), ...pool])),
            explanation: `${fracWords(f)} = ${fl(f)} : ${f[0]} part${f[0] > 1 ? 's' : ''} sur ${f[1]}`,
        });
    }
    const ds = shuffle(rng, [...classicFracErrors(f), ...pool])
        .filter((c) => c[1] > 1 && c[1] <= 10 && c[0] >= 1 && c[0] <= 10 && !sameValue(c, f))
        .map(fracWords);
    return choiceQuestion(seed, index, rng, {
        prompt: `Comment lit-on ${fl(f)} ?`,
        answer: fracWords(f),
        distractors: [...new Set(ds)],
        explanation: `${fl(f)} se lit « ${fracWords(f)} »`,
    });
}

const EQUIV_FAMILIES: Record<'halves' | 'basic' | 'advanced', Frac[][]> = {
    halves: [[[1, 2], [2, 4], [3, 6], [4, 8]]],
    basic: [
        [[1, 2], [2, 4], [4, 8]],
        [[1, 3], [2, 6], [3, 9]],
        [[3, 4], [6, 8]],
        [[1, 4], [2, 8]],
        [[2, 3], [4, 6]],
    ],
    advanced: [
        [[2, 3], [4, 6], [6, 9]],
        [[3, 5], [6, 10], [9, 15]],
        [[3, 4], [6, 8], [9, 12]],
        [[2, 5], [4, 10], [6, 15]],
        [[1, 3], [3, 9], [4, 12]],
    ],
};

function equivalence(seed: string, index: number, rng: Rng, fam: Frac[][]): GeneratedQuestion | null {
    const family = choose(rng, fam);
    const [shown, ans] = shuffle(rng, family) as [Frac, Frac];
    const cands: Frac[] = [
        [shown[1], shown[0]],
        [ans[0], ans[1] + 1],
        [ans[0] + 1, ans[1]],
        [shown[0], shown[1] * 2],
        [shown[0] * 2, shown[1]],
        [ans[0] - 1 > 0 ? ans[0] - 1 : ans[0] + 2, ans[1]],
        [shown[0] + 1, shown[1] + 1],
    ];
    const g = gcd(shown[0], shown[1]);
    const irr: Frac = [shown[0] / g, shown[1] / g];
    const up = ans[0] % shown[0] === 0 ? ans[0] / shown[0] : 0;
    const down = shown[0] % ans[0] === 0 ? shown[0] / ans[0] : 0;
    return choiceQuestion(seed, index, rng, {
        prompt: `Quelle fraction est égale à ${fl(shown)} ?`,
        answer: fl(ans),
        distractors: fracDistractors(ans, shuffle(rng, cands)),
        asset: shown[1] <= 12 ? { type: 'fraction', parts: shown[1], filled: shown[0], style: 'bar' } : null,
        explanation:
            up > 1
                ? `${fl(shown)} = ${fl(ans)} : on multiplie le haut et le bas par ${up}`
                : down > 1
                  ? `${fl(shown)} = ${fl(ans)} : on divise le haut et le bas par ${down}`
                  : `${fl(shown)} = ${fl(irr)} = ${fl(ans)}`,
    });
}

function fracExtreme(seed: string, index: number, rng: Rng, pool: Frac[]): GeneratedQuestion | null {
    const picks = shuffle(rng, pool).slice(0, 4);
    const vals = picks.map((f) => f[0] / f[1]);
    if (new Set(vals).size < 4) return null;
    const wantMax = rng() < 0.6;
    const order = picks.map((f, i) => ({ f, v: vals[i] as number })).sort((a, b) => a.v - b.v);
    const ans = (wantMax ? order[3] : order[0]) as { f: Frac; v: number };
    const allUnit = picks.every((f) => f[0] === 1);
    return choiceQuestion(seed, index, rng, {
        prompt: `Quelle fraction est la plus ${wantMax ? 'grande' : 'petite'} ?`,
        answer: fl(ans.f),
        distractors: picks.filter((f) => f !== ans.f).map(fl),
        hashKey: order.map((o) => fl(o.f)).join('|'),
        explanation: allUnit
            ? `Plus on coupe en parts, plus chaque part est petite : ${order.map((o) => fl(o.f)).join(' < ')}`
            : `Sur un même gâteau : ${order.map((o) => fl(o.f)).join(' < ')}`,
    });
}

function fracOfQuantity(seed: string, index: number, rng: Rng, f: Frac, q: number): GeneratedQuestion | null {
    const unit = q / f[1];
    const res = unit * f[0];
    return numericQuestion(seed, index, rng, {
        prompt: `${fl(f)} de ${q} = ?`,
        answer: res,
        min: 1,
        extra: [unit, q - res, q / 2, f[0] * q, res + f[0]].filter((x) => Number.isInteger(x)),
        explanation: f[0] === 1 ? `${fl(f)} de ${q} = ${q} ÷ ${f[1]} = ${res}` : `${q} ÷ ${f[1]} = ${unit}, puis ${unit} × ${f[0]} = ${res}`,
    });
}

function fracRelation(seed: string, index: number, rng: Rng): GeneratedQuestion {
    const pairs: Array<[Frac, Frac]> = [
        [[2, 4], [3, 6]],
        [[1, 2], [3, 6]],
        [[2, 3], [4, 6]],
        [[3, 5], [2, 3]],
        [[3, 4], [2, 3]],
        [[2, 5], [1, 2]],
        [[5, 6], [3, 4]],
        [[3, 8], [1, 2]],
        [[4, 8], [1, 2]],
        [[2, 6], [1, 3]],
    ];
    const [a0, b0] = choose(rng, pairs);
    const [a, b] = rng() < 0.5 ? [a0, b0] : [b0, a0];
    const sign = cmpSign(a[0] * b[1], b[0] * a[1]);
    const den = (a[1] * b[1]) / gcd(a[1], b[1]);
    const na = (a[0] * den) / a[1];
    const nb = (b[0] * den) / b[1];
    const conv = [
        [fl(a), na],
        [fl(b), nb],
    ].filter(([f, n]) => f !== `${n}/${den}`);
    // Une fraction déjà écrite avec ${den} parts n’est pas répétée (« 1/2 = 3/6 et 3/6 »).
    const expl =
        conv.length === 2
            ? `Avec ${den} parts : ${conv.map(([f, n]) => `${f} = ${n}/${den}`).join(' et ')}`
            : `On écrit ${conv.map(([f, n]) => `${f} = ${n}/${den}`).join('')}, puis on compare les numérateurs`;
    return relationQuestion(seed, index, rng, fl(a), fl(b), sign, expl);
}

function fracLevel(seed: string, index: number, rng: Rng, level: number): GeneratedQuestion | null {
    switch (level) {
        case 1: {
            const r = rint(rng, 0, 2);
            if (r === 0) return readImage(seed, index, rng, [1, 2]);
            if (r === 1) {
                return choiceQuestion(seed, index, rng, {
                    prompt: 'Comment écrit-on « la moitié » ?',
                    answer: '1/2',
                    distractors: ['2/1', '1/3', '1/4', '2/2'],
                    explanation: 'La moitié, c’est 1 part sur 2 parts égales : 1/2',
                    shuffleDistractors: true,
                });
            }
            const style = rng() < 0.5 ? 'pie' : 'bar';
            return numericQuestion(seed, index, rng, {
                prompt: `En combien de parts égales est coupé${style === 'pie' ? ' le disque' : 'e la barre'} ?`,
                answer: 2,
                min: 1,
                max: 6,
                asset: { type: 'fraction', parts: 2, filled: 1, style },
                explanation: 'Il y a 2 parts égales : chacune est une moitié',
            });
        }
        case 2: {
            const f: Frac = [1, choose(rng, [3, 4])];
            return rng() < 0.7 ? readImage(seed, index, rng, f) : writeWords(seed, index, rng, f, [[1, 2], [1, 3], [1, 4]]);
        }
        case 3:
            return readImage(seed, index, rng, choose(rng, [[2, 4], [3, 4], [2, 3], [1, 4], [1, 3]] as Frac[]));
        case 4: {
            const d = choose(rng, [2, 3, 4]);
            const f: Frac = [rint(rng, 1, d), d];
            return writeWords(seed, index, rng, f, [[1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [2, 2], [4, 4]]);
        }
        case 5:
            return equivalence(seed, index, rng, EQUIV_FAMILIES.halves);
        case 6:
            return fracExtreme(seed, index, rng, range(2, 8).map((d) => [1, d] as Frac));
        case 7: {
            const d = rint(rng, 5, 8);
            const f: Frac = d === 5 ? [rint(rng, 1, 5), 5] : [1, d];
            return rng() < 0.75 ? readImage(seed, index, rng, f) : writeWords(seed, index, rng, f, [[1, 5], [1, 6], [1, 7], [1, 8], [2, 5]]);
        }
        case 8:
            return equivalence(seed, index, rng, EQUIV_FAMILIES.basic);
        case 9:
            return fracExtreme(seed, index, rng, [[2, 3], [3, 4], [1, 2], [3, 5], [2, 5], [4, 5], [5, 6], [3, 8], [5, 8], [1, 3], [1, 4]]);
        case 10: {
            const d = choose(rng, [2, 3, 4]);
            return fracOfQuantity(seed, index, rng, [1, d], d * rint(rng, 2, 10));
        }
        case 11: {
            const d = choose(rng, [2, 4, 5, 10]);
            const maxK = Math.floor(100 / d);
            return fracOfQuantity(seed, index, rng, [1, d], d * rint(rng, Math.max(3, Math.ceil(20 / d)), maxK));
        }
        case 12: {
            const f = choose(rng, [[3, 4], [2, 3], [2, 5], [3, 5], [3, 10]] as Frac[]);
            return fracOfQuantity(seed, index, rng, f, f[1] * rint(rng, 2, 10));
        }
        case 13: {
            const d = choose(rng, [3, 4, 5, 6, 8, 10]);
            const a = rint(rng, 1, d - 1);
            const b = rint(rng, 1, d - a);
            const s: Frac = [a + b, d];
            return choiceQuestion(seed, index, rng, {
                prompt: `${a}/${d} + ${b}/${d} = ?`,
                answer: fl(s),
                distractors: fracDistractors(s, shuffle(rng, [[a + b, 2 * d], [a + b + 1, d], [a + b - 1, d], [a * b, d], [a + b, d + 1]] as Frac[])),
                explanation: `Même dénominateur : on ajoute les numérateurs, ${a} + ${b} = ${a + b}, donc ${fl(s)}`,
            });
        }
        case 14:
            return equivalence(seed, index, rng, EQUIV_FAMILIES.advanced);
        default:
            return rng() < 0.4 ? fracRelation(seed, index, rng) : fracLevel(seed, index, rng, choose(rng, [8, 9, 12, 13, 14]));
    }
}

export function generateFrac(level: number, seed: string): GeneratedQuestion[] {
    return generateUnique(seed, (rng, index) => fracLevel(seed, index, rng, level));
}

// ---------------------------------------------------------------------------------------------------------------
// DECI — nombres décimaux (valeurs en dixièmes / centièmes entiers)
// ---------------------------------------------------------------------------------------------------------------

/** Distracteurs décimaux en centièmes, valeur ≠ réponse, sans doublon. */
function hundredthsChoices(ans: number, cands: number[]): string[] {
    const out: string[] = [];
    for (const c of cands) {
        if (!Number.isInteger(c) || c < 0 || c === ans) continue;
        const l = fmtHundredths(c);
        if (!out.includes(l)) out.push(l);
    }
    return out;
}

function deciLevel(seed: string, index: number, rng: Rng, level: number): GeneratedQuestion | null {
    switch (level) {
        case 1: {
            const k = rint(rng, 1, 9);
            const ans = k * 10;
            return choiceQuestion(seed, index, rng, {
                prompt: 'La barre vaut 1. Quel nombre correspond à la partie coloriée ?',
                answer: fmtHundredths(ans),
                distractors: hundredthsChoices(ans, shuffle(rng, [100 - ans, k * 100, k, 100 + ans, ans + 10, ans - 10])),
                asset: { type: 'fraction', parts: 10, filled: k, style: 'bar' },
                explanation: `${k} part${k > 1 ? 's' : ''} sur 10 = ${k} dixième${k > 1 ? 's' : ''} = ${fmtTenths(k)}`,
            });
        }
        case 2: {
            const k = rint(rng, 1, 9);
            if (rng() < 0.5) {
                return choiceQuestion(seed, index, rng, {
                    prompt: `Comment écrit-on « zéro virgule ${NUM_WORDS[k]} » ?`,
                    answer: fmtTenths(k),
                    distractors: hundredthsChoices(k * 10, shuffle(rng, [k * 100, k, k * 1000, 100 + k * 10, (10 - k) * 10])),
                    explanation: `Zéro virgule ${NUM_WORDS[k]} s’écrit ${fmtTenths(k)} : ${k} dixième${k > 1 ? 's' : ''}`,
                });
            }
            return choiceQuestion(seed, index, rng, {
                prompt: `Comment écrit-on « ${NUM_WORDS[k]} dixième${k > 1 ? 's' : ''} » ?`,
                answer: fmtTenths(k),
                distractors: hundredthsChoices(k * 10, shuffle(rng, [k * 100, k, k * 1000, (k + 1) * 10, 10 * k + 100])),
                explanation: `${k} dixième${k > 1 ? 's' : ''} = ${fmtTenths(k)}`,
            });
        }
        case 3:
            return extremeQuestion(seed, index, rng, shuffle(rng, range(1, 9)).slice(0, 4), fmtTenths, rng() < 0.6);
        case 4: {
            const v = choose(rng, range(11, 25).filter((x) => x % 10 !== 0));
            const k = Math.floor(v / 10);
            if (rng() < 0.5) {
                const lab = (x: number) => `${x} et ${x + 1}`;
                return choiceQuestion(seed, index, rng, {
                    prompt: `${fmtTenths(v)} se trouve entre :`,
                    answer: lab(k),
                    distractors: [k - 1, k + 1, k + 2].filter((x) => x >= 0).map(lab).concat([`${v % 10} et ${(v % 10) + 1}`]),
                    shuffleDistractors: true,
                    explanation: `${k} < ${fmtTenths(v)} < ${k + 1}`,
                });
            }
            const asset: QuestionAsset = { type: 'numberline', min: k, max: k + 1, marks: [v / 10] };
            return choiceQuestion(seed, index, rng, {
                prompt: 'Quel nombre est repéré sur la droite graduée ?',
                answer: fmtTenths(v),
                distractors: hundredthsChoices(v * 10, shuffle(rng, [(k * 10 + 10 - (v % 10)) * 10, k * 100 + (v % 10), (v % 10) * 10, v * 100, v * 10 + 10, v * 10 - 10])),
                asset,
                explanation: `La droite va de ${k} à ${k + 1} en dixièmes : le point est à ${fmtTenths(v)}`,
            });
        }
        case 5: {
            const a = rint(rng, 1, 25);
            const b = rint(rng, 1, 9);
            if (a + b > 30 || (a % 10) + b >= 10) return null;
            return numericQuestion(seed, index, rng, {
                prompt: `${fmtTenths(a)} + ${fmtTenths(b)} = ?`,
                answer: a + b,
                fmt: fmtTenths,
                min: 1,
                extra: [a + b + 10, a * 10 + b, (a + b) * 10],
                offsets: [1, -1, 2, -2, 10],
                explanation: `${dix(a)} + ${dix(b)} = ${dix(a + b)} = ${fmtTenths(a + b)}`,
            });
        }
        case 6:
            return extremeQuestion(seed, index, rng, decimalTraps(rng).filter((v) => v < 1000), fmtHundredths, rng() < 0.7);
        case 7: {
            const a = rint(rng, 5, 30);
            const b = rint(rng, 1, 9);
            if (b >= a || a === 2 * b || a % 10 < b) return null;
            return numericQuestion(seed, index, rng, {
                prompt: `${fmtTenths(a)} − ${fmtTenths(b)} = ?`,
                answer: a - b,
                fmt: fmtTenths,
                min: 1,
                extra: [a + b, a - b + 10, a - b - 10],
                offsets: [1, -1, 2, -2],
                explanation: `${dix(a)} − ${dix(b)} = ${dix(a - b)} = ${fmtTenths(a - b)}`,
            });
        }
        case 8: {
            const u = rint(rng, 1, 9);
            const c = choose(rng, range(11, 99).filter((x) => x % 10 !== 0 && Math.floor(x / 10) !== x % 10 && Math.floor(x / 10) !== u && x % 10 !== u));
            const v = u * 100 + c;
            if (rng() < 0.5) {
                return choiceQuestion(seed, index, rng, {
                    prompt: `Comment écrit-on ${u} unité${u > 1 ? 's' : ''} et ${c} centièmes ?`,
                    answer: fmtHundredths(v),
                    // 1,025 (centièmes lus millièmes), 12,5 (virgule décalée), 125, 1,52 (chiffres inversés).
                    distractors: [`${u},0${c}`, fmtUnits(v, 1), `${u}${c}`, fmtHundredths(u * 100 + Number(String(c).split('').reverse().join('')))],
                    shuffleDistractors: true,
                    explanation: `${u} unité${u > 1 ? 's' : ''} et ${c} centièmes = ${fmtHundredths(v)}`,
                });
            }
            const place = rng() < 0.5;
            const d10 = Math.floor(c / 10);
            const d100 = c % 10;
            return numericQuestion(seed, index, rng, {
                prompt: `Dans ${fmtHundredths(v)}, quel est le chiffre des ${place ? 'dixièmes' : 'centièmes'} ?`,
                answer: place ? d10 : d100,
                min: 0,
                max: 9,
                extra: [place ? d100 : d10, u],
                explanation: `${fmtHundredths(v)} : ${u} unité${u > 1 ? 's' : ''}, ${d10} dixième${d10 > 1 ? 's' : ''}, ${d100} centième${d100 > 1 ? 's' : ''}`,
            });
        }
        case 9:
            return extremeQuestion(seed, index, rng, decimalTraps(rng), fmtHundredths, rng() < 0.6);
        case 10: {
            const a = rint(rng, 101, 499);
            const b = rng() < 0.5 ? (Math.ceil(a / 100) * 100 - a) + 100 * rint(rng, 0, 2) : rint(rng, 11, 199);
            if (a % 10 === 0 || b % 10 === 0 || b <= 0) return null;
            const s = a + b;
            return choiceQuestion(seed, index, rng, {
                prompt: `${fmtHundredths(a)} + ${fmtHundredths(b)} = ?`,
                answer: fmtHundredths(s),
                distractors: hundredthsChoices(s, shuffle(rng, [s + 1, s - 1, s + 10, s - 10, s + 100, s - 100, Math.floor(s / 10)])),
                explanation: `${fmtHundredths(a)} + ${fmtHundredths(b)} = ${fmtHundredths(s)} (unités, dixièmes et centièmes bien alignés)`,
            });
        }
        case 11: {
            const tenths = rng() < 0.4;
            const target = tenths ? 10 : 100;
            const n = tenths ? choose(rng, [1, 2, 3, 4, 6, 7, 8, 9]) : choose(rng, range(11, 89).filter((x) => x % 10 !== 0 && x !== 50));
            const ans = target - n;
            const fmt = tenths ? fmtTenths : fmtHundredths;
            const err = tenths ? [] : [Number(`${10 - Math.floor(n / 10)}${10 - (n % 10)}`.slice(-2))];
            return choiceQuestion(seed, index, rng, {
                prompt: `${fmt(n)} + ? = 1`,
                answer: fmt(ans),
                distractors: [...new Set(shuffle(rng, [...err, ans + (tenths ? 1 : 10), ans - (tenths ? 1 : 10), tenths ? ans + 2 : ans + 1, target + ans]).filter((x) => x > 0 && x !== ans).map(fmt))],
                explanation: `${fmt(n)} + ${fmt(ans)} = 1`,
            });
        }
        case 12: {
            const times = rng() < 0.5;
            const x = times ? choose(rng, range(11, 99).filter((v) => v % 10 !== 0)) * 10 : choose(rng, range(11, 99).filter((v) => v % 10 !== 0)) * 100;
            const ans = times ? x * 10 : x / 10;
            const cands = [times ? x / 10 : x * 10, ans * 10, ans / 10, x + 1000, ans + 1].filter((v) => Number.isInteger(v));
            return choiceQuestion(seed, index, rng, {
                prompt: `${fmtHundredths(x)} ${times ? '×' : '÷'} 10 = ?`,
                answer: fmtHundredths(ans),
                distractors: hundredthsChoices(ans, shuffle(rng, cands)),
                explanation: times
                    ? `× 10 : chaque chiffre prend 10 fois plus de valeur, ${fmtHundredths(x)} devient ${fmtHundredths(ans)}`
                    : `÷ 10 : chaque chiffre prend 10 fois moins de valeur, ${fmtHundredths(x)} devient ${fmtHundredths(ans)}`,
            });
        }
        case 13: {
            const a = choose(rng, range(11, 59).filter((x) => x % 10 !== 0)) * 10; // dixièmes
            const b = choose(rng, range(101, 299).filter((x) => x % 10 !== 0)); // centièmes
            const s = a + b;
            const misaligned = Math.floor(a / 100) * 100 + (a % 100) / 10 + b; // 2,5 lu 2,05
            return choiceQuestion(seed, index, rng, {
                prompt: `${fmtHundredths(a)} + ${fmtHundredths(b)} = ?`,
                answer: fmtHundredths(s),
                distractors: hundredthsChoices(s, shuffle(rng, [misaligned, s + 10, s - 10, s + 100, s - 1, s + 1])),
                explanation: `${fmtHundredths(a)} = ${fmtUnits(a, 2, true)} ; ${fmtUnits(a, 2, true)} + ${fmtHundredths(b)} = ${fmtHundredths(s)}`,
            });
        }
        case 14: {
            const vals = decimalTraps(rng).slice(0, 4);
            if (vals.length < 4) return null;
            const asc = rng() < 0.6;
            const sorted = [...vals].sort((x, y) => (asc ? x - y : y - x));
            return orderQuestion(seed, index, rng, vals.map((v) => ({ label: fmtHundredths(v), value: v })), asc, sorted.map(fmtHundredths).join(asc ? ' < ' : ' > '));
        }
        default: {
            const money = rng() < 0.6;
            const a = money ? rint(rng, 11, 99) * 10 : rint(rng, 11, 49) * 5;
            const b = money ? rint(rng, 11, 49) * 10 : rint(rng, 5, 30) * 5;
            const add = rng() < 0.6 || b >= a;
            const r = add ? a + b : a - b;
            const fmt = money ? fmtEuro : (u: number) => `${fmtHundredths(u)}${NBSP}m`;
            const step = money ? 10 : 5;
            return numericQuestion(seed, index, rng, {
                prompt: `${fmt(a)} ${add ? '+' : '−'} ${fmt(b)} = ?`,
                answer: r,
                fmt,
                step,
                min: step,
                offsets: [1, -1, 10, -10, 2, -2],
                extra: [add ? r + 100 : r - 100],
                explanation: `${fmt(a)} ${add ? '+' : '−'} ${fmt(b)} = ${fmt(r)}`,
            });
        }
    }
}

export function generateDeci(level: number, seed: string): GeneratedQuestion[] {
    return generateUnique(seed, (rng, index) => deciLevel(seed, index, rng, level));
}

// ---------------------------------------------------------------------------------------------------------------
// POURC — pourcentages
// ---------------------------------------------------------------------------------------------------------------

export function explainPct(p: number, n: number): string {
    const r = (p * n) / 100;
    const R = fmtUnits(Math.round(r * 100), 2);
    if (p === 50) return `${p} % de ${n}, c’est la moitié de ${n} : ${R}`;
    if (p === 25) return `${p} % de ${n}, c’est le quart : ${n} ÷ 4 = ${R}`;
    if (p === 75) return `25 % de ${n} = ${n / 4}, donc 75 % = 3 × ${n / 4} = ${R}`;
    if (p === 10) return `${p} % de ${n} = ${n} ÷ 10 = ${R}`;
    if (p === 1) return `1 % de ${n} = ${n} ÷ 100 = ${R}`;
    if (p === 5) return `10 % de ${n} = ${n / 10}, et 5 % c’est la moitié : ${R}`;
    if (p % 10 === 0) return `10 % de ${n} = ${n / 10}, donc ${p} % = ${p / 10} × ${n / 10} = ${R}`;
    return `10 % de ${n} = ${n / 10}, 5 % = ${n / 20}, donc ${p} % = ${R}`.replace(/\./g, ',');
}

function pctOf(seed: string, index: number, rng: Rng, p: number, n: number): GeneratedQuestion | null {
    const r = (p * n) / 100;
    if (!Number.isInteger(r)) return null;
    return numericQuestion(seed, index, rng, {
        prompt: `${fmtPct(p)} de ${n} = ?`,
        answer: r,
        min: 1,
        extra: [n - r, p, n / 2, (n * p) / 10, n / 10].filter((x) => Number.isInteger(x) && x !== r),
        explanation: explainPct(p, n),
    });
}

function pctImage(seed: string, index: number, rng: Rng, parts: number, filled: number): GeneratedQuestion | null {
    const p = (100 * filled) / parts;
    const style = parts === 10 ? 'bar' : rng() < 0.5 ? 'pie' : 'bar';
    return choiceQuestion(seed, index, rng, {
        prompt: `Quel pourcentage ${style === 'pie' ? 'du disque' : 'de la barre'} est colorié ?`,
        answer: fmtPct(p),
        distractors: shuffle(rng, [10, 20, 25, 50, 75, 100, filled, parts].filter((x) => x !== p)).map(fmtPct),
        asset: { type: 'fraction', parts, filled, style },
        explanation: `${filled} part${filled > 1 ? 's' : ''} sur ${parts} = ${fmtPct(p)}`,
    });
}

const PCT_FRAC: Array<[number, Frac]> = [
    [50, [1, 2]],
    [25, [1, 4]],
    [75, [3, 4]],
    [10, [1, 10]],
    [20, [1, 5]],
];

function pourcLevel(seed: string, index: number, rng: Rng, level: number): GeneratedQuestion | null {
    switch (level) {
        case 1: {
            const [parts, filled] = choose(rng, [[2, 1], [4, 2], [6, 3], [8, 4], [10, 5], [2, 2], [4, 4]] as Array<[number, number]>);
            return pctImage(seed, index, rng, parts, filled);
        }
        case 2:
            return pctOf(seed, index, rng, 50, 2 * rint(rng, 2, 10));
        case 3: {
            const [parts, filled] = choose(rng, [[4, 1], [8, 2], [4, 2], [4, 1], [8, 2]] as Array<[number, number]>);
            if (rng() < 0.25) {
                return choiceQuestion(seed, index, rng, {
                    prompt: '25 %, c’est :',
                    answer: 'le quart',
                    distractors: ['la moitié', 'le tiers', 'le tout', 'les trois quarts'],
                    shuffleDistractors: true,
                    explanation: '25 % = 25 sur 100 = 1/4 : le quart',
                });
            }
            return pctImage(seed, index, rng, parts, filled);
        }
        case 4:
            return pctOf(seed, index, rng, 25, 4 * rint(rng, 2, 10));
        case 5:
            return rng() < 0.3 ? pctImage(seed, index, rng, 10, rint(rng, 1, 3)) : pctOf(seed, index, rng, 10, 10 * rint(rng, 2, 10));
        case 6:
            return pctOf(seed, index, rng, choose(rng, [10, 20, 30]), 10 * rint(rng, 2, 10));
        case 7: {
            const p = choose(rng, [50, 25, 10]);
            const n = p === 50 ? 2 * rint(rng, 5, 50) : p === 25 ? 4 * rint(rng, 3, 25) : 10 * rint(rng, 2, 20);
            return pctOf(seed, index, rng, p, n);
        }
        case 8: {
            const [p, f] = choose(rng, PCT_FRAC);
            const others = PCT_FRAC.filter(([q]) => q !== p);
            if (rng() < 0.5) {
                return choiceQuestion(seed, index, rng, {
                    prompt: `${fmtPct(p)} vaut la même chose que :`,
                    answer: fl(f),
                    distractors: fracDistractors(f, shuffle(rng, [...others.map(([, g]) => g), [f[1], f[0]], [1, 3]])),
                    explanation: `${fmtPct(p)} = ${p}/100 = ${fl(f)}`,
                });
            }
            return choiceQuestion(seed, index, rng, {
                prompt: `${fl(f)} = combien de pour cent ?`,
                answer: fmtPct(p),
                distractors: shuffle(rng, [...others.map(([q]) => q), f[1], f[0] * 10, 30]).filter((q) => q !== p).map(fmtPct),
                explanation: `${fl(f)} = ${p}/100 = ${fmtPct(p)}`,
            });
        }
        case 9:
            return pctOf(seed, index, rng, 75, 4 * rint(rng, 2, 10));
        case 10:
            return rng() < 0.5 ? pctOf(seed, index, rng, 5, 20 * rint(rng, 1, 10)) : pctOf(seed, index, rng, 1, 100 * rint(rng, 2, 9));
        case 11:
            return pctOf(seed, index, rng, choose(rng, [20, 30, 40, 60]), 10 * rint(rng, 2, 20));
        case 12: {
            const p = choose(rng, [50, 25, 10, 20]);
            const item = choose(rng, ['Un ballon', 'Un livre', 'Un jeu', 'Un sac', 'Une montre', 'Une robe', 'Un pantalon']);
            if (rng() < 0.5) {
                // Francs CFA : prix en milliers (2 000 à 20 000 F), remise en centaines de francs.
                const price = 1000 * rint(rng, 2, 20);
                const off = (price * p) / 100;
                return numericQuestion(seed, index, rng, {
                    prompt: `${item} coûte ${fmtFcfa(price)}. Il y a une remise de ${fmtPct(p)}. Quel est le nouveau prix ?`,
                    answer: price - off,
                    fmt: fmtFcfa,
                    step: 50,
                    min: 50,
                    extra: [off, price - off / 2, price + off],
                    explanation: `Remise : ${fmtPct(p)} de ${fmtFcfa(price)} = ${fmtFcfa(off)}, puis ${fmtInt(price)} − ${fmtInt(off)} = ${fmtFcfa(price - off)}`,
                });
            }
            const mult = p === 50 ? 2 : p === 25 ? 4 : p === 20 ? 5 : 10;
            const price = mult * rint(rng, Math.ceil(10 / mult), Math.floor(100 / mult));
            const off = (price * p) / 100;
            return numericQuestion(seed, index, rng, {
                prompt: `${item} coûte ${price} €. Il y a une remise de ${fmtPct(p)}. Quel est le nouveau prix ?`.replace(/ €/g, `${NBSP}€`),
                answer: price - off,
                fmt: (x) => `${fmtInt(x)}${NBSP}€`,
                min: 1,
                extra: [off, price - p, price + off],
                explanation: `Remise : ${fmtPct(p)} de ${price} € = ${off} €, puis ${price} − ${off} = ${price - off} €`.replace(/ €/g, `${NBSP}€`),
            });
        }
        case 13:
            return pctOf(seed, index, rng, choose(rng, [15, 35, 45]), 20 * rint(rng, 1, 10));
        case 14: {
            const p = choose(rng, [10, 20, 25, 30, 40, 50, 60, 75, 80, 5]);
            if (rng() < 0.5) {
                return choiceQuestion(seed, index, rng, {
                    prompt: `${fmtHundredths(p)} = combien de pour cent ?`,
                    answer: fmtPct(p),
                    distractors: [...new Set(shuffle(rng, [p / 10, p * 10, p + 10, p - 5].filter((x) => x > 0 && x !== p)).map((x) => fmtPct(Math.round(x * 10) / 10).replace('.', ',')))],
                    explanation: `${fmtHundredths(p)} = ${p}/100 = ${fmtPct(p)}`,
                });
            }
            return choiceQuestion(seed, index, rng, {
                prompt: `${fmtPct(p)} = ?`,
                answer: fmtHundredths(p),
                distractors: hundredthsChoices(p, shuffle(rng, [p * 100, p * 10, p / 10, p + 10].filter((x) => Number.isInteger(x)))),
                explanation: `${fmtPct(p)} = ${p}/100 = ${fmtHundredths(p)}`,
            });
        }
        default: {
            if (rng() < 0.6) return pourcLevel(seed, index, rng, choose(rng, [8, 11, 12, 13, 14]));
            const a = choose(rng, [10, 20, 30, 40, 60]);
            const b = choose(rng, [20, 40, 50, 60, 80].filter((x) => x !== a));
            const v = (a * b) / 100;
            const cands = [`${fmtPct(a)} de ${a}`, `${fmtPct(b)} de ${b}`, `${fmtPct(a / 10)} de ${b}`, `${fmtPct(a)} de ${b / 10}`, `${fmtPct(b)} de ${a / 2}`];
            const vals = [(a * a) / 100, (b * b) / 100, (a * b) / 1000, (a * b) / 1000, (a * b) / 200];
            return choiceQuestion(seed, index, rng, {
                prompt: `Quel calcul donne le même résultat que ${fmtPct(a)} de ${b} ?`,
                answer: `${fmtPct(b)} de ${a}`,
                distractors: shuffle(rng, cands.filter((_, i) => vals[i] !== v)),
                explanation: `${fmtPct(a)} de ${b} = ${fmtUnits(v * 10, 1)} et ${fmtPct(b)} de ${a} = ${fmtUnits(v * 10, 1)} : on peut échanger`,
            });
        }
    }
}

export function generatePourc(level: number, seed: string): GeneratedQuestion[] {
    return generateUnique(seed, (rng, index) => pourcLevel(seed, index, rng, level));
}
