import type { ExerciseHelp, GeneratorFn, MathCode } from '../../types/index.js';
import { generateAdd, generateComp10, generateDiv, generateDouble, generateMix, generateMul, generateSub, generateTab } from './arithmetic.js';
import { generateAngle, generateArea, generatePerim, generateProp, generateRep, generateShape2d, generateShape3d, generateSym, generateVol } from './geometry.js';
import { MATH_HELP } from './help.js';
import { generateProb, generateSuite } from './logic.js';
import { generateMes, generateMoney, generateTime } from './measures.js';
import { generateCmp, generateDeci, generateFrac, generatePourc } from './numbers.js';

/** Générateurs maths (06/06b) : les 26 codes du catalogue. Un fichier par famille, enregistrés ici. */
export const MATH_GENERATORS: Record<MathCode, GeneratorFn> = {
    ADD: generateAdd,
    SUB: generateSub,
    MUL: generateMul,
    DIV: generateDiv,
    MIX: generateMix,
    TAB: generateTab,
    CMP: generateCmp,
    FRAC: generateFrac,
    DECI: generateDeci,
    POURC: generatePourc,
    COMP10: generateComp10,
    DOUBLE: generateDouble,
    TIME: generateTime,
    MES: generateMes,
    MONEY: generateMoney,
    SHAPE_2D: generateShape2d,
    SHAPE_3D: generateShape3d,
    PROP: generateProp,
    SYM: generateSym,
    PERIM: generatePerim,
    AREA: generateArea,
    ANGLE: generateAngle,
    VOL: generateVol,
    REP: generateRep,
    SUITE: generateSuite,
    PROB: generateProb,
};

export { MATH_HELP };
export type { ExerciseHelp };
export { SHAPE_2D_IDS, SHAPE_3D_IDS, SYMMETRY_FIGURE_IDS } from './geometry.js';
