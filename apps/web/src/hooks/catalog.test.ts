import { describe, expect, it } from 'vitest';
import { EXERCISES, SUBJECTS } from '@ludoskul/shared/catalog';
import type { ExerciseListItem } from '../lib/api/types.js';
import { mergeCatalog } from './useCatalog.js';

describe('catalogue', () => {
    it('44 exercices, 5 matières ; tous jouables hors ligne (générateurs locaux)', () => {
        const items = mergeCatalog(undefined, false);
        expect(items).toHaveLength(44);
        expect(new Set(items.map((i) => i.subject))).toEqual(new Set(SUBJECTS.map((s) => s.code)));
        expect(items.every((i) => i.playable)).toBe(true);
    });

    it('en ligne : jouable = available ET isActive ; meilleurs scores fusionnés', () => {
        const item = (code: 'FRAC' | 'CONJ' | 'CAPITAL', over: Partial<ExerciseListItem> = {}): ExerciseListItem => {
            const meta = EXERCISES.find((e) => e.code === code);
            if (!meta) throw new Error(`${code} manquant`);
            return {
                code,
                name: meta.name,
                description: meta.description,
                subject: meta.subject,
                category: meta.category,
                icon: meta.icon,
                color: meta.color,
                order: meta.order,
                isActive: true,
                available: true,
                bestScoreArcade: 0,
                maxLevelArcade: 0,
                trainingQuestions: 0,
                ...over,
            };
        };
        const items = mergeCatalog(
            [item('FRAC', { name: 'Fractions', order: 0, bestScoreArcade: 4200, maxLevelArcade: 7 }), item('CONJ', { available: false }), item('CAPITAL', { isActive: false })],
            true,
        );
        expect(items.find((i) => i.code === 'FRAC')).toMatchObject({ playable: true, bestScoreArcade: 4200, maxLevelArcade: 7, name: 'Fractions' });
        expect(items[0]?.code).toBe('FRAC');
        expect(items.find((i) => i.code === 'CONJ')?.playable).toBe(false);
        expect(items.find((i) => i.code === 'CAPITAL')?.playable).toBe(false);
        // Absent de la réponse serveur : non jouable en ligne.
        expect(items.find((i) => i.code === 'ADD')?.playable).toBe(false);
    });

    it('liste serveur indisponible : repli sur les générateurs locaux', () => {
        expect(mergeCatalog(undefined, true).every((i) => i.playable)).toBe(true);
    });
});
