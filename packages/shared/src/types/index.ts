import { z } from 'zod';

/**
 * Codes exercices.
 * - Maths : catalogue 06/06b (26 codes, inchangés).
 * - Matières ajoutées (décision M, 13-§M, 2026-12-16) : français, sciences, histoire-géo, anglais.
 *   Même moteur (15 niveaux × 3 QCM à 4 propositions, 2 modes TRAINING/ARCADE).
 */
export const MATH_CODES = [
    'ADD',
    'SUB',
    'MUL',
    'DIV',
    'MIX',
    'TAB',
    'CMP',
    'FRAC',
    'DECI',
    'POURC',
    'COMP10',
    'DOUBLE',
    'TIME',
    'MES',
    'MONEY',
    'SHAPE_2D',
    'SHAPE_3D',
    'PROP',
    'SYM',
    'PERIM',
    'AREA',
    'ANGLE',
    'VOL',
    'REP',
    'SUITE',
    'PROB',
] as const;

export const SUBJECT_EXTRA_CODES = [
    // Français
    'CONJ',
    'HOMO',
    'GRAM',
    'VOCAB',
    'ACCORD',
    'ALPHA',
    // Sciences
    'ANIMAL',
    'BODY',
    'SPACE',
    'MATTER',
    'PLANT',
    // Histoire-géographie
    'CAPITAL',
    'WORLD',
    'HIST',
    'CIVIC',
    // Anglais
    'EN_WORDS',
    'EN_BASICS',
    'EN_PHRASE',
] as const;

export const ALL_CODES = [...MATH_CODES, ...SUBJECT_EXTRA_CODES] as const;

export const exerciseCodeSchema = z.enum(ALL_CODES);

export type ExerciseCode = z.infer<typeof exerciseCodeSchema>;
export type MathCode = (typeof MATH_CODES)[number];
export type SubjectExtraCode = (typeof SUBJECT_EXTRA_CODES)[number];

export const sessionModeSchema = z.enum(['TRAINING', 'ARCADE']);
export type SessionMode = z.infer<typeof sessionModeSchema>;

export const inputModeSchema = z.enum(['mouse', 'touch']);
export type InputMode = z.infer<typeof inputModeSchema>;

/** Familles (affichage, couleurs). Les 5 premières = maths (08-§1), les suivantes = matières ajoutées. */
export const exerciseCategorySchema = z.enum([
    'CALCUL',
    'NOMBRES',
    'MESURES',
    'GEOMETRIE',
    'LOGIQUE',
    'FRANCAIS',
    'SCIENCES',
    'HISTGEO',
    'ANGLAIS',
]);
export type ExerciseCategory = z.infer<typeof exerciseCategorySchema>;

/** Matières (onglets de l'accueil). */
export const subjectSchema = z.enum(['MATHS', 'FRANCAIS', 'SCIENCES', 'HISTGEO', 'ANGLAIS']);
export type Subject = z.infer<typeof subjectSchema>;

export function subjectOfCategory(category: ExerciseCategory): Subject {
    switch (category) {
        case 'FRANCAIS':
        case 'SCIENCES':
        case 'HISTGEO':
        case 'ANGLAIS':
            return category;
        default:
            return 'MATHS';
    }
}

/**
 * Illustrations de question : données structurées, rendues en SVG par le front
 * (jamais de HTML/SVG brut transmis → pas d'injection possible, 10-§2).
 * Toute nouvelle variante doit être ajoutée ici ET dans le rendu front (`QuestionAsset`).
 */
export type QuestionAsset =
    /** Horloge analogique (TIME). h 0-23, m 0-59. */
    | { type: 'clock'; h: number; m: number }
    /** Forme plane (id de SHAPE_2D_IDS), éventuellement tournée (degrés). */
    | { type: 'shape2d'; id: string; rotation?: number }
    /** Solide (id de SHAPE_3D_IDS). */
    | { type: 'shape3d'; id: string }
    /** Fraction illustrée : `parts` parts dont `filled` coloriées. */
    | { type: 'fraction'; parts: number; filled: number; style: 'pie' | 'bar' }
    /** Suite de symboles/emoji (SUITE motifs) ; '?' = case à trouver. */
    | { type: 'pattern'; items: string[] }
    /** Quadrillage (REP/AREA) : colonnes A.., lignes 1.. ; `marks` cases marquées (emoji ou texte court). */
    | {
          type: 'grid';
          cols: number;
          rows: number;
          marks: Array<{ col: number; row: number; label: string }>;
          filled?: Array<{ col: number; row: number }>;
      }
    /** Rectangle/carré coté (PERIM/AREA). */
    | { type: 'rect'; w: number; h: number; unit: string }
    /** Triangle coté (PERIM). */
    | { type: 'triangle'; a: number; b: number; c: number; unit: string }
    /** Empilement de cubes (VOL) : hauteurs [rangée][colonne]. */
    | { type: 'cubes'; heights: number[][] }
    /** Angle (ANGLE) en degrés 1-179. */
    | { type: 'angle'; degrees: number }
    /** Pièces et billets en euros (MONEY), valeurs en centimes. */
    | { type: 'coins'; values: number[] }
    /** Figure à examiner pour la symétrie (SYM) : id de forme 2D ou lettre majuscule. */
    | { type: 'symmetry'; figure: string; showAxis?: 'vertical' | 'horizontal' | null }
    /** Grand emoji illustratif (vocabulaire, sciences). Uniquement des emoji Unicode standard. */
    | { type: 'emoji'; value: string }
    /** Droite graduée (CMP/DECI) : graduations min..max, points marqués. */
    | { type: 'numberline'; min: number; max: number; marks: number[] };

export type QuestionAssetType = QuestionAsset['type'];

/** Comment le front affiche les 4 propositions. Défaut `text`. */
export type OptionsKind = 'text' | 'shape2d' | 'shape3d' | 'emoji';

export interface GeneratedQuestion {
    index: number;
    hash: string;
    /** Énoncé FR court (≤140 caractères), lisible par TTS. Ne contient JAMAIS la réponse. */
    prompt: string;
    /** 4 propositions uniques, dont la bonne réponse, ordre mélangé par seed. */
    options: string[];
    asset: QuestionAsset | null;
    /** Rendu des propositions (formes, emoji…). Défaut `text`. */
    optionsKind?: OptionsKind;
    /** Bonne réponse (jamais envoyée au client avant réponse en mode serveur). */
    answer: string;
    /** Explication courte affichée après réponse (correction bienveillante, ≤160 car.). */
    explanation?: string;
}

export interface GenerateParams {
    code: ExerciseCode;
    level: number;
    seed: string;
}

export type GeneratorFn = (level: number, seed: string) => GeneratedQuestion[];

/** Aide hors chrono (BE-3.3) : texte simple FR + exemples. */
export interface ExerciseHelp {
    /** Règle ou méthode en 1-3 phrases (≤280 car.). */
    rule: string;
    /** 1 à 4 exemples résolus. */
    examples: string[];
    /** Astuce courte optionnelle (≤140 car.). */
    tip?: string;
}
