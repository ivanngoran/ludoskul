import { EXERCISES, exerciseCodeSchema, type ExerciseCode, type ExerciseMeta } from '@ludoskul/shared';
import { getPrisma } from '../auth/db.js';

/** Référentiel exercices : méta depuis shared (source unique), id DB mis en cache (table seedée, immuable). */

const idByCode = new Map<string, string>();
const codeById = new Map<string, ExerciseCode>();

export function exerciseByCode(code: string): ExerciseMeta | undefined {
    const parsed = exerciseCodeSchema.safeParse(code);
    if (!parsed.success) return undefined;
    return EXERCISES.find((e) => e.code === parsed.data);
}

async function loadAll(): Promise<void> {
    const rows = await getPrisma().exercise.findMany({ select: { id: true, code: true } });
    for (const r of rows) {
        const parsed = exerciseCodeSchema.safeParse(r.code);
        if (!parsed.success) continue;
        idByCode.set(r.code, r.id);
        codeById.set(r.id, parsed.data);
    }
}

/** Id DB d'un exercice seedé, ou null s'il n'est pas (encore) en base. */
export async function exerciseIdOf(code: ExerciseCode): Promise<string | null> {
    if (!idByCode.has(code)) await loadAll();
    return idByCode.get(code) ?? null;
}

export async function exerciseCodeOf(exerciseId: string): Promise<ExerciseCode | null> {
    if (!codeById.has(exerciseId)) await loadAll();
    return codeById.get(exerciseId) ?? null;
}
