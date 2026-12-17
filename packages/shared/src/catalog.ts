/**
 * Point d'entrée léger (`@ludoskul/shared/catalog`) pour le front : types, catalogue, temps et scoring,
 * SANS les générateurs ni leurs banques de questions (chargés à la demande via `@ludoskul/shared/generators`).
 */
export * from './types/index.js';
export * from './constants/exercises.js';
export * from './constants/timeLimits.js';
export * from './scoring.js';
export * from './daily.js';

import { ALL_CODES, type ExerciseCode } from './types/index.js';

/**
 * Vrai si le code a un générateur local (tous les codes du catalogue depuis la décision 2026-12-16).
 * Version légère de `hasGenerator` : la cohérence avec `GENERATORS` est vérifiée par un test de shared.
 */
export function hasLocalGenerator(code: string): code is ExerciseCode {
    return (ALL_CODES as readonly string[]).includes(code);
}
