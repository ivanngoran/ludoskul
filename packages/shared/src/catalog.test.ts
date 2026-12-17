import { describe, expect, it } from 'vitest';
import { ALL_CODES, hasLocalGenerator } from './catalog.js';
import { GENERATORS, HELP, hasGenerator } from './generators/index.js';

describe('entrée légère catalog', () => {
    it('hasLocalGenerator reflète exactement les générateurs et aides enregistrés', () => {
        for (const code of ALL_CODES) {
            expect(hasGenerator(code)).toBe(true);
            expect(hasLocalGenerator(code)).toBe(true);
            expect(HELP[code]?.rule).toBeTruthy();
        }
        expect(Object.keys(GENERATORS).sort()).toEqual([...ALL_CODES].sort());
        expect(hasLocalGenerator('NOPE')).toBe(false);
    });
});
