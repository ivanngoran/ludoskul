import type { ExerciseCode, ExerciseHelp, GeneratedQuestion, GeneratorFn } from '../types/index.js';
import { MATH_GENERATORS, MATH_HELP } from './math/index.js';
import { SUBJECT_GENERATORS, SUBJECT_HELP } from './subjects/index.js';

export const GENERATORS: Partial<Record<ExerciseCode, GeneratorFn>> = { ...MATH_GENERATORS, ...SUBJECT_GENERATORS };
export const HELP: Partial<Record<ExerciseCode, ExerciseHelp>> = { ...MATH_HELP, ...SUBJECT_HELP };

export function hasGenerator(code: ExerciseCode): boolean {
    return typeof GENERATORS[code] === 'function';
}

/** 3 questions déterministes pour (code, niveau, seed). Même entrée → même sortie (navigateur et serveur). */
export function generateQuestions(code: ExerciseCode, level: number, seed: string): GeneratedQuestion[] {
    if (!Number.isInteger(level) || level < 1 || level > 15) throw new Error(`Niveau invalide : ${level} (1-15)`);
    const gen = GENERATORS[code];
    if (!gen) throw new Error(`Générateur non implémenté : ${code}`);
    return gen(level, seed);
}

export function helpFor(code: ExerciseCode): ExerciseHelp | null {
    return HELP[code] ?? null;
}

export { buildQuestion, generateUnique, numericDistractors, sample } from './common.js';
export { SHAPE_2D_IDS, SHAPE_3D_IDS, SYMMETRY_FIGURE_IDS } from './math/index.js';
