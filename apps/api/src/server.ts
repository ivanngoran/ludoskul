import { assertRuntimeEnv } from './modules/env.js';
import { buildApp } from './app.js';
import { config } from './config.js';
import { getPrisma } from './modules/auth/db.js';
import { startWeeklyJob } from './modules/ranking/service.js';

// C1 : refus de démarrer sans NODE_ENV explicite (production | development | test).
assertRuntimeEnv();
const app = await buildApp();
// BE-5.4 : clôture hebdo du classement (lundi 00:00 UTC), idempotente.
const stopWeekly = startWeeklyJob(getPrisma());
app.addHook('onClose', async () => {
    stopWeekly();
});
await app.listen({ port: config.port, host: config.host });
