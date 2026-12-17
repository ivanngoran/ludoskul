import type { PrismaClient } from '@prisma/client';
import type { RedisHandle } from '../redis.js';
import type { RankingBroadcaster } from '../ranking/realtime.js';

/** Dépendances partagées par les routes jeu/classement (une instance par application Fastify). */
export interface GameDeps {
    prisma: PrismaClient;
    redis: RedisHandle;
    /** Temps réel classement ; null si le socket n'est pas attaché. */
    broadcaster: RankingBroadcaster | null;
}
