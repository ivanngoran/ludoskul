import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setAccessToken } from '../lib/api/client.js';
import { readSlice } from '../lib/storage.js';
import { useNetStore } from './netStore.js';
import { aggregatePending, MAX_HISTORY, MAX_PENDING, useSync, type PendingAnswer } from './syncStore.js';
import { useToasts } from './toastStore.js';

const ans = (i: number, correct = true): PendingAnswer => ({
    exerciseCode: i % 2 ? 'ADD' : 'TAB',
    level: 3,
    blockIndex: Math.floor(i / 3),
    questionHash: `h${i}`,
    correct,
    timeMs: 1000,
    at: new Date(0).toISOString(),
});

describe('file hors ligne et synchronisation', () => {
    beforeEach(() => {
        useSync.setState({ pending: [], history: [], syncing: false });
        useNetStore.setState({ apiReachable: true, browserOnline: true });
        useToasts.setState({ toasts: [] });
        setAccessToken(null);
    });
    afterEach(() => vi.unstubAllGlobals());

    it('file plafonnée à 500 réponses et persistée', () => {
        for (let i = 0; i < MAX_PENDING + 20; i++) useSync.getState().queueAnswer(ans(i));
        expect(useSync.getState().pending).toHaveLength(MAX_PENDING);
        expect(useSync.getState().pending[0]?.questionHash).toBe('h20');
        expect((readSlice<{ pending: unknown[] }>('offline')?.pending ?? []).length).toBe(MAX_PENDING);
    });

    it('historique limité aux 10 derniers blocs', () => {
        for (let i = 0; i < 15; i++) useSync.getState().recordBlock({ exerciseCode: 'ADD', level: 1, correct: 3, total: 3, at: String(i) });
        expect(useSync.getState().history).toHaveLength(MAX_HISTORY);
    });

    it('agrège par exercice/niveau avec les hash de questions (union sans double compte)', () => {
        const agg = aggregatePending([ans(1), ans(3, false), ans(2)]);
        expect(agg).toEqual([
            { exerciseCode: 'ADD', level: 3, questions: 2, correct: 1, totalTimeMs: 2000, questionHashes: ['h1', 'h3'] },
            { exerciseCode: 'TAB', level: 3, questions: 1, correct: 1, totalTimeMs: 1000, questionHashes: ['h2'] },
        ]);
    });

    it('ne synchronise pas hors ligne ni sans compte', async () => {
        const f = vi.fn();
        vi.stubGlobal('fetch', f);
        useSync.getState().queueAnswer(ans(1));
        expect(await useSync.getState().resync()).toBe(false);
        setAccessToken('t');
        useNetStore.setState({ apiReachable: false });
        expect(await useSync.getState().resync()).toBe(false);
        expect(f).not.toHaveBeenCalled();
    });

    it('resync : PUT /api/progress/sync puis vide la file et affiche le toast', async () => {
        setAccessToken('t');
        const bodies: unknown[] = [];
        vi.stubGlobal(
            'fetch',
            vi.fn(async (url: string, init: RequestInit) => {
                bodies.push({ url, method: init.method, body: JSON.parse(init.body as string) });
                return new Response(JSON.stringify({ merged: true, conflicts: [{ scope: 'arcade', resolution: 'server' }] }), { status: 200 });
            }),
        );
        useSync.getState().queueAnswer(ans(1));
        useSync.getState().queueAnswer(ans(3));
        expect(await useSync.getState().resync()).toBe(true);
        expect(bodies[0]).toMatchObject({ url: '/api/progress/sync', method: 'PUT', body: { clientProgress: { training: [{ exerciseCode: 'ADD', questions: 2 }] } } });
        expect(useSync.getState().pending).toEqual([]);
        expect(useToasts.getState().toasts.at(-1)?.text).toMatch(/score serveur conservé/);
    });

    it('échec réseau : la file est conservée', async () => {
        setAccessToken('t');
        vi.stubGlobal(
            'fetch',
            vi.fn(async () => {
                throw new TypeError('offline');
            }),
        );
        useSync.getState().queueAnswer(ans(1));
        expect(await useSync.getState().resync()).toBe(false);
        expect(useSync.getState().pending).toHaveLength(1);
    });
});
