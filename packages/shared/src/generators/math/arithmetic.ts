/**
 * Calcul : ADD, SUB, MUL, DIV, MIX, TAB (06) et COMP10, DOUBLE (06b-§A).
 * Plages par niveau = tableaux de la spec. Distracteurs 06-§4 : voisins ±1/±2/±3, ±10 si > 20,
 * erreurs opératoires (retenue oubliée, a×(b+1)…), inversion des chiffres, jamais négatifs.
 */
import type { GeneratedQuestion } from '../../types/index.js';
import { generateUnique } from '../common.js';
import type { Rng } from '../rng.js';
import { numericQuestion } from './build.js';
import { choose, fmtEuro, fmtFcfa, fmtInt, fmtTenths, fmtUnits, NBSP, rint } from './format.js';

// ---------------------------------------------------------------------------------------------------------------
// Problèmes élémentaires (réutilisés par MIX)
// ---------------------------------------------------------------------------------------------------------------

export interface OpProblem {
    /** Calcul sans « = ? » (ex : `23 + 47`). */
    text: string;
    answer: number;
    extra: number[];
    explanation: string;
    allowLeak?: boolean;
}

const digit = (n: number, place: number) => Math.floor(n / place) % 10;
export const range = (a: number, b: number): number[] => Array.from({ length: b - a + 1 }, (_, i) => a + i);

function invertDigits(n: number): number[] {
    const s = String(n);
    return s.length === 2 && s[0] !== s[1] && s[1] !== '0' ? [Number(s[1] + s[0])] : [];
}

export function explainAdd(a: number, b: number): string {
    const s = a + b;
    const head = `${fmtInt(a)} + ${fmtInt(b)} = ${fmtInt(s)}`;
    if (a < 10 && b < 10) return head;
    if (a < 10 || b < 10) {
        const big = Math.max(a, b);
        const small = Math.min(a, b);
        return `${head} : on part de ${fmtInt(big)} et on avance de ${small}`;
    }
    // Comme pour la soustraction : on ajoute au plus grand nombre les centaines, puis les dizaines, puis les unités de l’autre.
    const big = Math.max(a, b);
    const small = Math.min(a, b);
    const steps: string[] = [];
    let cur = big;
    for (const p of [100, 10, 1]) {
        const part = p === 100 ? Math.floor(small / 100) * 100 : digit(small, p) * p;
        if (part === 0) continue;
        steps.push(`${fmtInt(cur)} + ${fmtInt(part)} = ${fmtInt(cur + part)}`);
        cur += part;
    }
    return steps.length > 1 ? `${head} : ${steps.join(', ')}` : head;
}

export function explainSub(a: number, b: number): string {
    const head = `${fmtInt(a)} − ${fmtInt(b)} = ${fmtInt(a - b)}`;
    if (b < 10) return head;
    const steps: string[] = [];
    let cur = a;
    for (const p of [100, 10, 1]) {
        const part = p === 100 ? Math.floor(b / 100) * 100 : digit(b, p) * p;
        if (part === 0) continue;
        steps.push(`${fmtInt(cur)} − ${fmtInt(part)} = ${fmtInt(cur - part)}`);
        cur -= part;
    }
    return steps.length > 1 ? `${head} : ${steps.join(', ')}` : head;
}

export function explainMul(a: number, b: number): string {
    const p = a * b;
    const head = `${fmtInt(a)} × ${fmtInt(b)} = ${fmtInt(p)}`;
    if (a <= 12 && b <= 12) return head;
    // On décompose le facteur à 2 chiffres (le plus grand si les deux en ont 2).
    const [big, small] = b > a ? [b, a] : [a, b];
    const tens = Math.floor(big / 10) * 10;
    const units = big % 10;
    if (units === 0) return `${head} : ${Math.floor(big / 10)} × ${small} = ${Math.floor(big / 10) * small}, puis × 10`;
    return `${head} : ${tens} × ${small} = ${fmtInt(tens * small)}, ${units} × ${small} = ${fmtInt(units * small)}`;
}

function addProblem(a: number, b: number): OpProblem {
    const s = a + b;
    const carry = (a % 10) + (b % 10) >= 10;
    return {
        text: `${fmtInt(a)} + ${fmtInt(b)}`,
        answer: s,
        extra: [s + 1, ...(carry ? [s - 10] : []), ...invertDigits(s), ...(s >= 10 ? [s + 10] : [])],
        explanation: explainAdd(a, b),
    };
}

function subProblem(a: number, b: number): OpProblem {
    const d = a - b;
    // Erreur classique « petit chiffre ôté du grand » colonne par colonne (53 − 27 → 34).
    let naive = 0;
    for (const p of [1, 10, 100]) naive += Math.abs(digit(a, p) - digit(b, p)) * p;
    return {
        text: `${fmtInt(a)} − ${fmtInt(b)}`,
        answer: d,
        extra: [Math.abs(d - 2), naive, d + 10, ...invertDigits(d)],
        explanation: explainSub(a, b),
    };
}

function mulProblem(a: number, b: number): OpProblem {
    const p = a * b;
    return {
        text: `${fmtInt(a)} × ${fmtInt(b)}`,
        answer: p,
        extra: [a * (b + 1), a * (b - 1), (a + 1) * b, a + b, ...invertDigits(p)],
        explanation: explainMul(a, b),
    };
}

function divProblem(b: number, q: number): OpProblem {
    const a = b * q;
    return {
        text: `${fmtInt(a)} ÷ ${b}`,
        answer: q,
        extra: [Math.round((a + 10) / b), q + 10, b === q ? q + 1 : b],
        explanation: `${fmtInt(a)} ÷ ${b} = ${q} car ${b} × ${q} = ${fmtInt(a)}`,
        allowLeak: q === b,
    };
}

// ---------------------------------------------------------------------------------------------------------------
// ADD — 06 tableau ADD
// ---------------------------------------------------------------------------------------------------------------

const ADD_RANGES: ReadonlyArray<readonly [number, number, number, number]> = [
    [1, 5, 1, 5],
    [1, 7, 1, 7],
    [2, 10, 2, 10],
    [5, 15, 5, 15],
    [5, 20, 5, 20],
    [10, 30, 10, 30],
    [10, 50, 10, 50],
    [15, 60, 10, 40],
    [20, 70, 20, 70],
    [20, 99, 10, 50],
    [50, 150, 20, 80],
    [50, 200, 50, 100],
    [100, 300, 50, 150],
    [100, 400, 100, 200],
    [100, 500, 100, 300],
];

export function drawAdd(rng: Rng, level: number): OpProblem {
    const [aMin, aMax, bMin, bMax] = ADD_RANGES[level - 1] as readonly [number, number, number, number];
    for (let i = 0; ; i++) {
        const a = rint(rng, aMin, aMax);
        const b = rint(rng, bMin, bMax);
        const s = a + b;
        const unitCarry = (a % 10) + (b % 10) >= 10;
        const tensCarry = (Math.floor(a / 10) % 10) + (Math.floor(b / 10) % 10) + (unitCarry ? 1 : 0) >= 10;
        if (level === 1 && s > 10) continue; // contraintes strictes de la spec
        if (level === 2 && s > 12) continue;
        if (i < 30) {
            if (level === 3 && unitCarry && rng() < 0.8) continue; // sans retenue prioritaire
            if (level === 15 && !(unitCarry && tensCarry) && rng() < 0.7) continue; // double retenue fréquente
        }
        return addProblem(a, b);
    }
}

export function generateAdd(level: number, seed: string): GeneratedQuestion[] {
    return generateUnique(seed, (rng, index) => {
        const p = drawAdd(rng, level);
        return numericQuestion(seed, index, rng, { prompt: `${p.text} = ?`, ...p });
    });
}

// ---------------------------------------------------------------------------------------------------------------
// SUB — 06 tableau SUB (toujours a ≥ b)
// ---------------------------------------------------------------------------------------------------------------

const SUB_RANGES: ReadonlyArray<readonly [number, number, number, number]> = [
    [2, 6, 1, 5],
    [3, 10, 1, 8],
    [5, 15, 1, 10],
    [10, 20, 5, 15],
    [10, 30, 5, 20],
    [20, 40, 10, 25],
    [20, 60, 10, 30],
    [30, 80, 15, 40],
    [40, 99, 20, 50],
    [50, 99, 20, 60],
    [100, 200, 20, 90],
    [100, 250, 50, 120],
    [150, 350, 50, 150],
    [200, 500, 100, 250],
    [200, 600, 100, 300],
];

export function drawSub(rng: Rng, level: number): OpProblem {
    const [aMin, aMax, bMin, bMax] = SUB_RANGES[level - 1] as readonly [number, number, number, number];
    for (let i = 0; ; i++) {
        let a = rint(rng, aMin, aMax);
        let b = rint(rng, bMin, bMax);
        if (b > a) [a, b] = [b, a];
        if (a === 2 * b) continue; // 10 − 5 = 5 : la réponse serait écrite dans l'énoncé
        if (level === 1 && a - b > 5) continue;
        const unitBorrow = a % 10 < b % 10;
        const tensBorrow = (Math.floor(a / 10) % 10) - (unitBorrow ? 1 : 0) < Math.floor(b / 10) % 10;
        if (i < 30) {
            if (level === 3 && unitBorrow && rng() < 0.8) continue; // sans emprunt prioritaire
            if (level === 7 && !unitBorrow && rng() < 0.7) continue; // avec emprunt
            if (level === 15 && !(unitBorrow && tensBorrow) && rng() < 0.7) continue; // double emprunt
        }
        return subProblem(a, b);
    }
}

export function generateSub(level: number, seed: string): GeneratedQuestion[] {
    return generateUnique(seed, (rng, index) => {
        const p = drawSub(rng, level);
        return numericQuestion(seed, index, rng, { prompt: `${p.text} = ?`, ...p });
    });
}

// ---------------------------------------------------------------------------------------------------------------
// MUL — 06 tableau MUL
// ---------------------------------------------------------------------------------------------------------------

function tablePairs(tables: number[], mMin: number, mMax: number): Array<[number, number]> {
    const out: Array<[number, number]> = [];
    for (const t of tables) for (let m = mMin; m <= mMax; m++) out.push([t, m]);
    return out;
}

function mulPairs(level: number): Array<[number, number]> {
    switch (level) {
        case 1:
            return [...tablePairs([2], 2, 5), ...tablePairs([3], 2, 3)];
        case 2:
            return tablePairs([2, 3], 2, 5);
        case 3:
            return tablePairs([2, 3, 4], 2, 5);
        case 4:
            return tablePairs(range(2, 5), 2, 6);
        case 5:
            return tablePairs(range(2, 5), 2, 9);
        case 6:
            return tablePairs(range(2, 6), 2, 9);
        case 7:
            return tablePairs(range(2, 7), 2, 10);
        case 8:
            return tablePairs(range(2, 8), 2, 10);
        case 9:
            return tablePairs(range(2, 9), 2, 10);
        case 10:
            // Bilan des tables : pondéré vers les tables difficiles (6 à 9 en double), jamais « 2 × 2 ».
            return [...tablePairs(range(6, 9), 3, 10), ...tablePairs(range(6, 9), 3, 10), ...tablePairs(range(3, 5), 6, 10)];
        case 11:
            return [...tablePairs([11], 2, 12), ...tablePairs([12], 2, 10)];
        case 12:
            return [[12, 12], ...tablePairs([13], 2, 10)];
        case 13:
            return tablePairs(range(12, 19), 3, 9);
        case 14:
            return tablePairs(range(20, 30), 3, 9);
        default:
            return tablePairs(range(12, 19), 13, 19);
    }
}

export function drawMul(rng: Rng, level: number, pairs = mulPairs(level)): OpProblem {
    const [t, m] = choose(rng, pairs);
    // Commutativité : ordre au hasard pour les tables (L1-12).
    const [a, b] = level <= 12 && rng() < 0.5 ? [m, t] : [t, m];
    return mulProblem(a, b);
}

export function generateMul(level: number, seed: string): GeneratedQuestion[] {
    return generateUnique(seed, (rng, index) => {
        const p = drawMul(rng, level);
        return numericQuestion(seed, index, rng, { prompt: `${p.text} = ?`, ...p });
    });
}

// ---------------------------------------------------------------------------------------------------------------
// DIV — 06 tableau DIV (exacte : a = b × q)
// ---------------------------------------------------------------------------------------------------------------

const DIV_RANGES: ReadonlyArray<readonly [number, number, number, number]> = [
    [2, 2, 2, 3],
    [2, 3, 2, 4],
    [2, 4, 2, 5],
    [2, 5, 3, 6],
    [2, 5, 4, 8],
    [3, 6, 4, 9],
    [4, 7, 4, 9],
    [4, 8, 5, 9],
    [5, 9, 5, 10],
    [6, 10, 6, 10],
    [6, 11, 7, 11],
    [7, 12, 7, 12],
    [11, 13, 8, 13],
    [12, 15, 8, 14],
    [12, 19, 11, 15],
];

/**
 * Couples (b, q) du niveau, sans q = b (sinon la réponse est écrite dans l'énoncé : 9 ÷ 3 = 3).
 * Si la plage spec offre moins de 3 calculs distincts (L1 : 4 ÷ 2, 6 ÷ 2), q est élargi vers le haut
 * juste assez pour 3 questions uniques par bloc.
 */
export function divPairs(bMin: number, bMax: number, qMin: number, qMax: number): Array<[number, number]> {
    for (let hi = qMax; ; hi++) {
        const out: Array<[number, number]> = [];
        for (let b = bMin; b <= bMax; b++) for (let q = qMin; q <= hi; q++) if (q !== b) out.push([b, q]);
        if (out.length >= 3) return out;
    }
}

export function drawDiv(rng: Rng, level: number): OpProblem {
    const [bMin, bMax, qMin, qMax] = DIV_RANGES[level - 1] as readonly [number, number, number, number];
    const [b, q] = choose(rng, divPairs(bMin, bMax, qMin, qMax));
    return divProblem(b, q);
}

export function generateDiv(level: number, seed: string): GeneratedQuestion[] {
    return generateUnique(seed, (rng, index) => {
        const p = drawDiv(rng, level);
        return numericQuestion(seed, index, rng, { prompt: `${p.text} = ?`, ...p, min: 1 });
    });
}

// ---------------------------------------------------------------------------------------------------------------
// MIX — opérations débloquées par palier, énoncé préfixé par un picto
// ---------------------------------------------------------------------------------------------------------------

type MixOp = 'add' | 'sub' | 'mul' | 'div';
const MIX_PICTO: Record<MixOp, string> = { add: '➕', sub: '➖', mul: '✖️', div: '➗' };

export function generateMix(level: number, seed: string): GeneratedQuestion[] {
    const ops: MixOp[] = level <= 3 ? ['add', 'sub'] : level <= 6 ? ['add', 'sub', 'mul'] : ['add', 'sub', 'mul', 'div'];
    return generateUnique(seed, (rng, index) => {
        const op = choose(rng, ops);
        let p: OpProblem;
        if (op === 'add') p = drawAdd(rng, level);
        else if (op === 'sub') p = drawSub(rng, level);
        else if (op === 'mul') {
            // L4-6 : tables 2-5 ; L7-10 : tables 2-9 ; L11+ : plages MUL du niveau.
            if (level <= 6) p = drawMul(rng, level, tablePairs(range(2, 5), 2, 10));
            else if (level <= 10) p = drawMul(rng, level, tablePairs(range(2, 9), 2, 9));
            else p = drawMul(rng, level);
        } else {
            p = level <= 10 ? divProblem(...choose(rng, divPairs(2, 9, 2, 9))) : drawDiv(rng, level);
        }
        return numericQuestion(seed, index, rng, { prompt: `${MIX_PICTO[op]} ${p.text} = ?`, ...p, min: op === 'div' ? 1 : 0 });
    });
}

// ---------------------------------------------------------------------------------------------------------------
// TAB — tables par cœur (06 tableau TAB)
// ---------------------------------------------------------------------------------------------------------------

const TAB_TABLES: number[][] = [
    [2],
    [3],
    [4],
    [5],
    [6],
    range(2, 6),
    [7],
    [8],
    [9],
    range(2, 10),
    [11],
    [12],
    [13],
    [11, 12, 13],
    range(2, 13),
];
const TAB_MIXED = new Set([6, 10, 14, 15]);
/** Tables les plus difficiles, privilégiées au bilan final (L15). */
const TAB_HARD = [6, 7, 8, 9, 12];

export function generateTab(level: number, seed: string): GeneratedQuestion[] {
    const tables = TAB_TABLES[level - 1] as number[];
    return generateUnique(seed, (rng, index) => {
        const hard = level === 15 && rng() < 0.7;
        const t = hard ? choose(rng, TAB_HARD) : choose(rng, tables);
        // L15 : multiplicateurs ≥ 3 (≥ 6 pour les petites tables), pas de « 2 × 2 » au bilan.
        const m = level === 15 ? rint(rng, t <= 5 ? 6 : 3, 10) : rint(rng, 2, 10);
        const p = t * m;
        const tip = t === 9 ? ` (10 × ${m} − ${m})` : '';
        // Format « t × ? = p » (facteur manquant) dans les niveaux mélangés, sinon `t × m` ou `m × t`.
        if (TAB_MIXED.has(level) && rng() < 1 / 3) {
            const left = rng() < 0.5;
            return numericQuestion(seed, index, rng, {
                prompt: left ? `${t} × ? = ${fmtInt(p)}` : `? × ${t} = ${fmtInt(p)}`,
                answer: m,
                extra: [m + 1, m - 1, p - t],
                min: 1,
                explanation: `${t} × ${m} = ${fmtInt(p)}${tip}`,
            });
        }
        const [a, b] = rng() < 0.5 ? [t, m] : [m, t];
        return numericQuestion(seed, index, rng, {
            prompt: `${a} × ${b} = ?`,
            answer: p,
            extra: [t * (m + 1), t * (m - 1), ...invertDigits(p)],
            explanation: `${a} × ${b} = ${fmtInt(p)}${tip}`,
        });
    });
}

// ---------------------------------------------------------------------------------------------------------------
// COMP10 — compléments (06b tableau COMP10)
// ---------------------------------------------------------------------------------------------------------------

/** Erreurs classiques de complément : chaque chiffre complété à 10 (45 → 65) ou à 9 (45 → 54). */
function complementErrors(n: number, target: number): number[] {
    const width = String(target).length - 1;
    if (!/^10+$/.test(String(target))) return [];
    const s = String(n).padStart(width, '0');
    if (s.length !== width) return [];
    const to10 = Number([...s].map((d) => (d === '0' ? '0' : String(10 - Number(d)).slice(-1))).join(''));
    const to9 = Number([...s].map((d) => String(9 - Number(d))).join(''));
    return [to10, to9].filter((x) => x !== target - n && x > 0);
}

interface CompSpec {
    target: number;
    n: number;
    /** Unités → texte (entier, dixièmes, centimes, minutes). */
    fmt: (u: number) => string;
    step: number;
}

function compQuestion(seed: string, index: number, rng: Rng, c: CompSpec, reversed: boolean, tight: boolean) {
    const ans = c.target - c.n;
    const left = reversed ? `? + ${c.fmt(c.n)}` : `${c.fmt(c.n)} + ?`;
    return numericQuestion(seed, index, rng, {
        prompt: `${left} = ${c.fmt(c.target)}`,
        answer: ans,
        fmt: c.fmt,
        step: c.step,
        min: c.step,
        max: c.target,
        extra: [...(tight ? [] : [c.n]), ...complementErrors(c.n, c.target).filter((x) => x % c.step === 0), ans + 10 * c.step, ans - 10 * c.step],
        offsets: tight ? [1, -1, 2, -2, 10, -10] : undefined,
        explanation: `${c.fmt(c.n)} + ${c.fmt(ans)} = ${c.fmt(c.target)}`,
    });
}

function compDraw(rng: Rng, level: number): CompSpec {
    const int = (target: number, n: number): CompSpec => ({ target, n, fmt: fmtInt, step: 1 });
    const pickNot = (cands: number[], half: number) => choose(rng, cands.filter((x) => x !== half));
    switch (level) {
        case 1:
        case 2:
            return int(10, pickNot(range(1, 9), 5));
        case 3:
            return int(20, pickNot(range(2, 18), 10));
        case 4:
            return int(100, pickNot(range(1, 9).map((x) => x * 10), 50));
        case 5:
        case 10:
            return int(100, choose(rng, range(11, 89).filter((x) => x % 10 !== 0)));
        case 6:
            return int(50, pickNot(range(11, 49), 25));
        case 7:
            return int(1000, pickNot(range(1, 9).map((x) => x * 100), 500));
        case 8:
            return int(1000, choose(rng, range(11, 99).map((x) => x * 10).filter((x) => x % 100 !== 0)));
        case 9:
        case 14:
            return int(1000, choose(rng, range(101, 989).filter((x) => x % 10 !== 0)));
        case 11: {
            // Décimaux à 1 : dixièmes (0,7) ou centièmes multiples de 5 (0,35).
            if (rng() < 0.6) return { target: 10, n: pickNot(range(1, 9), 5), fmt: fmtTenths, step: 1 };
            return {
                target: 100,
                n: choose(rng, range(1, 19).map((x) => x * 5).filter((x) => x % 10 !== 0)),
                fmt: (u) => fmtUnits(u, 2),
                step: 5,
            };
        }
        case 12:
            // Monnaie : complément à 5 € ou à 1 000 FCFA (pièces de 25 F), choisi par la graine.
            if (rng() < 0.5) return { target: 1000, n: pickNot(range(1, 39).map((x) => x * 25), 500), fmt: fmtFcfa, step: 25 };
            return { target: 500, n: pickNot(range(1, 49).map((x) => x * 10), 250), fmt: fmtEuro, step: 10 };
        case 13:
            return { target: 60, n: pickNot(range(1, 11).map((x) => x * 5), 30), fmt: (m) => `${m}${NBSP}min`, step: 5 };
        default:
            return compDraw(rng, rint(rng, 1, 14));
    }
}

export function generateComp10(level: number, seed: string): GeneratedQuestion[] {
    return generateUnique(seed, (rng, index) => {
        const c = compDraw(rng, level);
        const reversed = level === 2 || ((level === 10 || level === 15) && rng() < 0.5);
        return compQuestion(seed, index, rng, c, reversed, level === 14);
    });
}

// ---------------------------------------------------------------------------------------------------------------
// DOUBLE — doubles, moitiés, triples… (06b tableau DOUBLE)
// ---------------------------------------------------------------------------------------------------------------

type DoubleKind = 'double' | 'moitie' | 'triple' | 'tiers' | 'quadruple' | 'quart';

interface DoubleSpec {
    kind: DoubleKind;
    /** Nombre de départ en dixièmes (pour les décimaux L11-12). */
    tenths: number;
}

const FACTOR: Record<DoubleKind, number> = { double: 2, moitie: 1 / 2, triple: 3, tiers: 1 / 3, quadruple: 4, quart: 1 / 4 };
const LABEL: Record<DoubleKind, string> = {
    double: 'le double',
    moitie: 'la moitié',
    triple: 'le triple',
    tiers: 'le tiers',
    quadruple: 'le quadruple',
    quart: 'le quart',
};

function doubleDraw(rng: Rng, level: number): DoubleSpec {
    const d = (kind: DoubleKind, n: number): DoubleSpec => ({ kind, tenths: n * 10 });
    const evens = (a: number, b: number) => range(a, b).filter((x) => x % 2 === 0);
    switch (level) {
        case 1:
            return d('double', rint(rng, 1, 5));
        case 2:
            return d('moitie', choose(rng, evens(4, 10)));
        case 3:
            return d('double', rint(rng, 6, 10));
        case 4:
            return d('moitie', choose(rng, evens(6, 20)));
        case 5:
            return d('double', rint(rng, 11, 20));
        case 6:
            return d('moitie', choose(rng, evens(20, 50)));
        case 7:
            return d('triple', rint(rng, 2, 10));
        case 8:
            return d('tiers', 3 * rint(rng, 2, 10));
        case 9:
            return d('double', 5 * rint(rng, 5, 20));
        case 10:
            return d('moitie', choose(rng, evens(100, 200)));
        case 11:
            return { kind: 'double', tenths: choose(rng, range(1, 99).filter((x) => x % 10 !== 0 && (x % 10 === 5 || x < 50))) };
        case 12:
            return { kind: 'moitie', tenths: choose(rng, range(3, 19).filter((x) => x % 2 === 1)) * 10 };
        case 13:
            return d('quadruple', rint(rng, 3, 15));
        case 14:
            return d('quart', 4 * rint(rng, 3, 15));
        default: {
            const kind = choose(rng, ['double', 'moitie', 'triple', 'tiers'] as const);
            if (kind === 'double' || kind === 'triple') return d(kind, rint(rng, 11, 40));
            return d(kind, (kind === 'moitie' ? 2 : 3) * rint(rng, 11, 40));
        }
    }
}

function explainDouble(kind: DoubleKind, n: string, r: string, rTenths: number): string {
    switch (kind) {
        case 'double':
            return `Le double de ${n}, c’est ${n} + ${n} = ${r}`;
        case 'moitie':
            return `La moitié de ${n}, c’est ${r} car ${r} + ${r} = ${n}`;
        case 'triple':
            return `Le triple de ${n}, c’est ${n} + ${n} + ${n} = ${r}`;
        case 'tiers':
            return `Le tiers de ${n}, c’est ${r} car 3 × ${r} = ${n}`;
        case 'quadruple':
            return `Le quadruple de ${n}, c’est le double du double : ${fmtTenths(rTenths / 2)} puis ${r}`;
        default:
            return `Le quart de ${n}, c’est la moitié de la moitié : ${fmtTenths(rTenths * 2)} puis ${r}`;
    }
}

export function generateDouble(level: number, seed: string): GeneratedQuestion[] {
    return generateUnique(seed, (rng, index) => {
        const s = doubleDraw(rng, level);
        const res = Math.round(s.tenths * FACTOR[s.kind]);
        const n = fmtTenths(s.tenths);
        const decimal = s.tenths % 10 !== 0 || res % 10 !== 0;
        const step = decimal ? 5 : 10;
        const extra = [s.tenths * 2, Math.round(s.tenths / 2), s.tenths * 3, res + 100, res - 100, ...(s.kind === 'double' ? [s.tenths + 20] : [])].filter(
            (x) => x % step === 0,
        );
        return numericQuestion(seed, index, rng, {
            prompt: `${LABEL[s.kind].startsWith('la ') ? 'Quelle' : 'Quel'} est ${LABEL[s.kind]} de ${n} ?`,
            answer: res,
            fmt: fmtTenths,
            step,
            min: step,
            extra,
            explanation: explainDouble(s.kind, n, fmtTenths(res), res),
        });
    });
}
