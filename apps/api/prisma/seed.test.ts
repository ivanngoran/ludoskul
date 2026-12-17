import { describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.js';

describe('BE-1.3 Seed référentiel + badges (06/06b, 07-§5)', () => {
    it('GET /api/exercises retourne les 44 exercices actifs (décision 2026-12-16)', async () => {
        const app = await buildApp();
        const res = await app.inject({ method: 'GET', url: '/api/exercises' });
        expect(res.statusCode).toBe(200);
        const list = res.json().exercises as Array<{ code: string; subject: string; order: number; isActive: boolean; available: boolean }>;
        expect(list).toHaveLength(44);
        expect(list.every((e) => e.isActive)).toBe(true);
        expect(list.map((e) => e.order)).toEqual(Array.from({ length: 44 }, (_, i) => i + 1));
        expect(new Set(list.map((e) => e.subject))).toEqual(new Set(['MATHS', 'FRANCAIS', 'SCIENCES', 'HISTGEO', 'ANGLAIS']));
        // `available` reflète la présence d'un générateur serveur (sinon 503 EXERCISE_UNAVAILABLE).
        expect(list.find((e) => e.code === 'ADD')?.available).toBe(true);
        await app.close();
    });

    it('GET /api/exercises?includeInactive=1 retourne 44 ; ?subject filtre ; champ inconnu → 400', async () => {
        const app = await buildApp();
        const res = await app.inject({ method: 'GET', url: '/api/exercises?includeInactive=1' });
        expect(res.statusCode).toBe(200);
        expect(res.json().exercises).toHaveLength(44);
        const fr = await app.inject({ method: 'GET', url: '/api/exercises?subject=FRANCAIS' });
        expect(fr.statusCode).toBe(200);
        expect(fr.json().exercises.length).toBeGreaterThan(0);
        expect(fr.json().exercises.every((e: { subject: string }) => e.subject === 'FRANCAIS')).toBe(true);
        const bad = await app.inject({ method: 'GET', url: '/api/exercises?admin=1' });
        expect(bad.statusCode).toBe(400);
        await app.close();
    });

    it('GET /api/exercises/:code : méta + aide (help nullable)', async () => {
        const app = await buildApp();
        const res = await app.inject({ method: 'GET', url: '/api/exercises/ADD' });
        expect(res.statusCode).toBe(200);
        expect(res.json()).toMatchObject({ code: 'ADD', subject: 'MATHS', category: 'CALCUL', levels: 15, questionsPerLevel: 3, available: true });
        expect(res.json()).toHaveProperty('help');
        await app.close();
    });

    it('GET /api/badges retourne 39 codes 07-§5', async () => {
        const app = await buildApp();
        const res = await app.inject({ method: 'GET', url: '/api/badges' });
        expect(res.statusCode).toBe(200);
        expect(res.json().badges).toHaveLength(39);
        const codes = res.json().badges.map((b: { code: string }) => b.code);
        for (const expected of ['FIRST_STEP', 'MARATHON', 'PERFECT', 'CALC_PRO', 'LOYAL_30']) {
            expect(codes).toContain(expected);
        }
        await app.close();
    });

    it('GET /api/exercises/:code 404 inconnu', async () => {
        const app = await buildApp();
        const res = await app.inject({ method: 'GET', url: '/api/exercises/UNKNOWN' });
        expect(res.statusCode).toBe(404);
        expect(res.json()).toMatchObject({ error: { code: 'NOT_FOUND' } });
        await app.close();
    });
});
