import { create } from 'zustand';
import type { ExerciseCode, SessionMode } from '@ludoskul/shared/catalog';
import { getAccessToken } from '../lib/api/client.js';
import { endpoints } from '../lib/api/endpoints.js';
import type { ProgressItem, SyncBody, SyncResponse } from '../lib/api/types.js';
import { readSlice, writeSlice } from '../lib/storage.js';
import { isOnline } from './netStore.js';
import { localThemeOf, usePrefs, type Prefs } from './prefsStore.js';
import { toast } from './toastStore.js';

/** File hors-ligne opposable 08b-§5 : ≤ 500 réponses, historique des 10 derniers blocs. */
export const MAX_PENDING = 500;
export const MAX_HISTORY = 10;
/** Écart maximal accepté par le serveur sur `trainingQuestions` en une synchronisation. */
export const SYNC_TRAINING_MAX_DELTA = 2000;

export interface PendingAnswer {
    exerciseCode: ExerciseCode;
    level: number;
    blockIndex: number;
    questionHash: string;
    correct: boolean;
    timeMs: number;
    at: string;
}

export interface BlockRecord {
    exerciseCode: ExerciseCode;
    level: number;
    correct: number;
    total: number;
    at: string;
}

export interface LastPlayed {
    code: ExerciseCode;
    mode: SessionMode;
    level: number;
}

export interface Counters {
    helpOpens: number;
    ttsPlays: number;
}

interface OfflineSlice {
    pending: PendingAnswer[];
    history: BlockRecord[];
    /** Ouvertures d'aide et lectures 🔊 pas encore envoyées (badges CURIOUS / LISTENER). */
    counters: Counters;
    /** Derniers totaux connus du serveur (les compteurs envoyés sont des TOTAUX, le serveur garde le max). */
    serverCounters: Counters | null;
    /** `updatedAt` des préférences déjà acceptées par une synchronisation. */
    prefsSyncedAt: string | null;
}

interface SyncState extends OfflineSlice {
    lastPlayed: Partial<Record<string, LastPlayed>> & { last?: LastPlayed };
    syncing: boolean;
    queueAnswer: (a: PendingAnswer) => void;
    recordBlock: (b: BlockRecord) => void;
    setLastPlayed: (p: LastPlayed) => void;
    countHelpOpen: () => void;
    countTts: () => void;
    resync: () => Promise<boolean>;
}

const ZERO: Counters = { helpOpens: 0, ttsPlays: 0 };

function slice(s: OfflineSlice): OfflineSlice {
    return { pending: s.pending, history: s.history, counters: s.counters, serverCounters: s.serverCounters, prefsSyncedAt: s.prefsSyncedAt };
}

function persist(s: OfflineSlice): void {
    writeSlice('offline', slice(s));
}

function asCounters(v: unknown): Counters | null {
    if (!v || typeof v !== 'object') return null;
    const c = v as Partial<Record<keyof Counters, unknown>>;
    const n = (x: unknown) => (typeof x === 'number' && Number.isInteger(x) && x >= 0 ? x : 0);
    return { helpOpens: n(c.helpOpens), ttsPlays: n(c.ttsPlays) };
}

const initial = readSlice<Partial<Record<keyof OfflineSlice, unknown>>>('offline');

function round1(n: number): number {
    return Math.round(n * 10) / 10;
}

/**
 * Progression d'entraînement à envoyer (`clientProgress` v1, objets stricts) : `trainingQuestions` est un TOTAL
 * absolu = total serveur connu + réponses hors ligne en file (le serveur garde le max, plafonné à +2000).
 * La précision est recalculée sur l'ensemble (serveur + file).
 */
export function buildClientProgress(pending: PendingAnswer[], server: ProgressItem[]): SyncBody['clientProgress'] {
    const byCode = new Map<ExerciseCode, { n: number; ok: number; levels: Set<number>; last: string }>();
    for (const a of pending) {
        const cur = byCode.get(a.exerciseCode) ?? { n: 0, ok: 0, levels: new Set<number>(), last: a.at };
        cur.n += 1;
        cur.ok += a.correct ? 1 : 0;
        if (Number.isInteger(a.level) && a.level >= 1 && a.level <= 15) cur.levels.add(a.level);
        if (Date.parse(a.at) > Date.parse(cur.last)) cur.last = a.at;
        byCode.set(a.exerciseCode, cur);
    }
    const known = new Map(server.map((p) => [p.exerciseCode, p]));
    return [...byCode.entries()].map(([exerciseCode, local]) => {
        const s = known.get(exerciseCode);
        const serverQ = s?.trainingQuestions ?? 0;
        const serverAcc = s?.trainingAccuracy ?? 0;
        const added = Math.min(local.n, SYNC_TRAINING_MAX_DELTA);
        const total = serverQ + added;
        const accuracy = total ? round1((serverAcc * serverQ + (local.ok / local.n) * 100 * added) / total) : 0;
        const item: SyncBody['clientProgress'][number] = {
            exerciseCode,
            trainingQuestions: total,
            trainingAccuracy: Math.min(100, Math.max(0, accuracy)),
            trainingLevelsPracticed: [...local.levels].sort((a, b) => a - b),
        };
        if (!Number.isNaN(Date.parse(local.last))) item.lastTrainingAt = new Date(local.last).toISOString();
        return item;
    });
}

/** Préférences locales → `clientPrefs` (objet strict). */
export function clientPrefsOf(p: Prefs, updatedAt: string): NonNullable<SyncBody['clientPrefs']> {
    return {
        theme: p.theme,
        accessibility: {
            contrast: p.theme === 'contraste',
            dyslexiaFont: p.dyslexiaFont,
            reducedMotion: p.reducedMotion === 'on',
            soundOn: p.soundOn,
            fontScale: p.fontScale,
        },
        updatedAt,
    };
}

/** Le serveur a des préférences plus récentes : on les applique localement. */
function applyServerPrefs(res: SyncResponse): void {
    const server = res.merged.prefs;
    const patch: Partial<Prefs> = {};
    const theme = localThemeOf(server.theme);
    if (theme) patch.theme = theme;
    const a = server.accessibility;
    if (typeof a.dyslexiaFont === 'boolean') patch.dyslexiaFont = a.dyslexiaFont;
    if (typeof a.soundOn === 'boolean') patch.soundOn = a.soundOn;
    if (typeof a.reducedMotion === 'boolean') patch.reducedMotion = a.reducedMotion ? 'on' : 'auto';
    if (a.fontScale === 1 || a.fontScale === 1.15 || a.fontScale === 1.3) patch.fontScale = a.fontScale;
    usePrefs.getState().applyServer(patch, server.updatedAt);
}

export const useSync = create<SyncState>((set, get) => ({
    pending: Array.isArray(initial?.pending) ? (initial.pending as PendingAnswer[]) : [],
    history: Array.isArray(initial?.history) ? (initial.history as BlockRecord[]) : [],
    counters: asCounters(initial?.counters) ?? { ...ZERO },
    serverCounters: asCounters(initial?.serverCounters),
    prefsSyncedAt: typeof initial?.prefsSyncedAt === 'string' ? initial.prefsSyncedAt : null,
    lastPlayed: readSlice<SyncState['lastPlayed']>('lastPlayed') ?? {},
    syncing: false,

    queueAnswer: (a) => {
        set({ pending: [...get().pending, a].slice(-MAX_PENDING) });
        persist(get());
    },

    recordBlock: (b) => {
        set({ history: [...get().history, b].slice(-MAX_HISTORY) });
        persist(get());
    },

    setLastPlayed: (p) => {
        const lastPlayed = { ...get().lastPlayed, [p.code]: p, last: p };
        set({ lastPlayed });
        writeSlice('lastPlayed', lastPlayed);
    },

    countHelpOpen: () => {
        const c = get().counters;
        set({ counters: { ...c, helpOpens: c.helpOpens + 1 } });
        persist(get());
    },

    countTts: () => {
        const c = get().counters;
        set({ counters: { ...c, ttsPlays: c.ttsPlays + 1 } });
        persist(get());
    },

    /**
     * `PUT /api/progress/sync` (08b-§5) : progression d'entraînement hors ligne, préférences et compteurs.
     * La file n'est vidée qu'après un 200 ; un échec la conserve pour la prochaine tentative.
     */
    resync: async () => {
        const st = get();
        if (st.syncing || !isOnline() || !getAccessToken()) return false;
        const prefs = usePrefs.getState();
        const prefsAt = prefs.updatedAt;
        const prefsDirty = Boolean(prefsAt && prefsAt !== st.prefsSyncedAt);
        const counters = st.counters;
        const countersDirty = counters.helpOpens > 0 || counters.ttsPlays > 0;
        const pending = st.pending;
        if (!pending.length && !prefsDirty && !countersDirty) return false;
        set({ syncing: true });
        try {
            // Totaux serveur connus : `trainingQuestions` est envoyé en valeur absolue.
            const server = pending.length ? (await endpoints.progress()).progress : [];
            const total = (base: Counters): Counters => ({ helpOpens: base.helpOpens + counters.helpOpens, ttsPlays: base.ttsPlays + counters.ttsPlays });
            const body: SyncBody = { version: 'ludo:v1', at: new Date().toISOString(), clientProgress: buildClientProgress(pending, server) };
            if (prefsDirty && prefsAt) body.clientPrefs = clientPrefsOf(prefs, prefsAt);
            if (countersDirty && st.serverCounters) body.counters = total(st.serverCounters);
            let res = await endpoints.sync(body);
            if (countersDirty && !st.serverCounters) {
                // Totaux serveur inconnus sur cet appareil : on les apprend, puis on envoie les nôtres par-dessus.
                res = await endpoints.sync({ version: 'ludo:v1', at: new Date().toISOString(), clientProgress: [], counters: total(res.merged.counters) });
            }
            const cur = get();
            set({
                pending: cur.pending.slice(pending.length),
                counters: { helpOpens: Math.max(0, cur.counters.helpOpens - counters.helpOpens), ttsPlays: Math.max(0, cur.counters.ttsPlays - counters.ttsPlays) },
                serverCounters: res.merged.counters,
                prefsSyncedAt: prefsDirty ? prefsAt : cur.prefsSyncedAt,
            });
            if (res.conflicts.some((c) => c.scope === 'prefs' && c.resolution === 'server')) {
                applyServerPrefs(res);
                set({ prefsSyncedAt: usePrefs.getState().updatedAt });
            }
            persist(get());
            if (pending.length) {
                const serverWins = res.conflicts.some((c) => c.resolution === 'server' && c.scope !== 'prefs');
                toast(serverWins ? 'Progression synchronisée ☁️ (score serveur conservé)' : 'Progression synchronisée ☁️✓', 'success');
            }
            return true;
        } catch {
            return false;
        } finally {
            set({ syncing: false });
        }
    },
}));
