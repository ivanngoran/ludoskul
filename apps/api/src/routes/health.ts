import type { FastifyInstance } from 'fastify';
import type { GameDeps } from '../modules/game/deps.js';
import { openApiSchemas } from './schemas.js';

const DB_CHECK_TIMEOUT_MS = 1500;

async function dbUp(deps: GameDeps): Promise<boolean> {
    let timer: NodeJS.Timeout | undefined;
    try {
        const ping = deps.prisma.$queryRaw`SELECT 1`;
        const timeout = new Promise<never>((_, reject) => {
            timer = setTimeout(() => reject(new Error('timeout')), DB_CHECK_TIMEOUT_MS);
        });
        await Promise.race([ping, timeout]);
        return true;
    } catch {
        return false;
    } finally {
        if (timer) clearTimeout(timer);
    }
}

export async function healthRoutes(app: FastifyInstance, deps: GameDeps): Promise<void> {
    // BE-1.2 : /health 200 <50ms, sans dépendance DB/Redis, hors rate-limit (sondes Railway/Render + k6).
    app.get('/health', { config: { rateLimit: false }, schema: openApiSchemas.health }, async () => ({ ok: true as const, at: new Date().toISOString() }));
    // /ready : vrais checks Postgres (SELECT 1) + Redis (PING), sans détail d'erreur (10-§2).
    // Postgres est requis ; Redis est dégradable (repli classement Postgres, 09-§5) donc seulement signalé.
    app.get('/ready', { config: { rateLimit: false }, schema: openApiSchemas.ready }, async (_req, reply) => {
        const [db, redis] = await Promise.all([dbUp(deps), deps.redis.ping()]);
        const state = { ok: db, db: db ? ('up' as const) : ('down' as const), redis: redis ? ('up' as const) : ('down' as const) };
        return reply.status(db ? 200 : 503).send(state);
    });
}
