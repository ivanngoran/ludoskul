import { Redis } from 'ioredis';

/**
 * Accès Redis tolérant aux pannes (09-§5 : repli Postgres si Redis indisponible).
 * - Aucune file hors-ligne : une commande échoue immédiatement si Redis est coupé.
 * - Chaque appel passe par `run()` : erreur ou délai dépassé → `null` (l'appelant bascule sur Postgres).
 * - Préfixe de clés (`REDIS_KEY_PREFIX`) pour isoler les environnements/tests.
 * - Jamais d'URL ni de détail de connexion dans les logs.
 */
export interface RedisHandle {
    /** Exécute une commande ; `null` si Redis est indisponible ou trop lent. */
    run<T>(fn: (client: Redis) => Promise<T>): Promise<T | null>;
    /** PING réel (readiness). */
    ping(): Promise<boolean>;
    readonly prefix: string;
    close(): Promise<void>;
}

const COMMAND_TIMEOUT_MS = 400;

function timeout<T>(p: Promise<T>, ms: number): Promise<T> {
    return new Promise<T>((resolve, reject) => {
        const t = setTimeout(() => reject(new Error('redis timeout')), ms);
        p.then(
            (v) => {
                clearTimeout(t);
                resolve(v);
            },
            (e: unknown) => {
                clearTimeout(t);
                reject(e instanceof Error ? e : new Error('redis error'));
            },
        );
    });
}

export function createRedisHandle(url = process.env.REDIS_URL ?? '', prefix = process.env.REDIS_KEY_PREFIX ?? 'ludoskul:'): RedisHandle {
    if (!url) {
        return {
            prefix,
            run: async () => null,
            ping: async () => false,
            close: async () => undefined,
        };
    }
    const client = new Redis(url, {
        lazyConnect: true,
        enableOfflineQueue: false,
        maxRetriesPerRequest: 1,
        connectTimeout: 1000,
        keyPrefix: prefix,
        retryStrategy: (times) => Math.min(times * 250, 5000),
    });
    // Erreurs de connexion attendues en mode dégradé : silencieuses (pas de fuite d'URL).
    client.on('error', () => undefined);
    let connecting: Promise<void> | null = null;
    function ensureConnected(): Promise<void> {
        if (client.status === 'ready') return Promise.resolve();
        if (client.status === 'wait' || client.status === 'end') {
            connecting ??= client.connect().finally(() => {
                connecting = null;
            });
        }
        return connecting ?? Promise.reject(new Error('redis indisponible'));
    }
    let closed = false;
    return {
        prefix,
        async run<T>(fn: (c: Redis) => Promise<T>): Promise<T | null> {
            if (closed) return null;
            try {
                await timeout(ensureConnected(), COMMAND_TIMEOUT_MS * 2);
                return await timeout(fn(client), COMMAND_TIMEOUT_MS);
            } catch {
                return null;
            }
        },
        async ping(): Promise<boolean> {
            const res = await this.run((c) => c.ping());
            return res === 'PONG';
        },
        async close(): Promise<void> {
            closed = true;
            try {
                if (client.status === 'ready') await client.quit();
                else client.disconnect();
            } catch {
                client.disconnect();
            }
        },
    };
}
