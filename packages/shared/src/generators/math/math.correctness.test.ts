/**
 * Justesse mathématique : chaque réponse est recalculée indépendamment à partir de l’énoncé et du visuel
 * (sans réutiliser le code des générateurs). Un vérificateur renvoie `null` quand il ne reconnaît pas la forme de
 * la question ; on exige alors une couverture minimale par code pour que les tests restent significatifs.
 */
import { describe, expect, it } from 'vitest';
import { MATH_CODES, type GeneratedQuestion, type MathCode } from '../../types/index.js';
import { MATH_GENERATORS } from './index.js';

const SEEDS = 40;
const EPS = 1e-9;

// ----------------------------------------------------------------------------------------------------------------
// Lecture des nombres et grandeurs écrits à la française
// ----------------------------------------------------------------------------------------------------------------

const N = '(\\d[\\d\\u00A0\\u202F]*(?:,\\d+)?)';
const SP = '[\\s\\u00A0\\u202F]';

/** « 1 234,5 » → 1234.5 (espaces insécables et unités ignorées). */
function num(s: string): number {
    return Number(s.replace(/[^\d,]/g, '').replace(',', '.'));
}

/** « 9 h 05 » → « 9h05 », « 7 h » → « 7h » (forme compacte lue par les vérificateurs). */
function hm(s: string): string {
    return s.replace(/(\d+)[\s\u00A0\u202F]h[\s\u00A0\u202F](\d\d)(?!\d)/g, '$1h$2').replace(/(\d+)[\s\u00A0\u202F]h(?![\p{L}\d])/gu, '$1h');
}

/** Valeur d’un nombre, d’une fraction « a/b », d’une heure « 9 h 05 », d’une durée « 45 min » ou d’une longueur « 1 m 30 cm ». */
function value(s: string): number {
    const t = hm(s.trim());
    let m = /^(\d+)\/(\d+)$/.exec(t);
    if (m) return Number(m[1]) / Number(m[2]);
    m = /^(\d+)h(\d*)$/.exec(t);
    if (m) return Number(m[1]) * 60 + Number(m[2] || 0);
    if (/^\d+\s?min$/.test(t.replace(/\u00A0/g, ' '))) return num(t);
    const q = quantity(t);
    if (q) return q.v;
    return num(t);
}

const UNITS: Record<string, [string, number]> = {
    mm: ['L', 1],
    cm: ['L', 10],
    m: ['L', 1000],
    km: ['L', 1_000_000],
    g: ['M', 1],
    kg: ['M', 1000],
    mL: ['V', 1],
    cL: ['V', 10],
    L: ['V', 1000],
};

/** Somme de grandeurs « 3 kg + 500 g », « 1 m 14 cm » → valeur en unité de base, ou null. */
function quantity(s: string): { dim: string; v: number } | null {
    const re = new RegExp(`${N}${SP}(mm|cm|m|km|g|kg|mL|cL|L)(?![\\wé²³])`, 'g');
    const rest = s.replace(re, '').replace(/[+\s\u00A0]/g, '');
    if (rest !== '') return null;
    let dim = '';
    let v = 0;
    for (const m of s.matchAll(re)) {
        const [d, f] = UNITS[m[2] as string] as [string, number];
        if (dim && dim !== d) return null;
        dim = d;
        v += num(m[1] as string) * f;
    }
    return dim ? { dim, v } : null;
}

/** « 1,50 € » → 150 ; « 70 centimes » → 70 (centimes) ; « 1 500 FCFA » → 1500 (francs). */
function money(s: string): number {
    const t = s.replace(/\u00A0/g, ' ').trim();
    if (/ centimes?$/.test(t) || / FCFA$/.test(t)) return num(t);
    return Math.round(num(t) * 100);
}

const near = (a: number, b: number) => Math.abs(a - b) < EPS * Math.max(1, Math.abs(b)) * 1e3;

// ----------------------------------------------------------------------------------------------------------------
// Vérificateurs génériques
// ----------------------------------------------------------------------------------------------------------------

type Verdict = boolean | null;

/** « a op b = ? », « a + ? = c », « ? × b = c », « a + b + ? = c » (unités €, min, ° tolérées). */
function arithmetic(q: GeneratedQuestion): Verdict {
    const p = q.prompt
        .replace(/^[^\d?]+(?=[\d?])/u, '')
        .replace(/\u00A0(€|FCFA|min)|°/g, '')
        .trim();
    const ans = num(q.answer.replace(/\u00A0(€|FCFA|min)|°/g, ''));
    const ops: Record<string, (a: number, b: number) => number> = {
        '+': (a, b) => a + b,
        '−': (a, b) => a - b,
        '×': (a, b) => a * b,
        '÷': (a, b) => a / b,
    };
    let m = new RegExp(`^${N} ([+−×÷]) ${N} = \\?$`).exec(p);
    if (m) return near((ops[m[2] as string] as (a: number, b: number) => number)(num(m[1] as string), num(m[3] as string)), ans);
    m = new RegExp(`^${N} ([+×]) \\? = ${N}$`).exec(p);
    if (m) return m[2] === '+' ? near(num(m[3] as string) - num(m[1] as string), ans) : near(num(m[3] as string) / num(m[1] as string), ans);
    m = new RegExp(`^\\? ([+×]) ${N} = ${N}$`).exec(p);
    if (m) return m[1] === '+' ? near(num(m[3] as string) - num(m[2] as string), ans) : near(num(m[3] as string) / num(m[2] as string), ans);
    m = new RegExp(`^${N} \\+ ${N} \\+ \\? = ${N}$`).exec(p);
    if (m) return near(num(m[3] as string) - num(m[1] as string) - num(m[2] as string), ans);
    return null;
}

/** « Quel est le plus grand nombre ? », « Quelle fraction est la plus petite ? »… : la réponse est l’extrême unique des options. */
function extreme(q: GeneratedQuestion): Verdict {
    const m = /(plus grand|plus petit|plus petite|plus grande)\b/.exec(q.prompt);
    if (!m || !/^Quel(le)? (est|fraction)/.test(q.prompt)) return null;
    const vals = q.options.map(value);
    if (vals.some((v) => Number.isNaN(v))) return null;
    const target = m[1]?.startsWith('plus grand') ? Math.max(...vals) : Math.min(...vals);
    return vals.filter((v) => near(v, target)).length === 1 && near(value(q.answer), target);
}

/** « Quelle phrase est vraie ? L … R » : seule la bonne relation est vraie. */
function relation(q: GeneratedQuestion): Verdict {
    if (!q.prompt.startsWith('Quelle phrase est vraie ?')) return null;
    const truth = (stmt: string): boolean | null => {
        const m = /^(.+) ([<>=≠]) (.+)$/.exec(stmt);
        if (!m) return null;
        const a = value(m[1] as string);
        const b = value(m[3] as string);
        if (Number.isNaN(a) || Number.isNaN(b)) return null;
        return m[2] === '<' ? a < b - EPS : m[2] === '>' ? a > b + EPS : m[2] === '=' ? near(a, b) : !near(a, b);
    };
    const verdicts = q.options.map((o) => ({ o, t: truth(o) }));
    if (verdicts.some((v) => v.t === null)) return null;
    return verdicts.every(({ o, t }) => t === (o === q.answer));
}

/** « Range du plus petit au plus grand : a ; b ; c ». */
function order(q: GeneratedQuestion): Verdict {
    const m = /^Range du plus (petit|grand) au plus (?:grand|petit) : (.+)$/.exec(q.prompt);
    if (!m) return null;
    const items = (m[2] as string).split(' ; ');
    const asc = m[1] === 'petit';
    const sorted = [...items].sort((a, b) => (asc ? value(a) - value(b) : value(b) - value(a)));
    return q.answer === sorted.join(asc ? ' < ' : ' > ');
}

// ----------------------------------------------------------------------------------------------------------------
// Vérificateurs par domaine
// ----------------------------------------------------------------------------------------------------------------

function verifyDouble(q: GeneratedQuestion): Verdict {
    const m = new RegExp(`(double|moitié|triple|tiers|quadruple|quart) de ${N} \\?`).exec(q.prompt);
    if (!m) return null;
    const f: Record<string, number> = { double: 2, moitié: 0.5, triple: 3, tiers: 1 / 3, quadruple: 4, quart: 0.25 };
    return near(num(m[2] as string) * (f[m[1] as string] as number), num(q.answer));
}

function verifyNumbers(q: GeneratedQuestion): Verdict {
    const a = q.asset;
    let m = new RegExp(`Entre (?:quels|quelles) (dizaines|centaines|milliers) se trouve ${N} \\?`).exec(q.prompt);
    if (m) {
        const n = num(m[2] as string);
        const step = m[1] === 'dizaines' ? 10 : m[1] === 'centaines' ? 100 : 1000;
        const [lo, hi] = q.answer.split(' et ').map(num) as [number, number];
        return hi - lo === step && lo <= n && n < hi && lo % step === 0;
    }
    if (a?.type === 'fraction' && /colori/.test(q.prompt)) {
        if (/pourcentage/.test(q.prompt)) return near((a.filled / a.parts) * 100, num(q.answer));
        if (/La barre vaut 1/.test(q.prompt)) return near(a.filled / a.parts, num(q.answer));
        return q.answer === `${a.filled}/${a.parts}`;
    }
    if (a?.type === 'fraction' && /En combien de parts/.test(q.prompt)) return num(q.answer) === a.parts;
    m = new RegExp(`^(\\d+)/(\\d+) de ${N} = \\?$`).exec(q.prompt);
    if (m) return near((num(m[3] as string) * Number(m[1])) / Number(m[2]), num(q.answer));
    m = /^(\d+)\/(\d+) \+ (\d+)\/(\d+) = \?$/.exec(q.prompt);
    if (m && m[2] === m[4]) return q.answer === `${Number(m[1]) + Number(m[3])}/${m[2]}`;
    m = /^Quelle fraction est égale à (\d+)\/(\d+) \?$/.exec(q.prompt);
    if (m) {
        const v = Number(m[1]) / Number(m[2]);
        return q.options.every((o) => near(value(o), v) === (o === q.answer));
    }
    m = new RegExp(`^${N}\\u00A0% de ${N} = \\?$`).exec(q.prompt);
    if (m) return near((num(m[1] as string) * num(m[2] as string)) / 100, num(q.answer));
    m = new RegExp(`coûte ${N}\\u00A0(?:€|FCFA)\\. Il y a une remise de ${N}\\u00A0%`).exec(q.prompt);
    if (m) return near(num(m[1] as string) * (1 - num(m[2] as string) / 100), num(q.answer));
    m = /^(\S+) = combien de pour cent \?$/.exec(q.prompt);
    if (m) return near(value(m[1] as string) * 100, num(q.answer));
    m = new RegExp(`^${N}\\u00A0% = \\?$`).exec(q.prompt);
    if (m) return near(num(m[1] as string) / 100, value(q.answer));
    m = new RegExp(`^${N}\\u00A0% vaut la même chose que :$`).exec(q.prompt);
    if (m) return near(num(m[1] as string) / 100, value(q.answer));
    if (a?.type === 'numberline' && a.marks.length === 1) return near(a.marks[0] as number, value(q.answer));
    m = /^Comment écrit-on (\d+) unités? et (\d+) centièmes \?$/.exec(q.prompt);
    if (m) return near(Number(m[1]) + Number(m[2]) / 100, num(q.answer));
    m = /^Dans (\d+),(\d+), quel est le chiffre des (dixièmes|centièmes) \?$/.exec(q.prompt);
    if (m) return q.answer === (m[2] as string)[m[3] === 'dixièmes' ? 0 : 1];
    m = new RegExp(`^${N} se trouve entre :$`).exec(q.prompt);
    if (m) {
        const [lo, hi] = q.answer.split(' et ').map(num) as [number, number];
        const x = num(m[1] as string);
        return hi === lo + 1 && lo < x && x < hi;
    }
    m = new RegExp(`^Quel calcul donne le même résultat que ${N}\\u00A0% de ${N} \\?$`).exec(q.prompt);
    if (m) {
        const r = /^(\d+)\u00A0% de (\d+)$/.exec(q.answer);
        const target = (num(m[1] as string) * num(m[2] as string)) / 100;
        return !!r && near((Number(r[1]) * Number(r[2])) / 100, target) && r[1] !== m[1];
    }
    return null;
}

const minutesOf = (t: string) => value(t);

function verifyTime(q: GeneratedQuestion): Verdict {
    const a = q.asset;
    const p = hm(q.prompt).replace(/\u00A0/g, ' ');
    if (a?.type === 'clock' && /Quelle heure indique/.test(p)) {
        const m = /^(\d+)h(\d*)$/.exec(hm(q.answer));
        if (!m) return false;
        return Number(m[1]) === (a.h % 12 || 12) && Number(m[2] || 0) === a.m;
    }
    if (a?.type === 'clock' && /Quel angle forment/.test(p)) {
        const hour = 30 * (a.h % 12) + a.m / 2;
        const d = Math.abs(hour - 6 * a.m) % 360;
        return near(Math.min(d, 360 - d), num(q.answer));
    }
    let m = /Il est (\d+h\d*)\. Quelle heure sera-t-il dans (\d+) min/.exec(p);
    if (m) return minutesOf(m[1] as string) + Number(m[2]) === minutesOf(q.answer);
    m = /^(\d+h\d*) \+ (\d+) min = \?$/.exec(p);
    if (m) return minutesOf(m[1] as string) + Number(m[2]) === minutesOf(q.answer);
    m = /part à (\d+h\d*)\. Le trajet dure (\d+) min/.exec(p);
    if (m) return minutesOf(m[1] as string) + Number(m[2]) === minutesOf(q.answer);
    m = /^De (\d+h\d*) à (\d+h\d*), combien de temps/.exec(p);
    if (m) return minutesOf(m[2] as string) - minutesOf(m[1] as string) === minutesOf(q.answer);
    m = /^(\d+h\d*) = combien de minutes \?$/.exec(p);
    if (m) return minutesOf(m[1] as string) === num(q.answer);
    m = /^(\d+) min = \?$/.exec(p);
    if (m) return Number(m[1]) === minutesOf(q.answer);
    m = /^(\d+) min(?: (\d+) s)? = combien de secondes \?$/.exec(p);
    if (m) return Number(m[1]) * 60 + Number(m[2] ?? 0) === num(q.answer);
    m = /^(\d+)h, c’est quelle heure sur une horloge/.exec(p);
    if (m) return minutesOf(q.answer) === (Number(m[1]) - 12) * 60;
    const D = '(\\d+h\\d*|\\d+ min)';
    m = /Il est (\d+h\d*)\. Quelle heure (sera-t-il dans|était-il il y a) (\d+) heures?/.exec(p);
    if (m) return minutesOf(m[1] as string) + (m[2] === 'sera-t-il dans' ? 60 : -60) * Number(m[3]) === minutesOf(q.answer);
    m = new RegExp(`part à (\\d+h\\d*)\\. Le trajet dure ${D}\\.`).exec(p);
    if (m) return minutesOf(m[1] as string) + minutesOf(m[2] as string) === minutesOf(q.answer);
    m = new RegExp(`arrive à (\\d+h\\d*) après ${D} de trajet`).exec(p);
    if (m) return minutesOf(m[1] as string) - minutesOf(m[2] as string) === minutesOf(q.answer);
    m = /^(\S+) heures? (de l’après-midi|du soir), c’est :$/.exec(p);
    if (m) {
        const words = ['une', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze'];
        const h = words.indexOf((m[1] as string).toLowerCase()) + 1;
        return h > 0 ? minutesOf(q.answer) === (h + 12) * 60 : null;
    }
    return null;
}

function verifyMeasures(q: GeneratedQuestion): Verdict {
    const a = q.asset;
    if (a?.type === 'numberline' && a.marks.length === 2 && /longueur du segment/.test(q.prompt)) {
        return Math.abs((a.marks[1] as number) - (a.marks[0] as number)) === num(q.answer);
    }
    let m = /^(.+) = (?:combien de (?:mm|cm|m|km|g|kg|mL|cL|L) )?\?$/.exec(q.prompt);
    if (m) {
        const left = quantity(m[1] as string);
        const right = quantity(q.answer);
        if (left && right) return left.dim === right.dim && near(left.v, right.v);
    }
    m = new RegExp(`(?:bouteille|ruban) de ${N}${SP}(\\w+) (?:remplit combien de verres|en morceaux) de ${N}${SP}(\\w+)`).exec(q.prompt);
    if (m) {
        const whole = quantity(`${m[1]}\u00A0${m[2]}`);
        const part = quantity(`${m[3]}\u00A0${m[4]}`);
        if (whole && part) return near(whole.v / part.v, num(q.answer));
    }
    return null;
}

function verifyMoney(q: GeneratedQuestion): Verdict {
    const a = q.asset;
    if (a?.type === 'coins') return a.values.reduce((x, y) => x + y, 0) === money(q.answer);
    // Montant complet avec sa monnaie (euro ou franc CFA) : un seul groupe capturant.
    const E = `(\\d[\\d\\u00A0\\u202F]*(?:,\\d+)?\\u00A0(?:€|FCFA))`;
    const sameCurrency = (amounts: string[]) => new Set([...amounts, q.answer].map((x) => (/FCFA$/.test(x) ? 'F' : '€'))).size === 1;
    let m = new RegExp(`à ${E} avec un billet de ${E}`).exec(q.prompt);
    if (m) return sameCurrency([m[1] as string, m[2] as string]) && money(m[2] as string) - money(m[1] as string) === money(q.answer);
    m = new RegExp(`^Tu as ${E}\\. Tu achètes 3 articles à ${E}, ${E} et ${E}`).exec(q.prompt);
    if (m) {
        const amounts = [m[1], m[2], m[3], m[4]] as string[];
        const [b, x, y, z] = amounts.map(money) as [number, number, number, number];
        return sameCurrency(amounts) && b - x - y - z === money(q.answer);
    }
    if (/^Tu achètes .* Combien paies-tu \?$/.test(q.prompt)) {
        const amounts = [...q.prompt.matchAll(new RegExp(`à ${E}`, 'g'))].map((x) => x[1] as string);
        return sameCurrency(amounts) && amounts.map(money).reduce((x, y) => x + y, 0) === money(q.answer);
    }
    m = /^(\d+)\u00A0centimes = combien d’euros \?$/.exec(q.prompt);
    if (m) return Number(m[1]) === money(q.answer);
    m = /^(\d+)\u00A0€ = combien de centimes \?$/.exec(q.prompt);
    if (m) return Number(m[1]) * 100 === money(q.answer);
    m = /^Combien de pièces de (\d+)\u00A0centimes faut-il pour faire (\d+)\u00A0€ \?$/.exec(q.prompt);
    if (m) return (Number(m[2]) * 100) / Number(m[1]) === num(q.answer);
    if (/Quel panier coûte le (moins|plus) cher/.test(q.prompt)) {
        const totals = [...q.prompt.matchAll(new RegExp(`([A-D]) : ${E} \\+ ${E}`, 'g'))].map((x) => ({
            l: x[1] as string,
            t: money(`${x[2]}\u00A0€`) + money(`${x[3]}\u00A0€`),
        }));
        const want = /moins/.test(q.prompt) ? Math.min(...totals.map((x) => x.t)) : Math.max(...totals.map((x) => x.t));
        const best = totals.filter((x) => x.t === want);
        return best.length === 1 && q.answer === `Panier ${best[0]?.l}`;
    }
    return null;
}

function verifyPerimArea(q: GeneratedQuestion): Verdict {
    const a = q.asset;
    const ans = num(q.answer);
    const p = q.prompt;
    if (a?.type === 'rect' && /périmètre/.test(p)) return 2 * (a.w + a.h) === ans;
    if (a?.type === 'rect' && /aire/.test(p)) return a.w * a.h === ans && q.answer.endsWith('cm²');
    if (a?.type === 'triangle' && /périmètre/.test(p)) return a.a + a.b + a.c === ans;
    if (a?.type === 'grid' && /aire/.test(p)) return (a.filled ?? []).length === ans;
    let m = /régulier de côté (\d+)\u00A0cm/.exec(p);
    if (m) {
        const sides: Record<string, number> = { Pentagone: 5, Hexagone: 6, Octogone: 8, Carré: 4 };
        const k = sides[p.split(' ')[0] as string];
        return k ? k * Number(m[1]) === ans : null;
    }
    m = /^(\d+) carrés de côté (\d+)\u00A0cm sont collés en ligne/.exec(p);
    if (m) return (2 * Number(m[1]) + 2) * Number(m[2]) === ans;
    m = /^Un carré a des côtés de (\d+)\u00A0mm/.exec(p);
    if (m) return (4 * Number(m[1])) / 10 === ans;
    m = /^Un rectangle mesure (\d+)\u00A0mm sur (\d+)\u00A0mm/.exec(p);
    if (m) return (2 * (Number(m[1]) + Number(m[2]))) / 10 === ans;
    m = /périmètre de (\d+)\u00A0cm et une longueur de (\d+)\u00A0cm/.exec(p);
    if (m) return Number(m[1]) / 2 - Number(m[2]) === ans;
    m = /^Un carré a un périmètre de (\d+)\u00A0cm/.exec(p);
    if (m) return Number(m[1]) / 4 === ans;
    m = /^Un triangle équilatéral a un périmètre de (\d+)\u00A0cm/.exec(p);
    if (m) return Number(m[1]) / 3 === ans;
    m = /mesurent (\d+)\u00A0cm et (\d+)\u00A0cm\. Quelle est son aire/.exec(p);
    if (m) return (Number(m[1]) * Number(m[2])) / 2 === ans;
    m = /^Un carré a une aire de (\d+)\u00A0cm²/.exec(p);
    if (m) return ans * ans === Number(m[1]);
    m = /^Rectangle de (\d+)\u00A0cm sur (\d+)\u00A0cm : (quel est son périmètre|quelle est son aire)/.exec(p);
    if (m) {
        const [w, h] = [Number(m[1]), Number(m[2])];
        return /périmètre/.test(m[3] as string) ? q.answer === `${2 * (w + h)}\u00A0cm` : q.answer === `${w * h}\u00A0cm²`;
    }
    return null;
}

function verifyVol(q: GeneratedQuestion): Verdict {
    const a = q.asset;
    const p = q.prompt;
    if (a?.type === 'cubes') return a.heights.flat().reduce((x, y) => x + y, 0) === num(q.answer);
    let m = /^Un pavé mesure (\d+)\u00A0cm × (\d+)\u00A0cm × (\d+)\u00A0cm/.exec(p);
    if (m) return q.answer === `${Number(m[1]) * Number(m[2]) * Number(m[3])}\u00A0cm³`;
    m = /cube (?:a une arête de|de) (\d+)\u00A0cm/.exec(p);
    if (m) {
        const c = Number(m[1]);
        if (/Quel calcul/.test(p)) return q.answer === `${c} × ${c} × ${c}`;
        return num(q.answer) === c ** 3;
    }
    m = /volume de (\d+)\u00A0cm³ et une base de (\d+)\u00A0cm × (\d+)\u00A0cm/.exec(p);
    if (m) return Number(m[1]) / (Number(m[2]) * Number(m[3])) === num(q.answer);
    const vol = (o: string) => {
        const c = /cube d’arête (\d+)/.exec(o);
        if (c) return Number(c[1]) ** 3;
        return (o.match(/\d+/g) ?? []).map(Number).reduce((x, y) => x * y, 1);
    };
    if (/Quel solide a le (plus grand|plus petit) volume/.test(p)) {
        const vs = q.options.map(vol);
        const t = /plus grand/.test(p) ? Math.max(...vs) : Math.min(...vs);
        return vs.filter((v) => v === t).length === 1 && vol(q.answer) === t;
    }
    return null;
}

function classify(d: number) {
    return d === 90 ? 'droit' : d < 90 ? 'aigu' : 'obtus';
}

function verifyAngle(q: GeneratedQuestion): Verdict {
    const a = q.asset;
    if (a?.type === 'angle' && /droit, aigu ou obtus/.test(q.prompt)) return q.answer === classify(a.degrees);
    if (a?.type === 'angle' && /Comment est cet angle/.test(q.prompt)) {
        const k = classify(a.degrees);
        return q.answer.startsWith(k === 'droit' ? 'droit' : k === 'aigu' ? 'plus petit' : 'plus grand');
    }
    if (a?.type === 'angle' && /Combien mesure (environ )?cet angle/.test(q.prompt)) {
        const vs = q.options.map(num);
        const best = Math.min(...vs.map((v) => Math.abs(v - a.degrees)));
        return Math.abs(num(q.answer) - a.degrees) === best && vs.filter((v) => Math.abs(v - a.degrees) === best).length === 1;
    }
    const POLY: Record<string, number> = { triangle: 60, carré: 90, pentagone: 108, hexagone: 120, octogone: 135 };
    const m = /chaque angle d’un (\S+) régulier/.exec(q.prompt) ?? /Les angles d’un (\S+) régulier sont/.exec(q.prompt);
    if (m && POLY[m[1] as string] !== undefined) {
        const d = POLY[m[1] as string] as number;
        return /sont/.test(q.prompt) ? q.answer === { droit: 'droits', aigu: 'aigus', obtus: 'obtus' }[classify(d)] : num(q.answer) === d;
    }
    if (/somme des angles d’un triangle/.test(q.prompt)) return num(q.answer) === 180;
    const FACTS: Array<[RegExp, number]> = [
        [/la moitié d’un angle droit/, 45],
        [/Combien mesure un angle droit/, 90],
        [/Combien mesure un angle plat/, 180],
        [/Un tour complet/, 360],
        [/Un quart de tour/, 90],
        [/Un demi-tour/, 180],
        [/Un triangle rectangle a combien d’angles aigus/, 2],
    ];
    for (const [re, d] of FACTS) if (re.test(q.prompt)) return num(q.answer) === d;
    const RIGHT: Record<string, number> = { carré: 4, rectangle: 4, losange: 0, parallélogramme: 0, hexagone: 0, triangle: 0, 'triangle rectangle': 1, 'triangle équilatéral': 0, pentagone: 0, trapèze: 0 };
    const r = /Combien d’angles droits a (?:ce|cet) (.+) \?$/.exec(q.prompt) ?? /^Un (.+) a combien d’angles droits \?$/.exec(q.prompt);
    if (r && RIGHT[r[1] as string] !== undefined) return num(q.answer) === RIGHT[r[1] as string];
    return verifyTime(q) ?? arithmetic(q);
}

const PROPS: Record<string, Record<string, number>> = {
    Triangle: { côtés: 3, sommets: 3 },
    Cercle: { côtés: 0, sommets: 0 },
    Décagone: { côtés: 10, sommets: 10 },
    'Triangle rectangle': { 'angles droits': 1, côtés: 3, sommets: 3 },
    Carré: { côtés: 4, sommets: 4, 'angles droits': 4, 'paires de côtés parallèles': 2 },
    Rectangle: { côtés: 4, sommets: 4, 'angles droits': 4, 'paires de côtés parallèles': 2 },
    Losange: { côtés: 4, sommets: 4, 'paires de côtés parallèles': 2 },
    Parallélogramme: { côtés: 4, sommets: 4, 'paires de côtés parallèles': 2, 'angles droits': 0 },
    Trapèze: { côtés: 4, sommets: 4, 'paires de côtés parallèles': 1 },
    Pentagone: { côtés: 5, sommets: 5 },
    Hexagone: { côtés: 6, sommets: 6 },
    Octogone: { côtés: 8, sommets: 8 },
    Cube: { faces: 6, arêtes: 12, sommets: 8 },
    'Pavé droit': { faces: 6, arêtes: 12, sommets: 8 },
    'Pyramide à base carrée': { faces: 5, arêtes: 8, sommets: 5 },
    'Prisme triangulaire': { faces: 5, arêtes: 9, sommets: 6 },
    Cylindre: { faces: 3, sommets: 0 },
    Cône: { faces: 2, sommets: 1 },
    Sphère: { faces: 1, sommets: 0, arêtes: 0 },
};

function verifyProp(q: GeneratedQuestion): Verdict {
    const m = /^(.+) : combien (?:de |d’)(.+) \?$/.exec(q.prompt);
    if (!m) return null;
    const expected = PROPS[m[1] as string]?.[m[2] as string];
    return expected === undefined ? null : num(q.answer) === expected;
}

const AXES: Record<string, string> = {
    cercle: 'beaucoup',
    carre: '4',
    rectangle: '2',
    losange: '2',
    ellipse: '2',
    parallelogramme: '0',
    pentagone: '5',
    hexagone: '6',
    octogone: '8',
    decagone: '10',
    triangle_isocele: '1',
    triangle_equilateral: '3',
    triangle_quelconque: '0',
    coeur: '1',
    fleche: '1',
    maison: '1',
    croix: '4',
    etoile: '5',
    A: '1',
    B: '1',
    C: '1',
    D: '1',
    E: '1',
    H: '2',
    I: '2',
    M: '1',
    O: '2',
    T: '1',
    U: '1',
    V: '1',
    W: '1',
    X: '2',
    Y: '1',
    F: '0',
    G: '0',
    J: '0',
    L: '0',
    N: '0',
    P: '0',
    R: '0',
    S: '0',
    Z: '0',
};

function verifySym(q: GeneratedQuestion): Verdict {
    const a = q.asset;
    if (a?.type !== 'symmetry') return null;
    const expected = AXES[a.figure];
    if (expected === undefined) return null;
    if (!/axes? de symétrie|plier/.test(q.prompt)) return null;
    // Cercle : « beaucoup » pour les petits, « une infinité » à partir du niveau 10.
    return expected === 'beaucoup' ? q.answer === 'beaucoup' || q.answer === 'une infinité' : q.answer === expected;
}

const colOf = (s: string) => s.charCodeAt(0) - 64;
const cellName = (c: number, r: number) => `${String.fromCharCode(64 + c)}${r}`;
const DIRS: Record<string, [number, number]> = { 'à droite': [1, 0], 'à gauche': [-1, 0], 'vers le haut': [0, 1], 'vers le bas': [0, -1] };
const ARROWS: Record<string, [number, number]> = { '→': [1, 0], '←': [-1, 0], '↑': [0, 1], '↓': [0, -1] };

function verifyRep(q: GeneratedQuestion): Verdict {
    const a = q.asset;
    const p = q.prompt;
    if (a?.type === 'grid') {
        if (/Quelle case est coloriée/.test(p) && a.filled?.length === 1) return q.answer === cellName(a.filled[0]?.col as number, a.filled[0]?.row as number);
        if (/^Dans quelle case est/.test(p) && a.marks.length === 1) return q.answer === cellName(a.marks[0]?.col as number, a.marks[0]?.row as number);
        let m = /dans la case ([A-Z])(\d+) \?/.exec(p);
        if (m) {
            const mark = a.marks.find((x) => x.col === colOf(m?.[1] as string) && x.row === Number(m?.[2]));
            return mark?.label === q.answer && a.marks.filter((x) => x.label === q.answer).length === 1;
        }
        const robot = a.marks.find((x) => x.label === '🤖');
        const star = a.marks.find((x) => x.label === '⭐');
        if (robot && star && /combien de pas/.test(p)) return num(q.answer) === Math.abs(robot.col - star.col) + Math.abs(robot.row - star.row);
        if (robot && star && /Quel chemin/.test(p)) {
            let [c, r] = [robot.col, robot.row];
            for (const arrow of q.answer.split(' ')) {
                const d = ARROWS[arrow];
                if (!d) return false;
                c += d[0];
                r += d[1];
            }
            return c === star.col && r === star.row;
        }
        if (star && /coordonnées/.test(p)) return q.answer === `(${star.col} ; ${star.row})`;
        m = /est en ([A-Z])(\d+)\. Il avance de (.+)\. Où arrive-t-il/.exec(p);
        if (m) {
            let [c, r] = [colOf(m[1] as string), Number(m[2])];
            for (const step of (m[3] as string).split(', puis ')) {
                const s = /^(\d+) cases? (.+)$/.exec(step);
                const d = s ? DIRS[s[2] as string] : undefined;
                if (!s || !d) return null;
                c += d[0] * Number(s[1]);
                r += d[1] * Number(s[1]);
            }
            return q.answer === cellName(c, r);
        }
    }
    return null;
}

/** Prochain terme d’une suite d’après la règle la plus simple qui explique tous les termes donnés. */
function nextTerm(t: number[]): number | null {
    const d = t.slice(1).map((x, i) => x - (t[i] as number));
    if (d.every((x) => x === d[0])) return (t.at(-1) as number) + (d[0] as number);
    const r = t.slice(1).map((x, i) => x / (t[i] as number));
    if (r.every((x) => near(x, r[0] as number))) return (t.at(-1) as number) * (r[0] as number);
    if (d.length >= 3 && d.every((x, i) => x === d[i % 2])) return (t.at(-1) as number) + (d[d.length % 2] as number);
    const roots = t.map(Math.sqrt);
    if (roots.every((x, i) => Number.isInteger(x) && (i === 0 || x === (roots[i - 1] as number) + 1))) return ((roots.at(-1) as number) + 1) ** 2;
    if (t.length >= 3 && t.slice(2).every((x, i) => x === (t[i] as number) + (t[i + 1] as number))) return (t.at(-1) as number) + (t.at(-2) as number);
    return null;
}

function verifySuite(q: GeneratedQuestion): Verdict {
    let m = /^Que vient après \? (.+), \?$/.exec(q.prompt);
    if (m) {
        const next = nextTerm((m[1] as string).split(', ').map(num));
        return next === null ? false : near(next, num(q.answer));
    }
    m = /^Une erreur s’est glissée : (.+)\. Quel nombre/.exec(q.prompt);
    if (m) {
        const t = (m[1] as string).split(', ').map(num);
        // On remplace chaque terme par la réponse : une seule position doit donner une suite régulière.
        const fixes = t.map((_, i) => {
            const u = [...t];
            u[i] = num(q.answer);
            const d = u.slice(1).map((x, j) => x - (u[j] as number));
            return d.every((x) => x === d[0]);
        });
        return fixes.filter(Boolean).length === 1;
    }
    const a = q.asset;
    if (a?.type === 'pattern') {
        const items = a.items;
        const hole = items.indexOf('?');
        for (let per = 1; per <= items.length / 2; per++) {
            let ok = true;
            for (let i = 0; i + per < items.length && ok; i++) {
                const [x, y] = [items[i], items[i + per]];
                if (x !== '?' && y !== '?' && x !== y) ok = false;
            }
            if (!ok) continue;
            for (let i = hole % per; i < items.length; i += per) if (items[i] !== '?') return items[i] === q.answer;
        }
        return /couleurs tournent/.test(q.explanation ?? '') ? null : false;
    }
    return null;
}

function verifyProb(q: GeneratedQuestion): Verdict {
    // « 1 500 » → « 1500 » pour lire les nombres de l’énoncé.
    const p = q.prompt.replace(/(\d)[\u00A0\u202F](?=\d{3}(?!\d))/g, '$1');
    const ans = num(q.answer);
    const nums = (p.match(/\d+(?:,\d+)?/g) ?? []).map((x) => num(x));
    const [a = 0, b = 0, c = 0, d = 0] = nums;
    if (/lui en donne|On en ajoute|autres montent/.test(p)) return a + b === ans;
    if (/en perd|en donne \d+ à|On en prête/.test(p)) return a - b === ans;
    if (/paquets de/.test(p)) return a * b === ans;
    if (/partage/.test(p)) return a / b === ans;
    if (/en \d+ paquets égaux, puis en donne/.test(p)) return a / b - c === ans;
    if (/Une classe a/.test(p)) return (a - b) * d === ans;
    if (/un jeu à .* et une trousse à/.test(p)) return a + b + c === ans;
    if (/reçoit .* puis achète/.test(p)) return a + b - c === ans;
    if (/cahiers à .* chacun et une gomme/.test(p)) return a * b + c === ans;
    if (/Un cahier coûte/.test(p)) {
        const [x, y] = [...p.matchAll(/(\d+(?:,\d+)?\u00A0(?:€|FCFA))/g)].map((m) => money(m[1] as string));
        return (x as number) + (y as number) === money(q.answer);
    }
    return verifyTime(q) ?? verifyMeasures(q) ?? probLength(q);
}

function probLength(q: GeneratedQuestion): Verdict {
    let m = /^Un ruban mesure (.+)\. On ajoute (.+) de ruban/.exec(q.prompt);
    if (m) return near((quantity(m[1] as string)?.v ?? NaN) + (quantity(m[2] as string)?.v ?? NaN), quantity(q.answer)?.v ?? NaN);
    m = /^Une planche mesure (.+)\. On en coupe (.+)\. Quelle longueur/.exec(q.prompt);
    if (m) return near((quantity(m[1] as string)?.v ?? NaN) - (quantity(m[2] as string)?.v ?? NaN), quantity(q.answer)?.v ?? NaN);
    return null;
}

const SHAPE_NAMES: Record<string, string> = {
    cercle: 'cercle',
    carré: 'carre',
    triangle: 'triangle',
    rectangle: 'rectangle',
    losange: 'losange',
    trapèze: 'trapeze',
    parallélogramme: 'parallelogramme',
    pentagone: 'pentagone',
    hexagone: 'hexagone',
    octogone: 'octogone',
    décagone: 'decagone',
    ellipse: 'ellipse',
    sphère: 'sphere',
    cube: 'cube',
    cylindre: 'cylindre',
    cône: 'cone',
    'pavé droit': 'pave',
    pyramide: 'pyramide',
    'pyramide à base carrée': 'pyramide',
    prisme: 'prisme',
    'prisme triangulaire': 'prisme',
    'pyramide à base triangulaire': 'pyramide_tri',
    'prisme hexagonal': 'prisme_hex',
};

function verifyShape(q: GeneratedQuestion): Verdict {
    const m = /^(?:Sélectionne|Montre|Touche) (?:le |la |l’)(.+)$/.exec(q.prompt);
    if (!m) return null;
    const id = SHAPE_NAMES[m[1] as string];
    return id === undefined ? null : q.answer === id;
}

// ----------------------------------------------------------------------------------------------------------------
// Aiguillage et couverture attendue
// ----------------------------------------------------------------------------------------------------------------

const generic = (q: GeneratedQuestion): Verdict => arithmetic(q) ?? extreme(q) ?? relation(q) ?? order(q);

const VERIFY: Record<MathCode, [(q: GeneratedQuestion) => Verdict, number]> = {
    ADD: [arithmetic, 1],
    SUB: [arithmetic, 1],
    MUL: [arithmetic, 1],
    DIV: [arithmetic, 1],
    MIX: [arithmetic, 1],
    TAB: [arithmetic, 1],
    COMP10: [arithmetic, 1],
    DOUBLE: [verifyDouble, 1],
    CMP: [(q) => generic(q) ?? verifyNumbers(q), 1],
    FRAC: [(q) => generic(q) ?? verifyNumbers(q), 0.75],
    DECI: [(q) => generic(q) ?? verifyNumbers(q) ?? verifyMeasures(q) ?? verifyMoney(q), 0.9],
    POURC: [(q) => verifyNumbers(q) ?? generic(q), 0.75],
    TIME: [(q) => verifyTime(q) ?? generic(q), 0.75],
    MES: [(q) => verifyMeasures(q) ?? generic(q), 0.6],
    MONEY: [verifyMoney, 0.95],
    SHAPE_2D: [verifyShape, 1],
    SHAPE_3D: [verifyShape, 1],
    PROP: [verifyProp, 0.9],
    SYM: [verifySym, 0.9],
    PERIM: [verifyPerimArea, 0.95],
    AREA: [verifyPerimArea, 0.95],
    ANGLE: [verifyAngle, 0.5],
    VOL: [verifyVol, 1],
    REP: [verifyRep, 1],
    SUITE: [verifySuite, 0.9],
    PROB: [verifyProb, 0.95],
};

describe('MATH — justesse des réponses (recalcul indépendant)', () => {
    for (const code of MATH_CODES) {
        it(code, () => {
            const [verify, minCoverage] = VERIFY[code];
            let checked = 0;
            let total = 0;
            for (let level = 1; level <= 15; level++) {
                for (let s = 0; s < SEEDS; s++) {
                    for (const q of MATH_GENERATORS[code](level, `juste-${code}-${level}-${s}`)) {
                        total++;
                        const v = verify(q);
                        if (v === null) continue;
                        checked++;
                        expect(v, `${code} L${level} « ${q.prompt} » [${q.options.join(' | ')}] → ${q.answer}`).toBe(true);
                    }
                }
            }
            expect(checked / total, `${code} : ${checked}/${total} questions vérifiées`).toBeGreaterThanOrEqual(minCoverage);
        }, 60_000);
    }
});

describe('MATH — cas ciblés', () => {
    it('SUITE alternée (niveaux 8-10) : la réponse suit bien l’alternance', () => {
        for (let s = 0; s < 300; s++) {
            for (const q of MATH_GENERATORS.SUITE(10, `alt-${s}`)) {
                const m = /^Que vient après \? (.+), \?$/.exec(q.prompt);
                if (!m) continue;
                expect(nextTerm((m[1] as string).split(', ').map(num)), q.prompt).toBe(num(q.answer));
            }
        }
    });

    it('SUB, COMP10, DOUBLE : jamais de résultat négatif', () => {
        for (const code of ['SUB', 'COMP10', 'DOUBLE', 'MIX'] as const) {
            for (let level = 1; level <= 15; level++) {
                for (let s = 0; s < 50; s++) {
                    for (const q of MATH_GENERATORS[code](level, `neg-${s}`)) for (const o of q.options) expect(num(o)).toBeGreaterThanOrEqual(0);
                }
            }
        }
    }, 60_000);

    it('MONEY : montants au format « 1,50 € », « 70 centimes » ou « 1 500 FCFA », une seule monnaie par question', () => {
        let fcfa = 0;
        for (let level = 1; level <= 15; level++) {
            for (let s = 0; s < 50; s++) {
                for (const q of MATH_GENERATORS.MONEY(level, `eur-${s}`)) {
                    const currencies = new Set<string>();
                    for (const o of q.options) {
                        if (/€|FCFA|centime/.test(o)) {
                            expect(o, q.prompt).toMatch(/^(\d{1,3}(\u00A0\d{3})*(,\d{2})?\u00A0€|\d+\u00A0centimes?|\d{1,3}(\u00A0\d{3})*\u00A0FCFA)$/);
                            currencies.add(/FCFA/.test(o) ? 'F' : '€');
                        }
                        // Francs CFA : montants réalistes (multiples de 25 F), jamais de centimes.
                        if (/FCFA/.test(o)) expect(num(o) % 25, o).toBe(0);
                    }
                    expect(currencies.size, q.prompt).toBeLessThanOrEqual(1);
                    if (/FCFA/.test(q.prompt)) {
                        fcfa++;
                        // L’asset `coins` dessine des euros : jamais de francs CFA avec des pièces.
                        expect(q.asset?.type, q.prompt).not.toBe('coins');
                        expect(q.prompt).not.toMatch(/€/);
                    }
                }
            }
        }
        expect(fcfa).toBeGreaterThan(100);
    }, 60_000);

    it('accords : jamais « 1 » suivi d’un nom au pluriel (« 1 crayons », « 1 absents »)', () => {
        const INVARIABLE = new Set(['fois', 'jus', 'ananas', 'tas', 'pas', 'bras', 'mois', 'prix', 'repas']);
        for (const code of MATH_CODES) {
            for (let level = 1; level <= 15; level++) {
                for (let s = 0; s < 30; s++) {
                    for (const q of MATH_GENERATORS[code](level, `un-${s}`)) {
                        for (const t of [q.prompt, q.explanation ?? '', ...q.options]) {
                            for (const m of t.matchAll(/(?<![\d,\u00A0\u202F])1[ \u00A0\u202F](\p{L}+)/gu)) {
                                const w = m[1] as string;
                                expect(w.endsWith('s') && !INVARIABLE.has(w), `${code} L${level} : ${t}`).toBe(false);
                            }
                        }
                    }
                }
            }
        }
    }, 60_000);

    it('heures écrites « 7 h », « 9 h 05 » (jamais « 7h » ni « 9h05 »)', () => {
        for (const code of ['TIME', 'PROB', 'COMP10'] as const) {
            for (let level = 1; level <= 15; level++) {
                for (let s = 0; s < 40; s++) {
                    for (const q of MATH_GENERATORS[code](level, `h-${s}`)) {
                        for (const t of [q.prompt, q.explanation ?? '', ...q.options]) expect(/\dh(\d|\b)/.test(t), t).toBe(false);
                    }
                }
            }
        }
    }, 60_000);

    it('SHAPE_2D / SHAPE_3D : jamais un cas particulier proposé avec sa famille', () => {
        const FAMILY: Array<[string, string]> = [
            ['carre', 'rectangle'],
            ['carre', 'losange'],
            ['carre', 'parallelogramme'],
            ['rectangle', 'parallelogramme'],
            ['losange', 'parallelogramme'],
            ['parallelogramme', 'trapeze'],
            ['cercle', 'ellipse'],
            ['cube', 'pave'],
        ];
        for (const code of ['SHAPE_2D', 'SHAPE_3D'] as const) {
            for (let level = 1; level <= 15; level++) {
                for (let s = 0; s < 80; s++) {
                    for (const q of MATH_GENERATORS[code](level, `fam-${s}`)) {
                        for (const [a, b] of FAMILY) {
                            if (q.answer !== a && q.answer !== b) continue;
                            expect(q.options.includes(a) && q.options.includes(b), `${q.prompt} : ${q.options.join(', ')}`).toBe(false);
                        }
                    }
                }
            }
        }
    }, 60_000);

    it('ANGLE « environ » : propositions espacées d’au moins 30°', () => {
        for (const level of [9, 15]) {
            for (let s = 0; s < 150; s++) {
                for (const q of MATH_GENERATORS.ANGLE(level, `env-${s}`)) {
                    if (!/environ/.test(q.prompt)) continue;
                    const v = q.options.map(num).sort((x, y) => x - y);
                    for (let i = 1; i < v.length; i++) expect((v[i] as number) - (v[i - 1] as number), q.options.join(' | ')).toBeGreaterThanOrEqual(30);
                }
            }
        }
    });

    it('SYM : pas de lettre X ; « une infinité » d’axes au niveau 10 et plus', () => {
        for (let level = 1; level <= 15; level++) {
            for (let s = 0; s < 80; s++) {
                for (const q of MATH_GENERATORS.SYM(level, `x-${s}`)) {
                    if (q.asset?.type === 'symmetry') expect(q.asset.figure).not.toBe('X');
                    if (level >= 10) expect(q.options).not.toContain('beaucoup');
                }
            }
        }
    });

    it('TAB L15 et MUL L10 : tables difficiles privilégiées, jamais « 2 × 2 »', () => {
        for (const [code, level] of [
            ['TAB', 15],
            ['MUL', 10],
        ] as const) {
            let hard = 0;
            let total = 0;
            for (let s = 0; s < 200; s++) {
                for (const q of MATH_GENERATORS[code](level, `cal-${s}`)) {
                    const m = /^(\d+|\?) × (\d+|\?) = (\d+|\?)$/.exec(q.prompt.replace(/\u00A0/g, ''));
                    if (!m) continue;
                    // Facteur manquant : on le retrouve à partir du produit.
                    const [x, y] = [m[1], m[2]].map((v) => (v === '?' ? Number(m[3]) / Number(m[1] === '?' ? m[2] : m[1]) : Number(v)));
                    const f = [x as number, y as number];
                    expect(f.every((x) => x === 2), q.prompt).toBe(false);
                    total++;
                    if (f.some((x) => [6, 7, 8, 9, 12].includes(x))) hard++;
                }
            }
            expect(hard / total, code).toBeGreaterThan(0.6);
        }
    });

    it('PROB, MONEY, POURC, COMP10 : des variantes en francs CFA', () => {
        for (const code of ['PROB', 'MONEY', 'POURC', 'COMP10'] as const) {
            let n = 0;
            for (let level = 1; level <= 15; level++) {
                for (let s = 0; s < 40; s++) for (const q of MATH_GENERATORS[code](level, `cfa-${s}`)) if (/FCFA/.test(q.prompt)) n++;
            }
            expect(n, code).toBeGreaterThan(10);
        }
    }, 60_000);

    it('décimaux écrits avec une virgule, jamais un point', () => {
        for (const code of ['DECI', 'MES', 'POURC', 'COMP10', 'DOUBLE', 'CMP'] as const) {
            for (let level = 1; level <= 15; level++) {
                for (let s = 0; s < 30; s++) {
                    for (const q of MATH_GENERATORS[code](level, `dec-${s}`)) {
                        for (const t of [q.prompt, ...q.options]) expect(/\d\.\d/.test(t), t).toBe(false);
                    }
                }
            }
        }
    }, 60_000);
});
