import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setAccessToken } from '../lib/api/client.js';
import { readSlice } from '../lib/storage.js';
import { useNetStore } from './netStore.js';
import { usePrefs } from './prefsStore.js';
import { buildClientProgress, MAX_HISTORY, MAX_PENDING, useSync, type PendingAnswer } from './syncStore.js';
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
        useSync.setState({ pending: [], history: [], syncing: false, counters: { helpOpens: 0, ttsPlays: 0 }, serverCounters: null, prefsSyncedAt: null });
        usePrefs.setState({ updatedAt: null });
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

    it('clientProgress v1 : TOTAL absolu = total serveur + file, précision recalculée, niveaux et date', () => {
        const pending = [ans(1), ans(3, false), ans(2), { ...ans(5), level: 7, at: '2026-12-16T10:00:00.000Z' }];
        const server = [
            {
                exerciseCode: 'ADD' as const,
                bestScoreArcade: 0,
                bestAccuracyArcade: 0,
                maxLevelArcade: 0,
                totalSessionsArcade: 0,
                trainingQuestions: 10,
                trainingAccuracy: 50,
                trainingLevelsPracticed: [1],
                lastPlayed: null,
                lastTrainingAt: null,
            },
        ];
        expect(buildClientProgress(pending, server)).toEqual([
            // ADD : 10 serveur (50 %) + 3 hors ligne (2 bonnes) → 13 questions, (5 + 2) / 13 = 53,8 %.
            { exerciseCode: 'ADD', trainingQuestions: 13, trainingAccuracy: 53.8, trainingLevelsPracticed: [3, 7], lastTrainingAt: '2026-12-16T10:00:00.000Z' },
            { exerciseCode: 'TAB', trainingQuestions: 1, trainingAccuracy: 100, trainingLevelsPracticed: [3], lastTrainingAt: new Date(0).toISOString() },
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

    it('resync : GET /api/progress puis PUT /api/progress/sync strict, vide la file après 200 et affiche le toast', async () => {
        setAccessToken('t');
        const calls: Array<{ url: string; method?: string; body?: unknown }> = [];
        vi.stubGlobal(
            'fetch',
            vi.fn(async (url: string, init: RequestInit) => {
                calls.push({ url, method: init.method, body: init.body ? JSON.parse(init.body as string) : undefined });
                if (url === '/api/progress') {
                    return new Response(JSON.stringify({ progress: [{ exerciseCode: 'ADD', trainingQuestions: 40, trainingAccuracy: 75, trainingLevelsPracticed: [3] }] }), { status: 200 });
                }
                return new Response(
                    JSON.stringify({
                        merged: { progress: [], prefs: { theme: 'clair', accessibility: {}, updatedAt: null }, counters: { helpOpens: 0, ttsPlays: 0 } },
                        conflicts: [{ scope: 'arcade', exerciseCode: 'ADD', resolution: 'server' }],
                        badges: [],
                    }),
                    { status: 200 },
                );
            }),
        );
        useSync.getState().queueAnswer(ans(1));
        useSync.getState().queueAnswer(ans(3));
        expect(await useSync.getState().resync()).toBe(true);
        expect(calls.map((c) => `${c.method ?? 'GET'} ${c.url}`)).toEqual(['GET /api/progress', 'PUT /api/progress/sync']);
        const body = calls[1]?.body as Record<string, unknown>;
        expect(Object.keys(body).sort()).toEqual(['at', 'clientProgress', 'version']);
        expect(body).toMatchObject({ version: 'ludo:v1', clientProgress: [{ exerciseCode: 'ADD', trainingQuestions: 42, trainingLevelsPracticed: [3] }] });
        expect(useSync.getState().pending).toEqual([]);
        expect(useToasts.getState().toasts.at(-1)?.text).toMatch(/score serveur conservé/);
    });

    it('compteurs aide/🔊 envoyés en TOTAUX (base serveur apprise au premier envoi) et préférences avec updatedAt', async () => {
        setAccessToken('t');
        const bodies: Array<Record<string, unknown>> = [];
        vi.stubGlobal(
            'fetch',
            vi.fn(async (_url: string, init: RequestInit) => {
                const body = JSON.parse(init.body as string) as Record<string, unknown>;
                bodies.push(body);
                const counters = (body.counters as { helpOpens: number; ttsPlays: number } | undefined) ?? { helpOpens: 4, ttsPlays: 9 };
                return new Response(
                    JSON.stringify({ merged: { progress: [], prefs: { theme: 'jungle', accessibility: {}, updatedAt: null }, counters }, conflicts: [{ scope: 'prefs', resolution: 'merge' }], badges: [] }),
                    { status: 200 },
                );
            }),
        );
        useSync.getState().countHelpOpen();
        useSync.getState().countTts();
        useSync.getState().countTts();
        usePrefs.getState().set({ theme: 'jungle' });
        expect(await useSync.getState().resync()).toBe(true);
        expect(bodies).toHaveLength(2);
        expect(bodies[0]).toMatchObject({ clientPrefs: { theme: 'jungle', accessibility: { contrast: false, soundOn: true }, updatedAt: usePrefs.getState().updatedAt } });
        expect(bodies[0]).not.toHaveProperty('counters');
        expect(bodies[1]).toMatchObject({ clientProgress: [], counters: { helpOpens: 5, ttsPlays: 11 } });
        expect(useSync.getState().counters).toEqual({ helpOpens: 0, ttsPlays: 0 });
        expect(useSync.getState().serverCounters).toEqual({ helpOpens: 5, ttsPlays: 11 });
        // Rien de neuf : pas de nouvel envoi.
        expect(await useSync.getState().resync()).toBe(false);
        useSync.getState().countHelpOpen();
        expect(await useSync.getState().resync()).toBe(true);
        expect(bodies.at(-1)).toMatchObject({ counters: { helpOpens: 6, ttsPlays: 11 } });
        expect(bodies.at(-1)).not.toHaveProperty('clientPrefs');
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

    it('400 du serveur : la file est conservée', async () => {
        setAccessToken('t');
        vi.stubGlobal(
            'fetch',
            vi.fn(async (url: string) =>
                url === '/api/progress'
                    ? new Response(JSON.stringify({ progress: [] }), { status: 200 })
                    : new Response(JSON.stringify({ error: { code: 'VALIDATION_ERROR', message: 'Requête invalide' } }), { status: 400 }),
            ),
        );
        useSync.getState().queueAnswer(ans(1));
        expect(await useSync.getState().resync()).toBe(false);
        expect(useSync.getState().pending).toHaveLength(1);
    });
});
