import { EXERCISES } from './constants/exercises.js';
import type { ExerciseCode } from './types/index.js';

/**
 * Défi du jour (récréatif, décision M 2026-12-16).
 * Fonction pure et déterministe : même date UTC → même défi, partout (front, API, tests).
 * Tourne sur tout le catalogue actif (pas consécutif premier avec la taille du catalogue → tous les
 * exercices reviennent, matières mélangées d'un jour à l'autre), niveau conseillé 3 → 9.
 */

export interface DailyChallenge {
    /** Jour UTC `YYYY-MM-DD`. */
    date: string;
    exerciseCode: ExerciseCode;
    /** Niveau conseillé (3-9). */
    level: number;
}

/** Objectif : 9 réponses en entraînement sur l'exercice du jour (ou une partie arcade terminée dessus). */
export const DAILY_GOAL = 9;
/** Bonus XP crédité une seule fois par jour quand l'objectif est atteint. */
export const DAILY_REWARD_XP = 50;
export const DAILY_MIN_LEVEL = 3;
export const DAILY_MAX_LEVEL = 9;

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 24 * 60 * 60 * 1000;

function gcd(a: number, b: number): number {
    return b === 0 ? a : gcd(b, a % b);
}

function mod(n: number, m: number): number {
    return ((n % m) + m) % m;
}

/** Numéro de jour depuis l'époque Unix pour une date `YYYY-MM-DD` (UTC). Lève une erreur si invalide. */
export function utcDayNumber(dateUtc: string): number {
    const match = DATE_RE.exec(dateUtc);
    if (!match) throw new Error(`Date invalide (YYYY-MM-DD attendu) : ${dateUtc}`);
    const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
    const ms = Date.UTC(y, m - 1, d);
    const back = new Date(ms);
    if (back.getUTCFullYear() !== y || back.getUTCMonth() !== m - 1 || back.getUTCDate() !== d) {
        throw new Error(`Date invalide : ${dateUtc}`);
    }
    return Math.floor(ms / DAY_MS);
}

/** Jour UTC `YYYY-MM-DD` d'un instant. */
export function utcDateString(at: Date): string {
    return at.toISOString().slice(0, 10);
}

export function dailyChallengeFor(dateUtc: string): DailyChallenge {
    const day = utcDayNumber(dateUtc);
    const catalog = EXERCISES.filter((e) => e.isActive).sort((a, b) => a.order - b.order);
    if (catalog.length === 0) throw new Error('Catalogue actif vide');
    const n = catalog.length;
    // Pas premier avec n : parcours complet du catalogue sur n jours consécutifs.
    const step = [7, 11, 13, 17, 19, 23, 29, 31, 1].find((s) => gcd(s, n) === 1) ?? 1;
    const index = mod(day * step + 3, n);
    const span = DAILY_MAX_LEVEL - DAILY_MIN_LEVEL + 1;
    const level = DAILY_MIN_LEVEL + mod(day, span);
    const exercise = catalog[index];
    if (!exercise) throw new Error('Index de défi hors catalogue');
    return { date: dateUtc, exerciseCode: exercise.code, level };
}
