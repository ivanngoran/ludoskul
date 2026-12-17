/**
 * Formats d'affichage FR des générateurs maths (06b-§3 « nombres propres »).
 * - Décimaux à la française (virgule), 2 décimales max, sans zéro inutile (1,5 et pas 1,50).
 * - Milliers séparés par une espace insécable (3 402).
 * - Euros : centimes entiers en interne, affichage « 3 € » ou « 1,50 € » ; « 70 centimes » sous 1 €.
 * - Francs CFA : francs entiers, affichage « 1 500 FCFA ».
 * - Heures « 7 h », « 9 h 05 » (espaces insécables), durées « 45 min », « 1 h 30 ».
 */
import type { Rng } from '../rng.js';

export const NBSP = '\u00A0';

/** Entier FR : 3402 → « 3 402 » (espace insécable), 999 → « 999 ». */
export function fmtInt(n: number): string {
    const s = String(Math.abs(Math.round(n)));
    const grouped = s.length > 3 ? s.replace(/\B(?=(\d{3})+(?!\d))/g, NBSP) : s;
    return n < 0 ? `-${grouped}` : grouped;
}

/**
 * Décimal FR à partir d'un entier d'unités (`units` / 10^`decimals`) pour éviter les erreurs d'arrondi flottant.
 * `fixed` force le nombre de décimales (monnaie) ; sinon les zéros finaux sont retirés.
 */
export function fmtUnits(units: number, decimals: number, fixed = false): string {
    const neg = units < 0;
    const abs = Math.abs(Math.round(units));
    const div = 10 ** decimals;
    const intPart = Math.floor(abs / div);
    let frac = decimals > 0 ? String(abs % div).padStart(decimals, '0') : '';
    if (!fixed) frac = frac.replace(/0+$/, '');
    const s = frac ? `${fmtInt(intPart)},${frac}` : fmtInt(intPart);
    return neg ? `-${s}` : s;
}

/** Dixièmes → « 1,5 ». */
export const fmtTenths = (t: number): string => fmtUnits(t, 1);
/** Centièmes → « 1,25 ». */
export const fmtHundredths = (h: number): string => fmtUnits(h, 2);

/** Centimes → « 3 € » ou « 1,50 € ». */
export function fmtEuro(cents: number): string {
    return cents % 100 === 0 ? `${fmtInt(cents / 100)}${NBSP}€` : `${fmtUnits(cents, 2, true)}${NBSP}€`;
}

/** Centimes → « 70 centimes », « 1 centime » (niveaux « centimes » de MONEY). */
export const fmtCents = (c: number): string => `${c}${NBSP}centime${Math.abs(c) > 1 ? 's' : ''}`;

/** Francs CFA (entiers) → « 1 500 FCFA ». */
export const fmtFcfa = (f: number): string => `${fmtInt(f)}${NBSP}FCFA`;

/** Pourcentage → « 25 % ». */
export const fmtPct = (p: number): string => `${p}${NBSP}%`;

/** Angle → « 90° ». */
export const fmtDeg = (d: number): string => `${d}°`;

/** Heure → « 3 h », « 9 h 05 » (espaces insécables). */
export function fmtHM(h: number, m: number): string {
    return m === 0 ? `${h}${NBSP}h` : `${h}${NBSP}h${NBSP}${String(m).padStart(2, '0')}`;
}

/** Heure depuis minutes depuis minuit (modulo 24 h). */
export function fmtClockMinutes(total: number): string {
    const t = ((total % 1440) + 1440) % 1440;
    return fmtHM(Math.floor(t / 60), t % 60);
}

/** Durée → « 45 min », « 2 h », « 1 h 30 ». */
export function fmtDuration(min: number): string {
    if (min < 60) return `${min}${NBSP}min`;
    return fmtHM(Math.floor(min / 60), min % 60);
}

/** Avec unité : « 12 cm », « 9 cm² ». */
export const withUnit = (n: number, unit: string): string => `${fmtInt(n)}${NBSP}${unit}`;

/** Tirage entier inclusif (raccourci local). */
export function rint(rng: Rng, min: number, max: number): number {
    return Math.floor(rng() * (max - min + 1)) + min;
}

/** Élément au hasard. */
export function choose<T>(rng: Rng, arr: readonly T[]): T {
    return arr[Math.floor(rng() * arr.length)] as T;
}

/** Plus grand commun diviseur. */
export function gcd(a: number, b: number): number {
    let x = Math.abs(a);
    let y = Math.abs(b);
    while (y) [x, y] = [y, x % y];
    return x;
}

/** Lettre de colonne 1 → A. */
export const colLetter = (c: number): string => String.fromCharCode(64 + c);
