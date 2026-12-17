import { EXERCISES, type ExerciseCategory, type Subject } from '@ludoskul/shared';

/**
 * Référentiel exercices seedé (BE-1.3, décision M 2026-12-16 : 44 exercices actifs).
 * Source unique : `EXERCISES` de `@ludoskul/shared` (pas de double source). `seeds/exercises.json`
 * en est une copie générée (`db:seed:export`) pour relecture, vérifiée par `db:seed:check`.
 * L'aide (`help`) est servie par `helpFor(code)` de shared, pas figée en JSON.
 */
export interface CatalogRow {
    code: string;
    name: string;
    description: string;
    category: ExerciseCategory;
    subject: Subject;
    icon: string;
    color: string;
    order: number;
    isActive: boolean;
    config: { levels: 15; questionsPerLevel: 3; subject: Subject; pilot: boolean };
}

export function catalogRows(): CatalogRow[] {
    return EXERCISES.map((e) => ({
        code: e.code,
        name: e.name,
        description: e.description,
        category: e.category,
        subject: e.subject,
        icon: e.icon,
        color: e.color,
        order: e.order,
        isActive: e.isActive,
        config: { levels: 15, questionsPerLevel: 3, subject: e.subject, pilot: e.isPilot },
    }));
}
