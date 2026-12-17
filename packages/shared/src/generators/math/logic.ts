/**
 * Logique : SUITE, PROB (06b-§D).
 * - SUITE : moitié nombres, moitié motifs (L3, L6, L13 → asset `pattern`, propositions emoji).
 *   Alternance L10 : 5 termes affichés, la réponse suit exactement la règle (corrige l'ancien `s + 2a − 2b + a`).
 * - PROB : 1 opération L1-10, 2 opérations L11-15, données inutiles L15. Énoncés ≤ 140 caractères, prénoms
 *   variés ; un pronom (il/elle) seulement quand il suit le prénom choisi. Prix en euros ou en francs CFA (graine).
 */
import type { GeneratedQuestion } from '../../types/index.js';
import { generateUnique } from '../common.js';
import type { Rng } from '../rng.js';
import { shuffle } from '../rng.js';
import { choiceQuestion, numericQuestion } from './build.js';
import { choose, fmtClockMinutes, fmtEuro, fmtFcfa, fmtInt, NBSP, rint } from './format.js';

/** « de billes », « d’oranges » (élision devant une voyelle). */
const de = (w: string) => (/^[aeiouyéèêh]/i.test(w) ? `d’${w}` : `de ${w}`);

// ---------------------------------------------------------------------------------------------------------------
// SUITE
// ---------------------------------------------------------------------------------------------------------------

const PALETTE = ['🔴', '🔵', '🟢', '🟡', '🟣', '🟠', '⭐', '🔺', '❤️', '🟦'];
const CIRCLES = ['🔴', '🔵', '🟢', '🟡', '🟣', '🟠'];
const SQUARES = ['🟥', '🟦', '🟩', '🟨', '🟪', '🟧'];

function numericSuite(seed: string, index: number, rng: Rng, seq: number[], answer: number, explanation: string, extra: number[] = []) {
    const last = seq[seq.length - 1] as number;
    const step = answer - last;
    return numericQuestion(seed, index, rng, {
        prompt: `Que vient après ? ${seq.map(fmtInt).join(', ')}, ?`,
        answer,
        min: 0,
        extra: [answer + step, last + 1, answer + 1, answer - 1, ...extra],
        explanation,
    });
}

function patternQuestion(seed: string, index: number, rng: Rng, motif: string[], shown: number, palette: string[], explanation: string, extraWrong: string[] = []) {
    const items = Array.from({ length: shown }, (_, i) => motif[i % motif.length] as string);
    const answer = motif[shown % motif.length] as string;
    const others = shuffle(rng, [...extraWrong, ...motif.filter((m) => m !== answer), ...shuffle(rng, palette.filter((p) => !motif.includes(p)))]);
    return choiceQuestion(seed, index, rng, {
        prompt: 'Quel symbole remplace le « ? » ?',
        answer,
        distractors: [...new Set(others)],
        asset: { type: 'pattern', items: [...items, '?'] },
        optionsKind: 'emoji',
        explanation,
    });
}

function suiteLevel(seed: string, index: number, rng: Rng, level: number): GeneratedQuestion | null {
    const arith = (start: number, step: number, n = 3) => Array.from({ length: n }, (_, i) => start + i * step);
    const add = (step: number) => (step > 0 ? `On ajoute ${step} à chaque fois` : `On enlève ${-step} à chaque fois`);
    switch (level) {
        case 1: {
            const s = rint(rng, 1, 20);
            const seq = arith(s, 1, rint(rng, 3, 4));
            const a = (seq[seq.length - 1] as number) + 1;
            return numericSuite(seed, index, rng, seq, a, `${add(1)} : ${a - 1} + 1 = ${a}`);
        }
        case 2:
        case 5:
        case 9: {
            const step = level === 2 ? 2 : level === 5 ? choose(rng, [5, 10]) : choose(rng, [3, 4]);
            const s = level === 5 && rng() < 0.5 ? step * rint(rng, 1, 6) : rint(rng, 0, 20);
            const seq = arith(s, step, rint(rng, 3, 4));
            const last = seq[seq.length - 1] as number;
            return numericSuite(seed, index, rng, seq, last + step, `${add(step)} : ${last} + ${step} = ${last + step}`);
        }
        case 3: {
            const [a, b] = shuffle(rng, PALETTE).slice(0, 2) as [string, string];
            return patternQuestion(seed, index, rng, [a, b], rint(rng, 4, 7), PALETTE, `Le motif ${a} ${b} se répète`);
        }
        case 4:
        case 8: {
            const step = level === 4 ? 1 : choose(rng, [2, 5]);
            const n = rint(rng, 3, 4);
            const s = rint(rng, step * n + 1, step === 5 ? 60 : 30);
            const seq = arith(s, -step, n);
            const last = seq[seq.length - 1] as number;
            return numericSuite(seed, index, rng, seq, last - step, `${add(-step)} : ${last} − ${step} = ${last - step}`, [last + step]);
        }
        case 6: {
            const motif = rng() < 0.6 ? (shuffle(rng, PALETTE).slice(0, 3) as string[]) : (([a, b]) => (rng() < 0.5 ? [a, a, b] : [a, b, b]))(shuffle(rng, PALETTE).slice(0, 2) as [string, string]);
            return patternQuestion(seed, index, rng, motif, rint(rng, 5, 8), PALETTE, `Le motif ${motif.join(' ')} se répète`);
        }
        case 7: {
            const s = rint(rng, 1, 6);
            const n = s <= 4 ? 4 : 3;
            const seq = Array.from({ length: n }, (_, i) => s * 2 ** i);
            const last = seq[n - 1] as number;
            return numericSuite(seed, index, rng, seq, last * 2, `On multiplie par 2 : ${last} × 2 = ${last * 2}`, [last + (last - (seq[n - 2] as number))]);
        }
        case 10: {
            const s = rint(rng, 1, 12);
            const a = rint(rng, 2, 5);
            const b = rint(rng, 1, a - 1);
            const seq = [s, s + a, s + a - b, s + 2 * a - b, s + 2 * a - 2 * b];
            const last = seq[4] as number;
            const ans = last + a;
            return numericSuite(seed, index, rng, seq, ans, `On fait +${a} puis −${b} : ${last} + ${a} = ${ans}`, [last - b, last + a - b]);
        }
        case 11: {
            if (rng() < 0.5) {
                const s = rint(rng, 1, 3);
                const seq = [s, 3 * s, 9 * s];
                return numericSuite(seed, index, rng, seq, 27 * s, `On multiplie par 3 : ${9 * s} × 3 = ${27 * s}`, [9 * s + 6 * s, 18 * s]);
            }
            const m = choose(rng, [1, 3, 5, 7]);
            const k = rint(rng, 4, 5);
            const seq = [m * 2 ** k, m * 2 ** (k - 1), m * 2 ** (k - 2)];
            const last = seq[2] as number;
            return numericSuite(seed, index, rng, seq, last / 2, `On divise par 2 : ${last} ÷ 2 = ${last / 2}`, [last - 2, last / 4]);
        }
        case 12: {
            const n = rint(rng, 1, 6);
            const seq = [n * n, (n + 1) ** 2, (n + 2) ** 2];
            const ans = (n + 3) ** 2;
            return numericSuite(seed, index, rng, seq, ans, `Ce sont les carrés : ${n + 3} × ${n + 3} = ${ans}`, [(seq[2] as number) + (seq[2] as number) - (seq[1] as number), ans + 1]);
        }
        case 13: {
            // Deux attributs : forme (rond/carré, période 2) × couleur (période 3) → motif de 6.
            const cols = shuffle(rng, range6()).slice(0, 3);
            const startSquare = rng() < 0.5;
            const motif = Array.from({ length: 6 }, (_, i) => ((i % 2 === 0) !== startSquare ? CIRCLES : SQUARES)[cols[i % 3] as number] as string);
            const shown = rint(rng, 5, 8);
            const ansIdx = shown % 6;
            const answer = motif[ansIdx] as string;
            const isCircle = CIRCLES.includes(answer);
            const ci = (isCircle ? CIRCLES : SQUARES).indexOf(answer);
            const swapShape = (isCircle ? SQUARES : CIRCLES)[ci] as string;
            const wrongColor = (isCircle ? CIRCLES : SQUARES)[cols[(ansIdx + 1) % 3] as number] as string;
            return patternQuestion(seed, index, rng, motif, shown, [...CIRCLES, ...SQUARES], 'La forme alterne (rond, carré) et les couleurs tournent par 3', [swapShape, wrongColor]);
        }
        case 14: {
            const a = rint(rng, 1, 5);
            const b = rint(rng, a, 6);
            const seq = [a, b, a + b, a + 2 * b, 2 * a + 3 * b];
            const ans = 3 * a + 5 * b;
            return numericSuite(seed, index, rng, seq, ans, `Chaque nombre est la somme des deux précédents : ${a + 2 * b} + ${2 * a + 3 * b} = ${ans}`, [
                2 * (2 * a + 3 * b),
                2 * a + 3 * b + b,
            ]);
        }
        default: {
            if (rng() < 0.5) return suiteLevel(seed, index, rng, choose(rng, [9, 10, 11, 12, 14]));
            const step = rint(rng, 2, 5);
            const s = rint(rng, 1, 15);
            const seq = Array.from({ length: 5 }, (_, i) => s + i * step);
            const pos = rint(rng, 1, 3);
            const expected = seq[pos] as number;
            const wrong = expected + choose(rng, [-1, 1, 2, -2].filter((d) => Math.abs(d) < step));
            const shown = seq.map((v, i) => (i === pos ? wrong : v));
            return numericQuestion(seed, index, rng, {
                prompt: `Une erreur s’est glissée : ${shown.join(', ')}. Quel nombre devrait être à la place de l’erreur ?`,
                answer: expected,
                min: 0,
                extra: [wrong + step, expected + step, expected - step, wrong + 1],
                explanation: `${add(step)} : ${seq[pos - 1]} + ${step} = ${expected}, et pas ${wrong}`,
            });
        }
    }
}

function range6(): number[] {
    return [0, 1, 2, 3, 4, 5];
}

export function generateSuite(level: number, seed: string): GeneratedQuestion[] {
    return generateUnique(seed, (rng, index) => suiteLevel(seed, index, rng, level));
}

// ---------------------------------------------------------------------------------------------------------------
// PROB — petits problèmes
// ---------------------------------------------------------------------------------------------------------------

const NAMES = ['Awa', 'Koffi', 'Léa', 'Moussa', 'Fatou', 'Tom', 'Aya', 'Yao', 'Inès', 'Kouamé', 'Mariam', 'Hugo', 'Ama', 'Salif', 'Nina', 'Ibrahim'];
/** Prénoms féminins de NAMES (les autres sont masculins) : pronom « elle » / « il ». */
const FEMININE = new Set(['Awa', 'Léa', 'Fatou', 'Aya', 'Inès', 'Mariam', 'Ama', 'Nina']);
const pronoun = (name: string) => (FEMININE.has(name) ? 'elle' : 'il');
const OBJECTS = ['mangues', 'billes', 'bonbons', 'images', 'crayons', 'oranges', 'livres', 'ballons'];

interface ProbSpec {
    prompt: string;
    answer: number;
    extra: number[];
    explanation: string;
    fmt?: (n: number) => string;
    step?: number;
}

const fmtMC = (cm: number) => (cm % 100 === 0 ? `${cm / 100}${NBSP}m` : cm < 100 ? `${cm}${NBSP}cm` : `${Math.floor(cm / 100)}${NBSP}m ${cm % 100}${NBSP}cm`);
const eur = (n: number) => `${fmtInt(n)}${NBSP}€`;
/** Prix entiers : euros ou francs CFA (multiples de 25 F), choisis par la graine. */
interface Money {
    fmt: (n: number) => string;
}
const EURO: Money = { fmt: eur };
const CFA: Money = { fmt: fmtFcfa };

function probLevel(rng: Rng, level: number): ProbSpec | null {
    const [A, B] = shuffle(rng, NAMES) as [string, string];
    const obj = choose(rng, OBJECTS);
    switch (level) {
        case 1: {
            // a ≥ 2 : jamais « 1 crayons ».
            const a = rint(rng, 2, 5);
            const b = rint(rng, 1, 5);
            return { prompt: `${A} a ${a} ${obj}. ${B} lui en donne ${b}. Combien ${de(obj)} a ${A} maintenant ?`, answer: a + b, extra: [Math.abs(a - b), a + b + 1], explanation: `On ajoute : ${a} + ${b} = ${a + b}` };
        }
        case 2: {
            const a = rint(rng, 4, 9);
            const b = rint(rng, 1, a - 1);
            return { prompt: `${A} a ${a} ${obj} et en perd ${b}. Combien ${de(obj)} lui reste-t-il ?`, answer: a - b, extra: [a + b], explanation: `On enlève : ${a} − ${b} = ${a - b}` };
        }
        case 3: {
            const a = rint(rng, 10, 40);
            const b = rint(rng, 5, 30);
            return { prompt: `Dans un panier, il y a ${a} ${obj}. On en ajoute ${b}. Combien y en a-t-il en tout ?`, answer: a + b, extra: [a - b, a + b + 10, a + b - 10], explanation: `On ajoute : ${a} + ${b} = ${a + b}` };
        }
        case 4: {
            const a = rint(rng, 15, 50);
            const b = rint(rng, 5, a - 5);
            return { prompt: `${A} a ${a} ${obj} et en donne ${b} à ${B}. Combien ${de(obj)} garde ${A} ?`, answer: a - b, extra: [a + b, a - b + 10], explanation: `On enlève : ${a} − ${b} = ${a - b}` };
        }
        case 5: {
            const n = rint(rng, 2, 5);
            const k = rint(rng, 2, 6);
            return { prompt: `${A} achète ${n} paquets de ${k} ${obj}. Combien ${de(obj)} en tout ?`, answer: n * k, extra: [n + k, n * (k + 1)], explanation: `${n} paquets de ${k} : ${n} × ${k} = ${n * k}` };
        }
        case 6: {
            const n = rint(rng, 2, 5);
            const q = rint(rng, 2, 6);
            if (q === n) return null;
            return { prompt: `${A} partage ${n * q} ${obj} entre ${n} amis, autant pour chacun. Combien chaque ami en reçoit-il ?`, answer: q, extra: [n * q - n, n * q + n], explanation: `${n * q} ÷ ${n} = ${q} car ${n} × ${q} = ${n * q}` };
        }
        case 7: {
            const m = rint(rng, 1, 3);
            const c = 10 * rint(rng, 1, 9);
            if (rng() < 0.5) {
                return {
                    prompt: `Un ruban mesure ${m}${NBSP}m. On ajoute ${c}${NBSP}cm de ruban. Quelle longueur en tout ?`,
                    answer: m * 100 + c,
                    extra: [m * 100 + c / 10, (m + 1) * 100 + c, m * 100 + c + 10],
                    explanation: `${m} m + ${c} cm = ${fmtMC(m * 100 + c)}`,
                    fmt: fmtMC,
                    step: 10,
                };
            }
            const total = m * 100 + c + 100;
            return {
                prompt: `Une planche mesure ${fmtMC(total)}. On en coupe ${c}${NBSP}cm. Quelle longueur reste-t-il ?`,
                answer: total - c,
                extra: [total + c, total - c - 100, total - 2 * c],
                explanation: `${fmtMC(total)} − ${c} cm = ${fmtMC(total - c)}`,
                fmt: fmtMC,
                step: 10,
            };
        }
        case 8: {
            if (rng() < 0.5) {
                const a = 50 * rint(rng, 4, 12);
                const b = 25 * rint(rng, 4, 12);
                return {
                    prompt: `Un cahier coûte ${fmtFcfa(a)} et un stylo ${fmtFcfa(b)}. Combien coûtent-ils ensemble ?`,
                    answer: a + b,
                    extra: [a + b + 100, a + b - 50, Math.abs(a - b)],
                    explanation: `${fmtFcfa(a)} + ${fmtFcfa(b)} = ${fmtFcfa(a + b)}`,
                    fmt: fmtFcfa,
                    step: 25,
                };
            }
            const a = 100 * rint(rng, 1, 5);
            const b = 50 * rint(rng, 1, 9);
            if (b % 100 === 0) return null;
            return {
                prompt: `Un cahier coûte ${fmtEuro(a)} et un stylo ${fmtEuro(b)}. Combien coûtent-ils ensemble ?`,
                answer: a + b,
                extra: [a + b + 100, a + b - 50, Math.abs(a - b)],
                explanation: `${fmtEuro(a)} + ${fmtEuro(b)} = ${fmtEuro(a + b)}`,
                fmt: fmtEuro,
                step: 10,
            };
        }
        case 9: {
            const start = rint(rng, 7, 16) * 60 + choose(rng, [0, 15, 30]);
            const d = choose(rng, [15, 20, 30, 45]);
            return {
                prompt: `${A} part à ${fmtClockMinutes(start)}. Le trajet dure ${d}${NBSP}min. À quelle heure arrive-t-${pronoun(A)} ?`,
                answer: start + d,
                extra: [start - d, start + d + 60, start + d + 10],
                explanation: `${fmtClockMinutes(start)} + ${d} min = ${fmtClockMinutes(start + d)}`,
                fmt: fmtClockMinutes,
                step: 5,
            };
        }
        case 10: {
            if (rng() < 0.5) {
                const a = rint(rng, 20, 90);
                const b = rint(rng, 10, 60);
                return { prompt: `Un car transporte ${a} passagers. ${b} autres montent. Combien de passagers en tout ?`, answer: a + b, extra: [a - b, a + b + 10], explanation: `${a} + ${b} = ${a + b}` };
            }
            const a = rint(rng, 120, 500);
            const b = rint(rng, 20, 110);
            return { prompt: `Une bibliothèque a ${a} livres. On en prête ${b}. Combien de livres restent ?`, answer: a - b, extra: [a + b, a - b - 10, a - b + 100], explanation: `${a} − ${b} = ${a - b}` };
        }
        case 11: {
            if (rng() < 0.5) {
                const [x, y, z] = [500 * rint(rng, 2, 9), 500 * rint(rng, 2, 9), 250 * rint(rng, 2, 9)];
                return {
                    prompt: `${A} achète un livre à ${fmtFcfa(x)}, un jeu à ${fmtFcfa(y)} et une trousse à ${fmtFcfa(z)}. Combien en tout ?`,
                    answer: x + y + z,
                    extra: [x + y, y + z, x + y + z + 1000],
                    explanation: `${fmtInt(x)} + ${fmtInt(y)} + ${fmtInt(z)} = ${fmtFcfa(x + y + z)}`,
                    fmt: fmtFcfa,
                    step: 250,
                };
            }
            const [x, y, z] = [rint(rng, 2, 9), rint(rng, 2, 9), rint(rng, 2, 9)];
            return { prompt: `${A} achète un livre à ${x}${NBSP}€, un jeu à ${y}${NBSP}€ et une trousse à ${z}${NBSP}€. Combien en tout ?`, answer: x + y + z, extra: [x + y, y + z, x + y + z + 10], explanation: `${x} + ${y} + ${z} = ${x + y + z} €`, fmt: eur };
        }
        case 12: {
            const m = rng() < 0.5 ? CFA : EURO;
            const k = m === CFA ? 100 : 1;
            const a = k * rint(rng, 10, 30);
            const b = k * rint(rng, 2, 10);
            const c = k * rint(rng, 3, a / k + b / k - 2);
            return {
                prompt: `${A} a ${m.fmt(a)}, reçoit ${m.fmt(b)}, puis achète un livre à ${m.fmt(c)}. Combien d’argent lui reste-t-il ?`,
                answer: a + b - c,
                extra: [a + b, Math.abs(a - c), a + b + c],
                explanation: `${fmtInt(a)} + ${fmtInt(b)} = ${fmtInt(a + b)}, puis ${fmtInt(a + b)} − ${fmtInt(c)} = ${m.fmt(a + b - c)}`,
                fmt: m.fmt,
                step: k,
            };
        }
        case 13: {
            const m = rng() < 0.5 ? CFA : EURO;
            const n = rint(rng, 2, 5);
            const p = m === CFA ? 50 * rint(rng, 4, 10) : rint(rng, 2, 6);
            const g = m === CFA ? 25 * rint(rng, 2, 8) : rint(rng, 1, 4);
            return {
                prompt: `${A} achète ${n} cahiers à ${m.fmt(p)} chacun et une gomme à ${m.fmt(g)}. Quel est le prix total ?`,
                answer: n * p + g,
                extra: [n * p, n + p + g, n * (p + g)],
                explanation: `${n} × ${fmtInt(p)} = ${fmtInt(n * p)}, puis ${fmtInt(n * p)} + ${fmtInt(g)} = ${m.fmt(n * p + g)}`,
                fmt: m.fmt,
                step: m === CFA ? 25 : 1,
            };
        }
        case 14: {
            const n = rint(rng, 2, 6);
            const q = rint(rng, 4, 10);
            const d = rint(rng, 1, q - 2);
            return {
                prompt: `${A} range ${n * q} ${obj} en ${n} paquets égaux, puis en donne ${d} d’un paquet. Combien en reste-t-il dans ce paquet ?`,
                answer: q - d,
                extra: [q, n * q - d, q + d],
                explanation: `${n * q} ÷ ${n} = ${q}, puis ${q} − ${d} = ${q - d}`,
            };
        }
        default: {
            const total = rint(rng, 10, 25);
            const abs = rint(rng, 1, 5);
            const k = rint(rng, 2, 5);
            const useless = rint(rng, 20, 40);
            const ans = (total - abs) * k;
            return {
                prompt: `Une classe a ${total} élèves, dont ${abs} absent${abs > 1 ? 's' : ''}, et ${useless} chaises. Chaque présent reçoit ${k} ${obj}. Combien en faut-il ?`,
                answer: ans,
                extra: [total * k, (total - abs) * k + k, useless * k, total - abs + k],
                explanation: `Présents : ${total} − ${abs} = ${total - abs}, puis ${total - abs} × ${k} = ${ans} (les chaises ne servent pas)`,
            };
        }
    }
}

export function generateProb(level: number, seed: string): GeneratedQuestion[] {
    return generateUnique(seed, (rng, index) => {
        const p = probLevel(rng, level);
        if (!p || p.prompt.length > 140) return null;
        return numericQuestion(seed, index, rng, { prompt: p.prompt, answer: p.answer, fmt: p.fmt, step: p.step, min: 1, extra: p.extra, explanation: p.explanation });
    });
}
