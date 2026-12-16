import { describe, expect, it } from 'vitest';
import { EXERCISES, SUBJECTS } from '@ludoskul/shared';
import { mergeCatalog } from './useCatalog.js';

describe('catalogue', () => {
    it('44 exercices, 5 matières ; hors ligne seuls les générateurs locaux sont jouables', () => {
        const items = mergeCatalog(undefined, false);
        expect(items).toHaveLength(44);
        expect(new Set(items.map((i) => i.subject))).toEqual(new Set(SUBJECTS.map((s) => s.code)));
        expect(items.filter((i) => i.playable).map((i) => i.code).sort()).toEqual(['ADD', 'SHAPE_2D', 'SUB', 'SUITE', 'TAB', 'TIME']);
    });

    it('en ligne : isActive du serveur et meilleurs scores fusionnés', () => {
        const meta = EXERCISES.find((e) => e.code === 'FRAC');
        if (!meta) throw new Error('FRAC manquant');
        const items = mergeCatalog([{ code: 'FRAC', name: 'Fractions', category: meta.category, icon: meta.icon, color: meta.color, order: 0, isActive: true, bestScoreArcade: 4200, maxLevelArcade: 7 }], true);
        const frac = items.find((i) => i.code === 'FRAC');
        expect(frac).toMatchObject({ playable: true, bestScoreArcade: 4200, maxLevelArcade: 7, name: 'Fractions' });
        expect(items[0]?.code).toBe('FRAC');
    });
});
