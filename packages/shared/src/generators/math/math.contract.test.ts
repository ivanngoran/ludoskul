/**
 * Contrat commun des 26 générateurs maths : pour chaque code et chaque niveau 1..15, 100 seeds.
 * 3 questions, 4 options uniques, réponse ∈ options, déterminisme, pas de fuite de la réponse dans l’énoncé,
 * pas de NaN/undefined, énoncé ≤ 140 car., explication présente (1 ligne, ≤ 160 car.), visuels valides.
 */
import { describe, expect, it } from 'vitest';
import { MATH_CODES, type GeneratedQuestion, type MathCode } from '../../types/index.js';
import { promptLeaks } from '../common.js';
import { MATH_GENERATORS, MATH_HELP, SHAPE_2D_IDS, SHAPE_3D_IDS, SYMMETRY_FIGURE_IDS } from './index.js';

const SEEDS = 100;
const LEVELS = Array.from({ length: 15 }, (_, i) => i + 1);

/** Questions où la réponse est volontairement nommée : le visuel (options dessinées, angle tracé…) la porte. */
function leakAllowed(code: MathCode, q: GeneratedQuestion): boolean {
    if (q.optionsKind === 'shape2d' || q.optionsKind === 'shape3d') return true;
    if (code === 'ANGLE' && /droit, aigu ou obtus/.test(q.prompt)) return true;
    if (code === 'MES' && /longueur du segment/.test(q.prompt)) return true;
    return false;
}

const SHAPE2 = new Set<string>(SHAPE_2D_IDS);
const SHAPE3 = new Set<string>(SHAPE_3D_IDS);
const SYM_FIGURES = new Set<string>(SYMMETRY_FIGURE_IDS);

function checkAsset(q: GeneratedQuestion): void {
    const a = q.asset;
    if (q.optionsKind === 'shape2d') for (const o of q.options) expect(SHAPE2.has(o), o).toBe(true);
    if (q.optionsKind === 'shape3d') for (const o of q.options) expect(SHAPE3.has(o), o).toBe(true);
    if (!a) return;
    switch (a.type) {
        case 'shape2d':
            expect(SHAPE2.has(a.id)).toBe(true);
            break;
        case 'shape3d':
            expect(SHAPE3.has(a.id)).toBe(true);
            break;
        case 'symmetry':
            expect(SYM_FIGURES.has(a.figure) || /^[A-Z]$/.test(a.figure), a.figure).toBe(true);
            break;
        case 'clock':
            expect(a.h).toBeGreaterThanOrEqual(0);
            expect(a.h).toBeLessThanOrEqual(23);
            expect(a.m).toBeGreaterThanOrEqual(0);
            expect(a.m).toBeLessThanOrEqual(59);
            break;
        case 'fraction':
            expect(a.filled).toBeGreaterThanOrEqual(0);
            expect(a.filled).toBeLessThanOrEqual(a.parts);
            break;
        case 'angle':
            expect(a.degrees).toBeGreaterThanOrEqual(1);
            expect(a.degrees).toBeLessThanOrEqual(179);
            break;
        case 'grid':
            for (const c of [...a.marks, ...(a.filled ?? [])]) {
                expect(c.col).toBeGreaterThanOrEqual(1);
                expect(c.row).toBeGreaterThanOrEqual(1);
                expect(c.col).toBeLessThanOrEqual(a.cols);
                expect(c.row).toBeLessThanOrEqual(a.rows);
            }
            break;
        case 'cubes':
            for (const r of a.heights) for (const h of r) expect(h).toBeGreaterThanOrEqual(0);
            break;
        case 'coins':
            expect(a.values.length).toBeGreaterThan(0);
            break;
        case 'pattern':
            expect(a.items).toContain('?');
            break;
        default:
            break;
    }
}

describe('MATH — registre', () => {
    it('un générateur et une aide pour chacun des 26 codes', () => {
        expect(MATH_CODES).toHaveLength(26);
        for (const code of MATH_CODES) {
            expect(typeof MATH_GENERATORS[code]).toBe('function');
            const h = MATH_HELP[code];
            expect(h.rule.length).toBeGreaterThan(10);
            expect(h.examples.length).toBeGreaterThanOrEqual(2);
            expect(h.examples.length).toBeLessThanOrEqual(3);
            expect(h.rule.length).toBeLessThanOrEqual(280);
            if (h.tip !== undefined) expect(h.tip.length).toBeLessThanOrEqual(140);
        }
    });
});

describe('MATH — contrat QCM (26 codes × 15 niveaux × 100 seeds)', () => {
    for (const code of MATH_CODES) {
        it(`${code}`, () => {
            const gen = MATH_GENERATORS[code];
            const positions = [0, 0, 0, 0];
            for (const level of LEVELS) {
                for (let s = 0; s < SEEDS; s++) {
                    const seed = `contrat-${code}-${level}-${s}`;
                    const qs = gen(level, seed);
                    expect(qs, seed).toHaveLength(3);
                    if (s < 10) expect(gen(level, seed)).toEqual(qs);
                    const prompts = new Set<string>();
                    qs.forEach((q, i) => {
                        const ctx = `${seed} #${i} « ${q.prompt} » → ${q.answer}`;
                        expect(q.index, ctx).toBe(i);
                        expect(q.options, ctx).toHaveLength(4);
                        expect(new Set(q.options).size, ctx).toBe(4);
                        expect(q.options.filter((o) => o === q.answer), ctx).toHaveLength(1);
                        for (const o of q.options) {
                            expect(o.trim().length, ctx).toBeGreaterThan(0);
                            // Pas de nombre négatif dans les propositions.
                            expect(/(^|[\s(])[-−]\s?\d/.test(o), `${ctx} option ${o}`).toBe(false);
                        }
                        expect(q.prompt.length, ctx).toBeLessThanOrEqual(140);
                        expect(q.explanation, ctx).toBeTruthy();
                        expect((q.explanation ?? '').length, ctx).toBeLessThanOrEqual(160);
                        expect((q.explanation ?? '').includes('\n'), ctx).toBe(false);
                        expect(/NaN|undefined|Infinity|\[object/.test(JSON.stringify(q)), ctx).toBe(false);
                        expect(/null/.test(JSON.stringify({ ...q, asset: undefined })), ctx).toBe(false);
                        if (!leakAllowed(code, q)) expect(promptLeaks(q.prompt, q.answer), ctx).toBe(false);
                        checkAsset(q);
                        prompts.add(`${q.prompt}|${q.answer}|${JSON.stringify(q.asset)}`);
                        positions[q.options.indexOf(q.answer)] += 1;
                    });
                    expect(prompts.size, seed).toBe(3);
                }
            }
            // La bonne réponse n’est pas toujours au même endroit (≥ 15 % par position).
            const total = positions.reduce((a, b) => a + b, 0);
            for (const p of positions) expect(p / total).toBeGreaterThan(0.15);
        }, 60_000);
    }
});

describe('MATH — performance', () => {
    it('moins de 5 ms par appel en moyenne', () => {
        let calls = 0;
        const t0 = performance.now();
        for (const code of MATH_CODES) {
            for (const level of LEVELS) {
                for (let s = 0; s < 5; s++) {
                    MATH_GENERATORS[code](level, `perf-${s}`);
                    calls++;
                }
            }
        }
        const avg = (performance.now() - t0) / calls;
        expect(avg).toBeLessThan(5);
    });
});
