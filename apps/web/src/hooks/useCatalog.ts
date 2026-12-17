import { useQuery } from '@tanstack/react-query';
import { EXERCISES, exerciseMeta, hasLocalGenerator, type ExerciseCode, type ExerciseHelp, type ExerciseMeta } from '@ludoskul/shared/catalog';
import { endpoints } from '../lib/api/endpoints.js';
import type { ExerciseListItem } from '../lib/api/types.js';
import { useAuth } from '../stores/authStore.js';
import { isOnline, useNetStore } from '../stores/netStore.js';

export interface CatalogItem extends ExerciseMeta {
    bestScoreArcade: number;
    maxLevelArcade: number;
    trainingQuestions: number;
    /** Jouable maintenant (serveur : `available` ET `isActive` ; hors ligne : générateur local disponible). */
    playable: boolean;
}

/**
 * Fusionne la liste serveur (meilleurs scores, disponibilité) et le catalogue local (descriptions, matière).
 * Tout le catalogue est ouvert (décision 2026-12-16) : aucun filtre « pilote 6 ».
 */
export function mergeCatalog(server: ExerciseListItem[] | undefined, online: boolean): CatalogItem[] {
    const byCode = new Map((server ?? []).map((e) => [e.code, e]));
    const fromServer = online && server !== undefined;
    return EXERCISES.map((meta) => {
        const s = byCode.get(meta.code);
        // En ligne, un exercice absent de la liste serveur n'est pas jouable (création de session → 503).
        const playable = fromServer ? Boolean(s?.available && s.isActive) : hasLocalGenerator(meta.code);
        return {
            ...meta,
            name: s?.name ?? meta.name,
            description: s?.description || meta.description,
            color: s?.color ?? meta.color,
            order: s?.order ?? meta.order,
            bestScoreArcade: s?.bestScoreArcade ?? 0,
            maxLevelArcade: s?.maxLevelArcade ?? 0,
            trainingQuestions: s?.trainingQuestions ?? 0,
            playable,
        };
    }).sort((a, b) => a.order - b.order);
}

export function useCatalog() {
    const online = useNetStore((s) => s.apiReachable && s.browserOnline);
    const userId = useAuth((s) => s.user?.id ?? 'anon');
    const q = useQuery({
        queryKey: ['exercises', userId],
        queryFn: () => endpoints.exercises(),
        enabled: isOnline(),
    });
    return { items: mergeCatalog(q.data?.exercises, online && !q.isError), loading: q.isLoading && online, error: q.error };
}

function normalizeHelp(raw: unknown): ExerciseHelp | null {
    if (!raw || typeof raw !== 'object') return null;
    const h = raw as Partial<ExerciseHelp>;
    if (typeof h.rule !== 'string' || !h.rule) return null;
    return { rule: h.rule, examples: Array.isArray(h.examples) ? h.examples.filter((x): x is string => typeof x === 'string') : [], tip: typeof h.tip === 'string' ? h.tip : undefined };
}

/** Détail d'un exercice + aide hors chrono (`help {rule, examples, tip}`), repli sur l'aide locale. */
export function useExerciseDetail(code: ExerciseCode) {
    const q = useQuery({
        queryKey: ['exercise', code],
        queryFn: () => endpoints.exercise(code),
        enabled: isOnline(),
        staleTime: 5 * 60_000,
    });
    const local = useQuery({
        queryKey: ['exercise-help-local', code],
        queryFn: async () => (await import('@ludoskul/shared/generators')).helpFor(code),
        staleTime: Infinity,
    });
    const help = normalizeHelp(q.data?.help) ?? local.data ?? null;
    const meta = exerciseMeta(code);
    return { meta, detail: q.data, help, loading: q.isLoading && isOnline() };
}
