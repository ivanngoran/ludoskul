/**
 * Stockage local versionné (08b-§5) : une seule clé `ludo:v1` (préférences, invité local, file hors-ligne,
 * historique des 10 derniers blocs, dernier exercice joué). Jamais de jeton d'accès ici (AGENTS.md).
 * Migration automatique depuis `ludo:v0` (anciennes clés plates).
 */
export const STORAGE_KEY = 'ludo:v1';
export const LEGACY_KEY = 'ludo:v0';

export interface StorageRoot {
    version: 1;
    [slice: string]: unknown;
}

function safeStorage(): Storage | null {
    try {
        return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
    } catch {
        return null;
    }
}

interface LegacyV0 {
    theme?: unknown;
    sound?: unknown;
    pseudo?: unknown;
}

/** v0 (prototype) : `{theme, sound, pseudo}` à plat → v1 `{version:1, prefs:{theme, soundOn}, localGuest:{pseudo}}`. */
export function migrateV0(v0: LegacyV0): StorageRoot {
    const root: StorageRoot = { version: 1 };
    const prefs: Record<string, unknown> = {};
    if (typeof v0.theme === 'string') prefs.theme = v0.theme === 'nuit' ? 'sombre' : v0.theme === 'default' ? 'clair' : v0.theme;
    if (typeof v0.sound === 'boolean') prefs.soundOn = v0.sound;
    if (Object.keys(prefs).length) root.prefs = prefs;
    if (typeof v0.pseudo === 'string') root.localGuest = { pseudo: v0.pseudo, createdAt: new Date(0).toISOString() };
    return root;
}

export function readRoot(): StorageRoot {
    const s = safeStorage();
    if (!s) return { version: 1 };
    try {
        const raw = s.getItem(STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw) as Partial<StorageRoot>;
            if (parsed && parsed.version === 1) return parsed as StorageRoot;
        }
        const legacy = s.getItem(LEGACY_KEY);
        if (legacy) {
            const migrated = migrateV0(JSON.parse(legacy) as LegacyV0);
            s.setItem(STORAGE_KEY, JSON.stringify(migrated));
            s.removeItem(LEGACY_KEY);
            return migrated;
        }
    } catch {
        // Donnée corrompue : on repart proprement plutôt que d'afficher une page blanche.
    }
    return { version: 1 };
}

export function readSlice<T>(slice: string): T | undefined {
    return readRoot()[slice] as T | undefined;
}

export function writeSlice(slice: string, value: unknown): void {
    const s = safeStorage();
    if (!s) return;
    const current = readRoot();
    const root: StorageRoot = value === undefined ? (Object.fromEntries(Object.entries(current).filter(([k]) => k !== slice)) as StorageRoot) : { ...current, [slice]: value };
    try {
        s.setItem(STORAGE_KEY, JSON.stringify(root));
    } catch {
        // Quota plein : on ignore (le jeu reste jouable).
    }
}

export function clearLocalData(): void {
    const s = safeStorage();
    s?.removeItem(STORAGE_KEY);
    s?.removeItem(LEGACY_KEY);
}
