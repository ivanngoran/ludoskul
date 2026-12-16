import type { ExerciseHelp, GeneratorFn, MathCode } from '../../types/index.js';
import { generateAdd, generateSub, generateTab } from './arithmetic.js';
import { generateShape2d } from './shape2d.js';
import { generateSuite } from './suite.js';
import { generateTime } from './time.js';

/** Générateurs maths (06/06b). Un fichier par famille, enregistrés ici. */
export const MATH_GENERATORS: Partial<Record<MathCode, GeneratorFn>> = {
    ADD: generateAdd,
    SUB: generateSub,
    TAB: generateTab,
    SHAPE_2D: generateShape2d,
    TIME: generateTime,
    SUITE: generateSuite,
};

/** Aides hors chrono maths (BE-3.3). */
export const MATH_HELP: Partial<Record<MathCode, ExerciseHelp>> = {};
