import type { ExerciseHelp, GeneratorFn, SubjectExtraCode } from '../../types/index.js';

/** Générateurs des matières ajoutées (français, sciences, histoire-géo, anglais). */
export const SUBJECT_GENERATORS: Partial<Record<SubjectExtraCode, GeneratorFn>> = {};

/** Aides hors chrono des matières ajoutées. */
export const SUBJECT_HELP: Partial<Record<SubjectExtraCode, ExerciseHelp>> = {};
