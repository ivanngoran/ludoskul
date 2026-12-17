/**
 * Mesures : TIME, MES, MONEY (06b-§B).
 * - Heures écrites « 3 h », « 9 h 05 » ; durées « 45 min », « 1 h 30 ». Lecture d'horloge de 1 h à 12 h (cadran analogique).
 * - MES : conversions exactes (10 mm = 1 cm, 100 cm = 1 m, 1 000 m = 1 km, 1 000 g = 1 kg, 100 cL = 1 L, 1 000 mL = 1 L).
 * - MONEY : centimes entiers en interne, affichage « 3 € », « 1,50 € », « 70 centimes » ; totaux ≤ 100 €, rendus ≥ 0.
 *   Variantes en francs CFA (public ivoirien) tirées par la graine, seulement sans visuel de pièces (l’asset `coins` dessine l’euro).
 */
import type { GeneratedQuestion } from '../../types/index.js';
import { generateUnique } from '../common.js';
import type { Rng } from '../rng.js';
import { shuffle } from '../rng.js';
import { range } from './arithmetic.js';
import { choiceQuestion, numericQuestion, orderQuestion, relationQuestion } from './build.js';
import { choose, fmtCents, fmtClockMinutes, fmtDuration, fmtEuro, fmtFcfa, fmtHM, fmtInt, fmtUnits, NBSP, rint, withUnit } from './format.js';

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

// ---------------------------------------------------------------------------------------------------------------
// TIME — heures et durées
// ---------------------------------------------------------------------------------------------------------------

/** Lecture 12 h : minutes depuis minuit → « 3 h 15 » avec heure 1-12. */
function fmt12(total: number): string {
    const t = ((total % 720) + 720) % 720;
    const h = Math.floor(t / 60) || 12;
    return fmtHM(h, t % 60);
}

const HOUR_WORDS = ['minuit', 'une heure', 'deux heures', 'trois heures', 'quatre heures', 'cinq heures', 'six heures', 'sept heures', 'huit heures', 'neuf heures', 'dix heures', 'onze heures', 'midi'];
const MIN_WORDS: Record<number, string> = { 5: 'cinq', 10: 'dix', 20: 'vingt', 25: 'vingt-cinq' };

/** « sept heures et quart », « huit heures moins vingt »… (h 1-11, m multiple de 5). */
export function timeWords(h: number, m: number): string {
    const H = HOUR_WORDS[h] as string;
    const next = HOUR_WORDS[h + 1] as string;
    if (m === 0) return H;
    if (m === 15) return `${H} et quart`;
    if (m === 30) return `${H} et demie`;
    if (m === 45) return `${next} moins le quart`;
    if (m < 30) return `${H} ${MIN_WORDS[m]}`;
    return `${next} moins ${MIN_WORDS[60 - m]}`;
}

function clockReading(seed: string, index: number, rng: Rng, h: number, m: number): GeneratedQuestion | null {
    const t = h * 60 + m;
    // Aiguilles inversées : la grande aiguille lue comme petite et inversement.
    const swapped = m % 5 === 0 ? (m / 5 || 12) * 60 + (h % 12) * 5 : t + 120;
    const cands = shuffle(rng, [swapped, t + 60, t - 60, ...(m >= 30 ? [t + 60] : []), t + 15, t - 15, t + 30, t - 30, t + 5, t - 5, (h % 12) * 60 + (60 - m) % 60]);
    return choiceQuestion(seed, index, rng, {
        prompt: 'Quelle heure indique l’horloge ?',
        answer: fmt12(t),
        distractors: cands.map(fmt12),
        asset: { type: 'clock', h, m },
        explanation:
            m === 0
                ? `La grande aiguille est sur 12 et la petite sur ${h} : ${fmtHM(h, 0)}`
                : `La petite aiguille indique ${h} h et la grande ${m} min : ${fmtHM(h, m)}`,
    });
}

function timeLevel(seed: string, index: number, rng: Rng, level: number): GeneratedQuestion | null {
    const h12 = rint(rng, 1, 12);
    switch (level) {
        case 1:
            return clockReading(seed, index, rng, h12, 0);
        case 2:
            return clockReading(seed, index, rng, h12, rng() < 0.7 ? 30 : 0);
        case 3:
            return clockReading(seed, index, rng, h12, choose(rng, [15, 45, 15, 45, 30]));
        case 4:
            return clockReading(seed, index, rng, h12, 5 * rint(rng, 1, 11));
        case 5: {
            const m = rint(rng, 1, 59);
            return m % 5 === 0 ? null : clockReading(seed, index, rng, h12, m);
        }
        case 6: {
            const h = rint(rng, 1, 10);
            const m = 5 * rint(rng, 0, 11);
            const others = shuffle(rng, [
                [h + 1, m],
                [h, (m + 30) % 60],
                [h, 60 - m === 60 ? 30 : 60 - m],
                [h - 1 || 11, m],
                [m === 0 ? 6 : m / 5 > 10 ? 2 : m / 5, (h * 5) % 60],
            ] as Array<[number, number]>).filter(([x, y]) => !(x === h && y === m) && x >= 1 && x <= 10);
            if (rng() < 0.5) {
                return choiceQuestion(seed, index, rng, {
                    prompt: 'Comment dit-on l’heure de l’horloge ?',
                    answer: timeWords(h, m),
                    distractors: others.map(([x, y]) => timeWords(x, y)),
                    asset: { type: 'clock', h, m },
                    explanation: `${fmtHM(h, m)} se dit « ${timeWords(h, m)} »`,
                });
            }
            const trap = m > 30 ? [fmtHM(h + 1, m)] : [];
            return choiceQuestion(seed, index, rng, {
                prompt: `Il est ${timeWords(h, m)}. Comment l’écrit-on ?`,
                answer: fmtHM(h, m),
                distractors: [...trap, ...others.map(([x, y]) => fmtHM(x, y))],
                explanation: `« ${timeWords(h, m)} » s’écrit ${fmtHM(h, m)}`,
            });
        }
        case 7: {
            const start = rint(rng, 7, 17) * 60 + choose(rng, [0, 15, 30, 45]);
            const d = choose(rng, [15, 30]);
            const end = start + d;
            return choiceQuestion(seed, index, rng, {
                prompt: `Il est ${fmtClockMinutes(start)}. Quelle heure sera-t-il dans ${d} min ?`,
                answer: fmtClockMinutes(end),
                distractors: shuffle(rng, [end + 15, end - 60, end + 60, start - d, end - 15 === start ? end + 30 : end - 15]).map(fmtClockMinutes),
                explanation: `${fmtClockMinutes(start)} + ${d} min = ${fmtClockMinutes(end)}`,
            });
        }
        case 8: {
            const r = rint(rng, 0, 2);
            if (r === 0) {
                const h = rint(rng, 13, 23);
                return choiceQuestion(seed, index, rng, {
                    prompt: `${fmtHM(h, 0)}, c’est quelle heure sur une horloge à aiguilles ?`,
                    answer: fmtHM(h - 12, 0),
                    distractors: shuffle(rng, [h % 10 === 0 ? 1 : h % 10, h - 10, h - 11, h - 13 || 11, 12].filter((x) => x >= 1 && x <= 12 && x !== h - 12)).map((x) => fmtHM(x, 0)),
                    explanation: `${fmtHM(h, 0)} − 12 h = ${fmtHM(h - 12, 0)} de l’après-midi ou du soir`,
                });
            }
            if (r === 1) {
                const h = rint(rng, 1, 11);
                const when = h <= 5 ? 'de l’après-midi' : 'du soir';
                return choiceQuestion(seed, index, rng, {
                    prompt: `${cap(HOUR_WORDS[h] ?? '')} ${when}, c’est :`,
                    answer: fmtHM(h + 12, 0),
                    distractors: shuffle(rng, [h + 10, h + 11, h + 13, h, h + 2].filter((x) => x !== h + 12 && x <= 23)).map((x) => fmtHM(x, 0)),
                    explanation: `Après midi, on ajoute 12 : ${h} + 12 = ${h + 12}, donc ${fmtHM(h + 12, 0)}`,
                });
            }
            const t = rint(rng, 6, 20) * 60 + choose(rng, [0, 15, 30, 45]);
            const plus = rng() < 0.5;
            const res = plus ? t + 60 : t - 60;
            return choiceQuestion(seed, index, rng, {
                prompt: plus ? `Il est ${fmtClockMinutes(t)}. Quelle heure sera-t-il dans 1 heure ?` : `Il est ${fmtClockMinutes(t)}. Quelle heure était-il il y a 1 heure ?`,
                answer: fmtClockMinutes(res),
                distractors: shuffle(rng, [plus ? t - 60 : t + 60, res + 30, res - 30, res + 120, res - 120, t + 10]).map(fmtClockMinutes),
                explanation: `${fmtClockMinutes(t)} ${plus ? '+' : '−'} 1 h = ${fmtClockMinutes(res)}`,
            });
        }
        case 9: {
            const start = rint(rng, 7, 16) * 60 + choose(rng, [0, 15, 30, 45]);
            const d = 15 * rint(rng, 2, 12);
            const end = start + d;
            const naive = (Math.floor(end / 60) - Math.floor(start / 60)) * 60 + Math.abs((end % 60) - (start % 60));
            return choiceQuestion(seed, index, rng, {
                prompt: `De ${fmtClockMinutes(start)} à ${fmtClockMinutes(end)}, combien de temps passe-t-il ?`,
                answer: fmtDuration(d),
                distractors: shuffle(rng, [naive, d + 30, d - 30, d + 60, d - 60, d + 15].filter((x) => x > 0 && x !== d)).map(fmtDuration),
                explanation: `${fmtClockMinutes(start)} + ${fmtDuration(d)} = ${fmtClockMinutes(end)}`,
            });
        }
        case 10: {
            const h = rint(rng, 1, 3);
            const m = choose(rng, [0, 15, 30, 45]);
            const ans = h * 60 + m;
            return numericQuestion(seed, index, rng, {
                prompt: `${fmtHM(h, m)} = combien de minutes ?`,
                answer: ans,
                fmt: (x) => `${x}${NBSP}min`,
                step: 15,
                min: 15,
                extra: [h * 100 + m, ans + 60, ans - 60, h * 60],
                explanation: m === 0 ? `1 h = 60 min, donc ${h} h = ${ans} min` : `${h} h = ${h * 60} min, + ${m} min = ${ans} min`,
            });
        }
        case 11: {
            const n = 15 * rint(rng, 5, 16);
            const h = Math.floor(n / 60);
            const m = n % 60;
            const decErr = h * 60 + Math.round(((m / 60) * 100) % 100);
            // 1 h 30 / 1 h 03 : minutes écrites à l'envers.
            const rev = m >= 10 ? [h * 60 + Number(String(m).split('').reverse().join(''))] : [];
            return choiceQuestion(seed, index, rng, {
                prompt: `${n} min = ?`,
                answer: fmtDuration(n),
                distractors: shuffle(rng, [decErr, ...rev, n + 30, n - 30, n + 10, n - 10].filter((x) => x !== n && x > 0)).map(fmtDuration),
                explanation: m === 0 ? `60 min = 1 h, donc ${n} min = ${fmtDuration(n)}` : `${n} min = ${h * 60} min + ${m} min = ${fmtDuration(n)}`,
            });
        }
        case 12: {
            const h = rint(rng, 7, 20);
            const m = 5 * rint(rng, 3, 11);
            const t = h * 60 + m;
            const res = t + 45;
            return choiceQuestion(seed, index, rng, {
                prompt: `${fmtClockMinutes(t)} + 45 min = ?`,
                answer: fmtClockMinutes(res),
                distractors: shuffle(rng, [res - 60, res + 10, res - 10, res + 60, t + 35]).map(fmtClockMinutes),
                explanation: `${fmtClockMinutes(t)} + ${60 - m} min = ${fmtHM(h + 1, 0)}, puis + ${45 - (60 - m)} min = ${fmtClockMinutes(res)}`,
            });
        }
        case 13: {
            const start = rint(rng, 7, 17) * 60 + 5 * rint(rng, 0, 11);
            const d = 5 * rint(rng, 4, 18);
            const end = start + d;
            const vehicle = choose(rng, ['Le bus', 'Le train', 'Le car', 'Le bateau']);
            const forward = rng() < 0.7;
            const ans = forward ? end : start;
            return choiceQuestion(seed, index, rng, {
                prompt: forward
                    ? `${vehicle} part à ${fmtClockMinutes(start)}. Le trajet dure ${fmtDuration(d)}. À quelle heure arrive-t-il ?`
                    : `${vehicle} arrive à ${fmtClockMinutes(end)} après ${fmtDuration(d)} de trajet. À quelle heure est-il parti ?`,
                answer: fmtClockMinutes(ans),
                distractors: shuffle(rng, [ans + 10, ans - 10, ans + 60, ans - 60, forward ? start - d : end + d]).map(fmtClockMinutes),
                explanation: `${fmtClockMinutes(start)} + ${fmtDuration(d)} = ${fmtClockMinutes(end)}`,
            });
        }
        case 14: {
            const mm = rint(rng, 1, 5);
            const ss = choose(rng, [0, 15, 30, 45]);
            const ans = mm * 60 + ss;
            const label = ss === 0 ? `${mm} min` : `${mm} min ${ss} s`;
            return numericQuestion(seed, index, rng, {
                prompt: `${label} = combien de secondes ?`.replace(/ (min|s)\b/g, `${NBSP}$1`),
                answer: ans,
                fmt: (x) => `${x}${NBSP}s`,
                step: 15,
                min: 15,
                extra: [mm * 100 + ss, ans + 60, ans - 60, mm * 60],
                explanation: ss ? `${mm} min = ${mm * 60} s, + ${ss} s = ${ans} s` : `1 min = 60 s, donc ${mm} min = ${ans} s`,
            });
        }
        default: {
            const r = rint(rng, 0, 2);
            if (r === 0) return timeLevel(seed, index, rng, choose(rng, [9, 10, 11, 12, 13, 14]));
            if (r === 1) {
                const h = 1;
                const m = choose(rng, [10, 15, 20, 40, 45, 50]);
                const ans = 60 + m;
                return numericQuestion(seed, index, rng, {
                    prompt: `${fmtHM(h, m)} = combien de minutes ?`,
                    answer: ans,
                    fmt: (x) => `${x}${NBSP}min`,
                    step: 5,
                    min: 5,
                    extra: [100 + m, ans + 10, ans - 10],
                    explanation: `1 h = 60 min, + ${m} min = ${ans} min`,
                });
            }
            const n = 5 * rint(rng, 13, 23);
            const r2 = rng();
            const other = r2 < 0.45 ? n : r2 < 0.75 ? Math.floor(n / 60) * 60 + Number(String(n % 60).padStart(2, '0').split('').reverse().join('')) : n + choose(rng, [-10, 10, 20]);
            const sign: -1 | 0 | 1 = n < other ? -1 : n > other ? 1 : 0;
            return relationQuestion(seed, index, rng, `${n}${NBSP}min`, fmtDuration(other), sign, `${fmtDuration(other)} = ${other} min`);
        }
    }
}

export function generateTime(level: number, seed: string): GeneratedQuestion[] {
    return generateUnique(seed, (rng, index) => timeLevel(seed, index, rng, level));
}

// ---------------------------------------------------------------------------------------------------------------
// MES — longueurs, masses, contenances
// ---------------------------------------------------------------------------------------------------------------

/** Objets classés du plus court au plus long (taille réelle typique). */
const LONG_OBJECTS: Array<[string, string]> = [
    ['🐜', 'la fourmi'],
    ['🔑', 'la clé'],
    ['✏️', 'le crayon'],
    ['🐈', 'le chat'],
    ['🚲', 'le vélo'],
    ['🚗', 'la voiture'],
    ['🚌', 'le bus'],
    ['✈️', 'l’avion'],
];
/** Objets classés du plus léger au plus lourd. */
const HEAVY_OBJECTS: Array<[string, string]> = [
    ['🪶', 'la plume'],
    ['🍓', 'la fraise'],
    ['🍎', 'la pomme'],
    ['🍉', 'la pastèque'],
    ['🐑', 'le mouton'],
    ['🐄', 'la vache'],
    ['🐘', 'l’éléphant'],
];

function emojiCompare(seed: string, index: number, rng: Rng, objs: Array<[string, string]>, adjMax: string, adjMin: string) {
    const idx = shuffle(rng, range(0, objs.length - 1)).slice(0, 4).sort((a, b) => a - b);
    const wantMax = rng() < 0.6;
    const ans = objs[(wantMax ? idx[3] : idx[0]) as number] as [string, string];
    return choiceQuestion(seed, index, rng, {
        prompt: `Lequel est ${wantMax ? adjMax : adjMin} ?`,
        answer: ans[0],
        distractors: idx.map((i) => (objs[i] as [string, string])[0]).filter((e) => e !== ans[0]),
        optionsKind: 'emoji',
        explanation: `${(wantMax ? adjMax : adjMin).replace(/^l/, 'L')}, c’est ${ans[1]} ${ans[0]}`,
        hashKey: idx.join(','),
    });
}

interface Conv {
    from: string;
    to: string;
    /** Facteur : 1 [from] = factor [to]. */
    factor: number;
}

function convQuestion(seed: string, index: number, rng: Rng, c: Conv, n: number, reverse: boolean): GeneratedQuestion | null {
    // Sens direct : n from = n×f to ; inverse : n×f to = n from.
    const [qty, qUnit, ans, aUnit] = reverse ? [n * c.factor, c.to, n, c.from] : [n, c.from, n * c.factor, c.to];
    const cands = [ans * 10, ans / 10, ans * 100, ans / 100, qty, ans + (reverse ? 1 : c.factor)].filter(
        (x) => x > 0 && x !== ans && Number.isInteger(Math.round(x * 1e6) / 1e4),
    );
    const fmtQ = (x: number) => `${Number.isInteger(x) ? fmtInt(x) : fmtUnits(Math.round(x * 100), 2)}${NBSP}${aUnit}`;
    return choiceQuestion(seed, index, rng, {
        prompt: `${fmtInt(qty)}${NBSP}${qUnit} = combien de ${aUnit} ?`,
        answer: fmtQ(ans),
        distractors: [...new Set(shuffle(rng, cands).map(fmtQ))],
        // n = 1 dans le sens direct : la règle suffit (pas de « 1 m = 100 cm, donc 1 m = 100 cm »).
        explanation:
            qty === 1 && !reverse
                ? `1${NBSP}${c.from} = ${fmtInt(c.factor)}${NBSP}${c.to} : c’est la règle à retenir`
                : `1${NBSP}${c.from} = ${fmtInt(c.factor)}${NBSP}${c.to}, donc ${fmtInt(qty)}${NBSP}${qUnit} = ${fmtQ(ans)}`,
    });
}

const UNIT_ITEMS: Array<[string, string]> = [
    ['Une porte mesure environ 2', 'm'],
    ['Une fourmi mesure environ 5', 'mm'],
    ['Un crayon mesure environ 15', 'cm'],
    ['Un cahier mesure environ 30', 'cm'],
    ['D’Abidjan à Yamoussoukro, il y a environ 230', 'km'],
    ['Un terrain de football mesure environ 100', 'm'],
    ['Un grain de riz mesure environ 6', 'mm'],
    ['Une girafe mesure environ 5', 'm'],
    ['Un marathon fait environ 42', 'km'],
    ['Un doigt mesure environ 7', 'cm'],
    ['De Dakar à Saint-Louis, il y a environ 260', 'km'],
    ['Une coccinelle mesure environ 7', 'mm'],
];
const VOLUME_ITEMS: Array<[string, string]> = [
    ['Un verre contient environ 20', 'cL'],
    ['Un seau contient environ 10', 'L'],
    ['Une cuillère contient environ 5', 'mL'],
    ['Une bouteille d’eau contient environ 1', 'L'],
    ['Une canette contient environ 33', 'cL'],
    ['Une baignoire contient environ 150', 'L'],
];

function unitQuestion(seed: string, index: number, rng: Rng, items: Array<[string, string]>, units: string[]) {
    const [text, unit] = choose(rng, items);
    return choiceQuestion(seed, index, rng, {
        prompt: `${text} … Quelle unité ?`,
        answer: unit,
        distractors: units.filter((u) => u !== unit),
        explanation: `${text} ${unit}.`,
    });
}

function mesLevel(seed: string, index: number, rng: Rng, level: number): GeneratedQuestion | null {
    switch (level) {
        case 1:
            return emojiCompare(seed, index, rng, LONG_OBJECTS, 'le plus long', 'le plus court');
        case 2: {
            const a = rng() < 0.6 ? 0 : rint(rng, 1, 4);
            const len = rint(rng, 2, 15 - a);
            const b = a + len;
            return numericQuestion(seed, index, rng, {
                prompt: a === 0 ? 'Quelle est la longueur du segment ?' : 'Attention au début de la règle ! Quelle est la longueur du segment ?',
                answer: len,
                fmt: (x) => withUnit(x, 'cm'),
                min: 1,
                extra: a > 0 ? [b, a + b] : [len + 10],
                asset: { type: 'numberline', min: 0, max: 15, marks: [a, b] },
                explanation: a === 0 ? `Le segment va de 0 à ${b} : ${len} cm` : `Le segment va de ${a} à ${b} : ${b} − ${a} = ${len} cm`,
                allowLeak: true,
            });
        }
        case 3:
            return convQuestion(seed, index, rng, { from: 'm', to: 'cm', factor: 100 }, rint(rng, 1, 9), rng() < 0.4);
        case 4:
            return convQuestion(seed, index, rng, { from: 'cm', to: 'mm', factor: 10 }, rint(rng, 1, 15), rng() < 0.6);
        case 5:
            return convQuestion(seed, index, rng, { from: 'km', to: 'm', factor: 1000 }, rint(rng, 1, 9), rng() < 0.4);
        case 6:
            return unitQuestion(seed, index, rng, UNIT_ITEMS, ['mm', 'cm', 'm', 'km']);
        case 7:
            return rng() < 0.6
                ? emojiCompare(seed, index, rng, HEAVY_OBJECTS, 'le plus lourd', 'le plus léger')
                : convQuestion(seed, index, rng, { from: 'kg', to: 'g', factor: 1000 }, rint(rng, 1, 5), false);
        case 8: {
            if (rng() < 0.4) return convQuestion(seed, index, rng, { from: 'kg', to: 'g', factor: 1000 }, rint(rng, 2, 9), rng() < 0.5);
            const k = rint(rng, 1, 3);
            const a = 50 * rint(rng, 2, 18);
            if (a >= k * 1000) return null;
            const b = k * 1000 - a;
            return choiceQuestion(seed, index, rng, {
                prompt: `${withUnit(a, 'g')} + ${withUnit(b, 'g')} = ?`,
                answer: withUnit(k, 'kg'),
                distractors: shuffle(rng, [withUnit(k * 10, 'kg'), withUnit(k * 100, 'g'), withUnit(k + 1, 'kg'), withUnit(k * 10, 'g'), withUnit(k * 100, 'kg')]),
                explanation: `${fmtInt(a)} + ${fmtInt(b)} = ${fmtInt(k * 1000)} g = ${k} kg`,
            });
        }
        case 9: {
            const r = rint(rng, 0, 2);
            if (r === 0) return convQuestion(seed, index, rng, { from: 'L', to: 'cL', factor: 100 }, rint(rng, 1, 5), rng() < 0.4);
            if (r === 1) return unitQuestion(seed, index, rng, VOLUME_ITEMS, ['mL', 'cL', 'L', 'g']);
            const a = 5 * rint(rng, 2, 18);
            const b = 100 - a;
            if (a === b) return null;
            return choiceQuestion(seed, index, rng, {
                prompt: `${a}${NBSP}cL + ${b}${NBSP}cL = ?`,
                answer: `1${NBSP}L`,
                distractors: shuffle(rng, [`10${NBSP}L`, `100${NBSP}L`, `10${NBSP}cL`, `2${NBSP}L`, `1${NBSP}cL`]),
                explanation: `${a} + ${b} = 100 cL = 1 L`,
            });
        }
        case 10: {
            const r = rint(rng, 0, 2);
            if (r === 0) {
                const m = rint(rng, 1, 4);
                const c = rint(rng, 11, 95);
                const total = m * 100 + c;
                const lbl = (mm: number, cc: number) => `${mm}${NBSP}m ${cc}${NBSP}cm`;
                return choiceQuestion(seed, index, rng, {
                    prompt: `${fmtInt(total)}${NBSP}cm = ?`,
                    answer: lbl(m, c),
                    distractors: shuffle(rng, [lbl(m * 10 + Math.floor(c / 10), c % 10), lbl(m, Math.floor(c / 10)), lbl(m + 1, c), `${total}${NBSP}m`, lbl(Math.floor(total / 10), c % 10)].filter((x) => x !== lbl(m, c))),
                    explanation: `100 cm = 1 m, donc ${total} cm = ${lbl(m, c)}`,
                });
            }
            if (r === 1) {
                const m = rint(rng, 1, 4);
                const c = rint(rng, 5, 95);
                const ans = m * 100 + c;
                return numericQuestion(seed, index, rng, {
                    prompt: `${m}${NBSP}m ${c}${NBSP}cm = combien de cm ?`,
                    answer: ans,
                    fmt: (x) => withUnit(x, 'cm'),
                    extra: [m + c, m * 10 + c, m * 1000 + c],
                    explanation: `${m} m = ${m * 100} cm, + ${c} cm = ${ans} cm`,
                });
            }
            const cm = rint(rng, 1, 9);
            const mm = rint(rng, 1, 9);
            const ans = cm * 10 + mm;
            return numericQuestion(seed, index, rng, {
                prompt: `${cm}${NBSP}cm ${mm}${NBSP}mm = combien de mm ?`,
                answer: ans,
                fmt: (x) => withUnit(x, 'mm'),
                extra: [cm + mm, cm * 100 + mm, mm * 10 + cm],
                explanation: `${cm} cm = ${cm * 10} mm, + ${mm} mm = ${ans} mm`,
            });
        }
        case 11: {
            const vals = shuffle(rng, range(6, 30).map((x) => x * 5)).slice(0, 4);
            const lbl = (cm: number) => (cm >= 100 && rng() < 0.7 ? (cm % 100 === 0 ? `${cm / 100}${NBSP}m` : `1${NBSP}m ${cm - 100}${NBSP}cm`) : withUnit(cm, 'cm'));
            const items = vals.map((v) => ({ label: v >= 200 ? withUnit(v, 'cm') : lbl(v), value: v }));
            const asc = rng() < 0.6;
            const sorted = [...vals].sort((a, b) => (asc ? a - b : b - a));
            return orderQuestion(seed, index, rng, items, asc, `En cm : ${sorted.join(asc ? ' < ' : ' > ')}`);
        }
        case 12: {
            const convs: Array<[Conv, number[]]> = [
                [{ from: 'L', to: 'cL', factor: 100 }, range(2, 9)],
                [{ from: 'L', to: 'mL', factor: 1000 }, range(2, 5)],
                [{ from: 'kg', to: 'g', factor: 1000 }, range(2, 9)],
            ];
            if (rng() < 0.35) {
                const half = rint(rng, 1, 4);
                const isKg = rng() < 0.5;
                const ans = half * 1000 + 500;
                const unit = isKg ? 'g' : 'mL';
                return numericQuestion(seed, index, rng, {
                    prompt: `${half},5${NBSP}${isKg ? 'kg' : 'L'} = combien de ${unit} ?`,
                    answer: ans,
                    fmt: (x) => withUnit(x, unit),
                    step: 100,
                    extra: [half * 1000 + 50, half * 100 + 50, half * 1000 + 5],
                    explanation: `${half},5 ${isKg ? 'kg' : 'L'} = ${half} ${isKg ? 'kg' : 'L'} et demi = ${fmtInt(ans)} ${unit}`,
                });
            }
            const [c, ns] = choose(rng, convs);
            return convQuestion(seed, index, rng, c, choose(rng, ns), rng() < 0.4);
        }
        case 13: {
            const kinds: Array<[string, string, number]> = [
                ['m', 'cm', 100],
                ['kg', 'g', 1000],
                ['L', 'cL', 100],
                ['km', 'm', 1000],
            ];
            const [big, small, f] = choose(rng, kinds);
            const a = rint(rng, 1, 4);
            const b = f === 100 ? 5 * rint(rng, 2, 19) : 50 * rint(rng, 2, 19);
            const ans = a * f + b;
            return numericQuestion(seed, index, rng, {
                prompt: `${a}${NBSP}${big} + ${b}${NBSP}${small} = combien de ${small} ?`,
                answer: ans,
                fmt: (x) => withUnit(x, small),
                extra: [a + b, a * 10 + b, a * f * 10 + b, ans + f],
                explanation: `${a} ${big} = ${fmtInt(a * f)} ${small}, + ${b} ${small} = ${fmtInt(ans)} ${small}`,
            });
        }
        case 14: {
            if (rng() < 0.6) {
                const [bottle, glass] = choose(rng, [
                    [100, 25],
                    [150, 25],
                    [200, 25],
                    [100, 20],
                    [200, 50],
                    [150, 50],
                    [300, 50],
                    [100, 10],
                    [200, 20],
                    [300, 25],
                ] as Array<[number, number]>);
                const ans = bottle / glass;
                const bl = bottle % 100 === 0 ? `${bottle / 100}${NBSP}L` : `${fmtUnits(bottle / 10, 1)}${NBSP}L`;
                return numericQuestion(seed, index, rng, {
                    prompt: `Une bouteille de ${bl} remplit combien de verres de ${glass}${NBSP}cL ?`,
                    answer: ans,
                    min: 1,
                    extra: [ans * 2, ans + 2, Math.round(ans / 2)],
                    explanation: `${bl} = ${bottle} cL et ${bottle} ÷ ${glass} = ${ans} verres`,
                });
            }
            const [rib, piece] = choose(rng, [
                [2, 50],
                [3, 50],
                [1, 25],
                [2, 25],
                [1, 20],
                [3, 20],
                [2, 40],
                [4, 50],
            ] as Array<[number, number]>);
            const ans = (rib * 100) / piece;
            return numericQuestion(seed, index, rng, {
                prompt: `On coupe un ruban de ${rib}${NBSP}m en morceaux de ${piece}${NBSP}cm. Combien de morceaux ?`,
                answer: ans,
                min: 1,
                extra: [ans * 2, ans + 1, ans - 2, Math.round(ans / 2)],
                explanation: `${rib} m = ${rib * 100} cm et ${rib * 100} ÷ ${piece} = ${ans} morceaux`,
            });
        }
        default: {
            if (rng() < 0.4) return mesLevel(seed, index, rng, choose(rng, [10, 12, 13, 14]));
            const kinds: Array<[string, string, number]> = [
                ['km', 'm', 1000],
                ['kg', 'g', 1000],
                ['m', 'cm', 100],
                ['L', 'cL', 100],
            ];
            const [big, small, f] = choose(rng, kinds);
            const tenths = choose(rng, range(11, 49).filter((x) => x % 10 !== 0)); // 2,5
            const exact = (tenths * f) / 10;
            const r = rng();
            const other = r < 0.45 ? exact : r < 0.75 ? exact + choose(rng, [f / 10, -f / 10, f / 2]) : Math.floor(tenths / 10) * f + (tenths % 10) * (f / 100);
            const sign: -1 | 0 | 1 = other < exact ? 1 : other > exact ? -1 : 0;
            return relationQuestion(
                seed,
                index,
                rng,
                `${fmtUnits(tenths, 1)}${NBSP}${big}`,
                withUnit(other, small),
                sign,
                `${fmtUnits(tenths, 1)} ${big} = ${fmtInt(exact)} ${small}`,
            );
        }
    }
}

export function generateMes(level: number, seed: string): GeneratedQuestion[] {
    return generateUnique(seed, (rng, index) => mesLevel(seed, index, rng, level));
}

// ---------------------------------------------------------------------------------------------------------------
// MONEY — monnaie (euro ; variantes en francs CFA sans visuel de pièces)
// ---------------------------------------------------------------------------------------------------------------

const COINS = [1, 2, 5, 10, 20, 50, 100, 200];
const BILLS = [500, 1000, 2000];
const fmtMoney = (c: number) => (c < 100 ? fmtCents(c) : fmtEuro(c));

/** [article, prix min, prix max] dans l’unité de la monnaie (centimes d’euro ou francs CFA). */
type PricedItem = [string, number, number];

const ITEMS: PricedItem[] = [
    // Centimes d’euro (multiples de 10).
    ['un cahier', 150, 400],
    ['un stylo', 50, 250],
    ['une gomme', 50, 150],
    ['une règle', 100, 300],
    ['un jus', 100, 300],
    ['un pain', 80, 200],
    ['un kilo de bananes', 150, 400],
    ['un ballon', 500, 1200],
    ['un livre', 400, 1200],
    ['un paquet de crayons', 200, 600],
    ['une trousse', 300, 900],
    ['un kilo de mangues', 200, 500],
];
/** Articles plus chers, utilisés seulement pour les rendus de monnaie sur 20 € ou 50 €. */
const BIG_ITEMS: PricedItem[] = [
    ['un tee-shirt', 600, 2000],
    ['un jeu de société', 800, 3500],
    ['un sac à dos', 1000, 3000],
    ['une montre', 1000, 4500],
    ['une paire de chaussures', 1500, 4500],
];
/** Mêmes articles en francs CFA (prix courants, multiples de 50 F). */
const ITEMS_FCFA: PricedItem[] = [
    ['un cahier', 200, 600],
    ['un stylo', 100, 300],
    ['une gomme', 50, 200],
    ['une règle', 100, 400],
    ['un jus', 200, 500],
    ['une baguette de pain', 150, 300],
    ['un ananas', 300, 1000],
    ['un ballon', 2000, 6000],
    ['un livre', 1500, 5000],
    ['un paquet de crayons', 500, 1500],
    ['une trousse', 1000, 3000],
    ['un tas de mangues', 300, 1000],
];
const BIG_ITEMS_FCFA: PricedItem[] = [
    ['un tee-shirt', 2000, 6000],
    ['un jeu de société', 3000, 9500],
    ['un sac à dos', 4000, 9500],
    ['une montre', 3000, 9500],
    ['une paire de chaussures', 5000, 9500],
];

interface Currency {
    fmt: (n: number) => string;
    /** Pas des prix, dans l’unité interne (10 centimes ou 50 F). */
    step: number;
    items: PricedItem[];
    big: PricedItem[];
}
const EUR: Currency = { fmt: fmtEuro, step: 10, items: ITEMS, big: BIG_ITEMS };
const FCFA: Currency = { fmt: fmtFcfa, step: 50, items: ITEMS_FCFA, big: BIG_ITEMS_FCFA };

/** Euro ou franc CFA, choisi par la graine (une question sur deux environ). */
const pickCurrency = (rng: Rng): Currency => (rng() < 0.5 ? EUR : FCFA);

/** Un article dont le prix habituel correspond au montant (pas de « jus à 19,80 € »). */
function itemFor(rng: Rng, cost: number, cur: Currency = EUR): string {
    const fits = [...cur.items, ...cur.big].filter(([, lo, hi]) => lo <= cost && cost <= hi);
    return fits.length > 0 ? choose(rng, fits)[0] : 'un article';
}

function price(rng: Rng, lo: number, hi: number, step = 10): number {
    return step * rint(rng, Math.ceil(lo / step), Math.floor(hi / step));
}

/** Rendu « sans retenue » sur les deux derniers chiffres (10 − 7,20 → 3,20 au lieu de 2,80 ; 1 000 − 650 → 450). */
function changeError(paid: number, cost: number): number {
    const e = Math.floor(paid / 100) - Math.floor(cost / 100);
    const c = Math.abs((paid % 100) - (cost % 100));
    return e * 100 + c;
}

function moneyNumeric(seed: string, index: number, rng: Rng, prompt: string, answer: number, explanation: string, extra: number[] = [], asset: GeneratedQuestion['asset'] = null, cents = false, cur: Currency = EUR) {
    if (cur === FCFA) {
        return numericQuestion(seed, index, rng, {
            prompt,
            answer,
            fmt: fmtFcfa,
            step: 50,
            min: 50,
            extra: extra.filter((x) => x % 50 === 0),
            offsets: [1, -1, 2, -2, 10, -10, 20, -20],
            explanation,
            asset,
        });
    }
    return numericQuestion(seed, index, rng, {
        prompt,
        answer,
        fmt: cents ? fmtMoney : fmtEuro,
        step: answer % 100 === 0 && !cents ? 100 : 10,
        min: 10,
        extra: extra.filter((x) => x % 10 === 0),
        offsets: answer % 100 === 0 && !cents ? undefined : [1, -1, 5, -5, 10, -10, 2, -2],
        explanation,
        asset,
    });
}

/** Somme payée pour un rendu de monnaie, selon le niveau et la monnaie. */
function paidFor(rng: Rng, level: number, cur: Currency): number {
    if (cur === FCFA) return level === 9 ? 1000 : level === 10 ? 2000 : level === 12 ? 5000 : choose(rng, [5000, 10000]);
    return level === 9 ? 500 : level === 10 ? 1000 : level === 12 ? 2000 : choose(rng, [2000, 5000]);
}

function moneyLevel(seed: string, index: number, rng: Rng, level: number): GeneratedQuestion | null {
    switch (level) {
        case 1: {
            const v = choose(rng, [...COINS, ...BILLS]);
            const isBill = v >= 500;
            const confus = shuffle(rng, [...COINS, ...BILLS].filter((x) => x !== v));
            const near = [v * 2, v / 2, v * 10, v / 10, v * 100, v / 100].filter((x) => COINS.includes(x) || BILLS.includes(x));
            return choiceQuestion(seed, index, rng, {
                prompt: `Combien vaut ${isBill ? 'ce billet' : 'cette pièce'} ?`,
                answer: fmtMoney(v),
                distractors: [...near, ...confus].map(fmtMoney),
                asset: { type: 'coins', values: [v] },
                explanation: `C’est ${isBill ? 'un billet' : 'une pièce'} de ${fmtMoney(v)}`,
            });
        }
        case 2:
        case 3: {
            const n = level === 2 ? 2 : 3;
            const vals = Array.from({ length: n }, () => choose(rng, [100, 200]));
            const s = vals.reduce((a, b) => a + b, 0);
            if (s > 500) return null;
            return moneyNumeric(seed, index, rng, 'Combien d’argent en tout ?', s, `${vals.map(fmtMoney).join(' + ')} = ${fmtMoney(s)}`, [], { type: 'coins', values: vals });
        }
        case 4: {
            const [a, b] = [choose(rng, [5, 10, 20, 50]), choose(rng, [1, 2, 5, 10, 20, 50])];
            const s = a + b;
            if (s >= 100) return null;
            return numericQuestion(seed, index, rng, {
                prompt: 'Combien d’argent en tout ?',
                answer: s,
                fmt: fmtCents,
                min: 1,
                max: 99,
                extra: [s + 10, s - 10, Math.abs(a - b)],
                asset: { type: 'coins', values: [a, b] },
                explanation: `${fmtCents(a)} + ${fmtCents(b)} = ${fmtCents(s)}`,
            });
        }
        case 5: {
            const r = rint(rng, 0, 2);
            if (r === 0) {
                const e = rint(rng, 1, 5);
                return choiceQuestion(seed, index, rng, {
                    prompt: `${e}${NBSP}€ = combien de centimes ?`,
                    answer: fmtCents(e * 100),
                    distractors: shuffle(rng, [e * 10, e * 1000, e + 100, e * 100 + 10]).map(fmtCents),
                    explanation: e === 1 ? '1 € = 100 centimes : c’est la règle à retenir' : `1 € = 100 centimes, donc ${e} € = ${e * 100} centimes`,
                });
            }
            if (r === 1) {
                const c = 10 * rint(rng, 11, 49);
                if (c % 100 === 0) return null;
                return choiceQuestion(seed, index, rng, {
                    prompt: `${fmtCents(c)} = combien d’euros ?`,
                    answer: fmtEuro(c),
                    distractors: shuffle(rng, [fmtEuro(c * 10), fmtEuro(c + 100), fmtEuro(c - 100 > 0 ? c - 100 : c + 200), `${c}${NBSP}€`, fmtEuro(Math.floor(c / 100) * 100 + (c % 100) / 10)]),
                    explanation: `100 centimes = 1 €, donc ${c} centimes = ${fmtEuro(c)}`,
                });
            }
            const coin = choose(rng, [10, 20, 50]);
            const ans = 100 / coin;
            return numericQuestion(seed, index, rng, {
                prompt: `Combien de pièces de ${fmtCents(coin)} faut-il pour faire 1${NBSP}€ ?`,
                answer: ans,
                min: 1,
                extra: [coin, 100 - coin, ans * 2],
                explanation: `${ans} × ${coin} centimes = 100 centimes = 1 €`,
            });
        }
        case 6: {
            const vals = [choose(rng, [100, 200]), choose(rng, [10, 20, 50]), ...(rng() < 0.5 ? [choose(rng, [100, 200, 50, 20])] : [])];
            const s = vals.reduce((a, b) => a + b, 0);
            return moneyNumeric(seed, index, rng, 'Combien d’argent en tout ?', s, `${vals.map(fmtMoney).join(' + ')} = ${fmtMoney(s)}`, [s + 100, s - 100], { type: 'coins', values: vals });
        }
        case 7: {
            const n = rint(rng, 2, 3);
            const vals = Array.from({ length: n }, () => choose(rng, BILLS));
            const s = vals.reduce((a, b) => a + b, 0);
            return moneyNumeric(seed, index, rng, 'Combien d’argent en tout ?', s, `${vals.map(fmtMoney).join(' + ')} = ${fmtMoney(s)}`, [s + 500, s - 500], { type: 'coins', values: vals });
        }
        case 8:
        case 11: {
            const cur = pickCurrency(rng);
            const n = level === 8 ? 2 : 3;
            // Prix ronds (euros entiers, centaines de francs) une fois sur 2-3 au niveau 8.
            const round = 100;
            const picks = shuffle(rng, cur.items).slice(0, n);
            const ps = picks.map(([, lo, hi]) =>
                level === 8 && rng() < 0.4 ? round * rint(rng, Math.ceil(lo / round), Math.max(Math.ceil(lo / round), Math.floor(hi / round))) : price(rng, lo, hi, cur.step),
            );
            const s = ps.reduce((a, b) => a + b, 0);
            const list = picks.map(([name], i) => `${name} à ${cur.fmt(ps[i] as number)}`);
            const prompt = `Tu achètes ${list.slice(0, -1).join(', ')} et ${list[list.length - 1]}. Combien paies-tu ?`;
            const step = cur === FCFA ? 500 : 100;
            return moneyNumeric(seed, index, rng, prompt, s, `${ps.map(cur.fmt).join(' + ')} = ${cur.fmt(s)}`, [s + step, s - step], null, false, cur);
        }
        case 9:
        case 10:
        case 12:
        case 14: {
            const cur = pickCurrency(rng);
            const paid = paidFor(rng, level, cur);
            const cost = level === 9 ? (cur === FCFA ? 50 * rint(rng, 3, 18) : 50 * rint(rng, 3, 9)) : price(rng, paid * 0.3, paid - 2 * cur.step, cur.step);
            const ans = paid - cost;
            const item = itemFor(rng, cost, cur);
            const f = cur.fmt;
            return moneyNumeric(
                seed,
                index,
                rng,
                `Tu paies ${item} à ${f(cost)} avec un billet de ${f(paid)}. Combien te rend-on ?`,
                ans,
                `${f(paid)} − ${f(cost)} = ${f(ans)} (car ${f(cost)} + ${f(ans)} = ${f(paid)})`,
                [changeError(paid, cost), ans + 100, ans - 100],
                null,
                false,
                cur,
            );
        }
        case 13: {
            // Euros seulement : quatre paniers en francs CFA dépasseraient la longueur d’énoncé autorisée.
            const base = price(rng, 400, 900);
            const totals = [...new Set([base, base + choose(rng, [-30, 30, -20, 20]), Math.floor(base / 100) * 100 + Number(String(base % 100).padStart(2, '0').split('').reverse().join('')), base + choose(rng, [-110, 110, 200])])];
            if (totals.length < 4 || totals.some((t) => t <= 100)) return null;
            const labels = ['A', 'B', 'C', 'D'];
            const parts = totals.map((t, i) => {
                const a = price(rng, 100, t - 100);
                return `${labels[i]} : ${fmtEuro(a)} + ${fmtEuro(t - a)}`;
            });
            const wantMin = rng() < 0.6;
            const target = wantMin ? Math.min(...totals) : Math.max(...totals);
            const ansLabel = `Panier ${labels[totals.indexOf(target)]}`;
            return choiceQuestion(seed, index, rng, {
                prompt: `${parts.join(' · ')}. Quel panier coûte le ${wantMin ? 'moins' : 'plus'} cher ?`,
                answer: ansLabel,
                distractors: labels.map((l) => `Panier ${l}`).filter((l) => l !== ansLabel),
                explanation: `Totaux : ${totals.map((t, i) => `${labels[i]} = ${fmtEuro(t)}`).join(', ')}`,
            });
        }
        default: {
            if (rng() < 0.3) return moneyLevel(seed, index, rng, choose(rng, [11, 12, 13, 14]));
            const cur = pickCurrency(rng);
            const fc = cur === FCFA;
            const budget = fc ? 500 * rint(rng, 4, 10) : 100 * rint(rng, 10, 20);
            const picks = shuffle(rng, cur.items.filter(([, , hi]) => hi <= (fc ? 1500 : 600))).slice(0, 3);
            const ps = picks.map(([, lo, hi]) => price(rng, lo, hi, cur.step));
            const s = ps.reduce((a, b) => a + b, 0);
            if (s >= budget) return null;
            const ans = budget - s;
            const f = cur.fmt;
            return moneyNumeric(
                seed,
                index,
                rng,
                `Tu as ${f(budget)}. Tu achètes 3 articles à ${f(ps[0] as number)}, ${f(ps[1] as number)} et ${f(ps[2] as number)}. Combien te reste-t-il ?`,
                ans,
                `${ps.map(f).join(' + ')} = ${f(s)} ; ${f(budget)} − ${f(s)} = ${f(ans)}`,
                [s, changeError(budget, s), ans + 100],
                null,
                false,
                cur,
            );
        }
    }
}

export function generateMoney(level: number, seed: string): GeneratedQuestion[] {
    return generateUnique(seed, (rng, index) => {
        const q = moneyLevel(seed, index, rng, level);
        return q && q.prompt.length <= 140 ? q : null;
    });
}
