import { create } from 'zustand';
import type { ExerciseCode, SessionMode } from '@ludoskul/shared/catalog';
import { getAccessToken } from '../lib/api/client.js';
import { endpoints } from '../lib/api/endpoints.js';
import { readSlice, writeSlice } from '../lib/storage.js';
import { isOnline } from './netStore.js';
import { toast } from './toastStore.js';

/** File hors-ligne opposable 08b-§5 : ≤ 500 réponses, historique des 10 derniers blocs. */
export const MAX_PENDING = 500;
export const MAX_HISTORY = 10;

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

interface OfflineSlice {
    pending: PendingAnswer[];
    history: BlockRecord[];
}

interface SyncState extends OfflineSlice {
    lastPlayed: Partial<Record<string, LastPlayed>> & { last?: LastPlayed };
    syncing: boolean;
    queueAnswer: (a: PendingAnswer) => void;
    recordBlock: (b: BlockRecord) => void;
    setLastPlayed: (p: LastPlayed) => void;
    resync: () => Promise<boolean>;
}

function persist(s: OfflineSlice): void {
    writeSlice('offline', { pending: s.pending, history: s.history });
}

const initial = readSlice<OfflineSlice>('offline');

/** Agrège la file par (exercice, niveau) ; les `questionHash` permettent l'union sans double comptage côté serveur. */
export function aggregatePending(pending: PendingAnswer[]) {
    const map = new Map<string, { exerciseCode: ExerciseCode; level: number; questions: number; correct: number; totalTimeMs: number; questionHashes: string[] }>();
    for (const a of pending) {
        const key = `${a.exerciseCode}:${a.level}`;
        const cur = map.get(key) ?? { exerciseCode: a.exerciseCode, level: a.level, questions: 0, correct: 0, totalTimeMs: 0, questionHashes: [] };
        cur.questions += 1;
        cur.correct += a.correct ? 1 : 0;
        cur.totalTimeMs += a.timeMs;
        cur.questionHashes.push(a.questionHash);
        map.set(key, cur);
    }
    return [...map.values()];
}

export const useSync = create<SyncState>((set, get) => ({
    pending: Array.isArray(initial?.pending) ? initial.pending : [],
    history: Array.isArray(initial?.history) ? initial.history : [],
    lastPlayed: readSlice<SyncState['lastPlayed']>('lastPlayed') ?? {},
    syncing: false,

    queueAnswer: (a) => {
        const pending = [...get().pending, a].slice(-MAX_PENDING);
        set({ pending });
        persist({ pending, history: get().history });
    },

    recordBlock: (b) => {
        const history = [...get().history, b].slice(-MAX_HISTORY);
        set({ history });
        persist({ pending: get().pending, history });
    },

    setLastPlayed: (p) => {
        const lastPlayed = { ...get().lastPlayed, [p.code]: p, last: p };
        set({ lastPlayed });
        writeSlice('lastPlayed', lastPlayed);
    },

    resync: async () => {
        const { pending, syncing } = get();
        if (syncing || pending.length === 0 || !isOnline() || !getAccessToken()) return false;
        set({ syncing: true });
        try {
            const res = await endpoints.sync({
                clientProgress: { training: aggregatePending(pending) },
                clientPrefs: readSlice('prefs') ?? {},
                at: new Date().toISOString(),
            });
            const sent = pending.length;
            const rest = get().pending.slice(sent);
            set({ pending: rest });
            persist({ pending: rest, history: get().history });
            const serverWins = res?.conflicts?.some((c) => c.resolution === 'server');
            toast(serverWins ? 'Progression synchronisée ☁️ (score serveur conservé)' : 'Progression synchronisée ☁️✓', 'success');
            return true;
        } catch {
            return false;
        } finally {
            set({ syncing: false });
        }
    },
}));
