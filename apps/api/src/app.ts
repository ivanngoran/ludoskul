import Fastify, { type FastifyError, type FastifyInstance } from 'fastify';
import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import { randomUUID } from 'node:crypto';
import { config, assertProdConfig, cspDirectives, parseTrustProxy, rateLimits } from './config.js';
import { deriveKey } from './modules/auth/crypto.js';
import { isProduction } from './modules/env.js';
import { createLimiter } from './modules/limits.js';
import { healthRoutes } from './routes/health.js';
import { exerciseRoutes } from './routes/exercises.js';
import { sessionRoutes } from './routes/sessions.js';
import { configRoutes } from './routes/schemas.js';
import { progressRoutes } from './routes/progress.js';
import { rankingRoutes } from './routes/ranking.js';
import { getPrisma } from './modules/auth/db.js';
import type { GameDeps } from './modules/game/deps.js';
import { createRedisHandle } from './modules/redis.js';
import { attachRankingSocket } from './modules/ranking/realtime.js';
import { emailOtpRoutes } from './routes/auth-email.js';
import { passwordRoutes } from './routes/auth-password.js';
import { oauthRoutes } from './routes/auth-oauth.js';
import { phoneRoutes } from './routes/auth-phone.js';
import { guestRoutes } from './routes/auth-guest.js';
import { identityRoutes } from './routes/auth-identities.js';
import { deviceRoutes } from './routes/auth-devices.js';
import { familyRoutes } from './routes/auth-family.js';
import { profileRoutes } from './routes/auth-profile.js';
import { mergeRoutes } from './routes/auth-merge.js';

/** En-tête anti-CSRF exigé sur les routes authentifiées par cookie. */
export const CSRF_HEADER = 'x-ludoskul-csrf';
const COOKIE_ROUTES = new Set(['/api/auth/refresh', '/api/auth/logout']);
const REQUEST_ID_RE = /^[A-Za-z0-9._-]{8,64}$/;

export async function buildApp(): Promise<FastifyInstance> {
    // Fail-fast prod (10-§2, 19-§2) : CORS/JWT requis avant tout plugin.
    assertProdConfig();
    // Logs JSON sans PII (10-§2) : jamais email/téléphone/code/OTP/mot de passe.
    const app = Fastify({
        logger: {
            level: 'info',
            serializers: {
                req(req) {
                    // Jamais la query string (lien magique, curseurs, childId…) : chemin seul (10-§2).
                    return { id: req.id, method: req.method, url: req.url.split('?')[0] };
                },
            },
        },
        // x-request-id client accepté seulement s'il est court et sans caractère spécial (injection de logs).
        requestIdHeader: false,
        genReqId: (req) => {
            const h = req.headers['x-request-id'];
            return typeof h === 'string' && REQUEST_ID_RE.test(h) ? h : randomUUID();
        },
        // Derrière un proxy/CDN : `TRUST_PROXY` (nombre de sauts ou IP/CIDR) pour que req.ip soit l'IP réelle.
        // Défaut false : sinon un client pourrait choisir son IP via X-Forwarded-For et contourner les limites.
        trustProxy: parseTrustProxy(),
        // Validation stricte (10-§2) : un champ inconnu est REFUSÉ (400) au lieu d'être retiré en silence.
        ajv: { customOptions: { removeAdditional: false } },
        bodyLimit: 64 * 1024,
    });
    // Erreurs au format opposable {error:{code,message}} FR (08-§2, backend.instructions).
    // Placé AVANT les register : les contextes encapsulés héritent du handler
    // parent au moment de leur création (sinon le handler par défaut sérialise
    // l'erreur brute, ex 429 avec statusCode/error exposés).
    app.setErrorHandler((err: FastifyError, req, reply) => {
        const status = err.statusCode ?? 500;
        if (status >= 500) {
            // 10-§2 : détail serveur loggé, client reçoit un FR générique (jamais err.message brut).
            req.log.error({ err, requestId: req.id, status }, 'erreur interne API');
            return reply.status(status).send({
                error: { code: 'INTERNAL', message: 'Une erreur interne est survenue, réessaie plus tard.' },
            });
        }
        // Validation Fastify (schémas OpenAPI) → code opposable VALIDATION_ERROR FR.
        if (err.code === 'FST_ERR_VALIDATION') {
            return reply.status(status).send({
                error: { code: 'VALIDATION_ERROR', message: 'Requête invalide' },
            });
        }
        // Erreurs internes Fastify (JSON invalide, type de contenu, taille…) : code et message FR génériques.
        if (typeof err.code === 'string' && err.code.startsWith('FST_')) {
            if (status === 413) return reply.status(413).send({ error: { code: 'PAYLOAD_TOO_LARGE', message: 'Requête trop volumineuse' } });
            if (status === 415) return reply.status(415).send({ error: { code: 'UNSUPPORTED_MEDIA_TYPE', message: 'Format de requête non pris en charge' } });
            return reply.status(status).send({ error: { code: 'VALIDATION_ERROR', message: 'Requête invalide' } });
        }
        const code = err.code ?? 'INTERNAL';
        const message = typeof err.message === 'string' && err.message.length > 0 ? err.message : 'Requête invalide';
        return reply.status(status).send({ error: { code, message } });
    });
    app.setNotFoundHandler((_req, reply) => reply.status(404).send({ error: { code: 'NOT_FOUND', message: 'Ressource introuvable' } }));
    // CORS = origine front seule (10-§2). Refuse origine inconnue.
    // Cookie refresh (path /api/auth) : credentials autorisés pour l'origine front seule + en-tête CSRF.
    await app.register(cors, {
        origin: config.corsOrigins,
        credentials: true,
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization', CSRF_HEADER, 'X-Request-Id'],
        exposedHeaders: ['x-request-id', 'retry-after'],
        maxAge: 600,
    });
    // CSRF (10-§2) : toute route authentifiée par le cookie refresh exige l'en-tête `X-Ludoskul-CSRF: 1`
    // (un formulaire cross-site ne peut pas l'envoyer ; un fetch cross-origin déclenche un preflight refusé).
    // Comparaison sur la route RÉSOLUE (`routeOptions.url`) et non l'URL brute : `/api/auth/%72efresh`
    // atteint la même route et ne doit pas échapper au contrôle.
    app.addHook('onRequest', async (req, reply) => {
        const route = req.routeOptions.url ?? req.url.split('?')[0];
        if (req.method === 'POST' && COOKIE_ROUTES.has(route) && req.headers[CSRF_HEADER] !== '1') {
            return reply.status(403).send({ error: { code: 'CSRF_REQUIRED', message: 'Requête refusée : en-tête de sécurité manquant.' } });
        }
        return undefined;
    });
    // Helmet CSP stricte opposable 10-§2 + HSTS + nosniff.
    await app.register(helmet, {
        contentSecurityPolicy: { directives: cspDirectives() },
        hsts: { maxAge: 31536000, includeSubDomains: true, preload: true },
        noSniff: true,
    });
    await app.register(rateLimit, {
        max: Number(process.env.RATE_LIMIT_MAX ?? rateLimits.globalMax),
        timeWindow: rateLimits.globalWindow,
        // Tests : pas de rate-limit sauf RATE_LIMIT_MAX explicite (test 429 dédié).
        allowList: () => process.env.NODE_ENV === 'test' && !process.env.RATE_LIMIT_MAX,
        // 429 au format opposable {error:{code,message}} FR (08-§2, backend.instructions).
        errorResponseBuilder: (_req, context) => {
            const err = new Error(`Trop de requêtes, réessaie dans ${context.after}.`) as FastifyError;
            err.statusCode = 429;
            err.code = 'RATE_LIMITED';
            return err;
        },
    });
    // Cookies signés (state OAuth, revue M2) : sous-clé HKDF dédiée, distincte de la clé JWT.
    await app.register(cookie, { secret: deriveKey(config.jwtSecret || 'ludoskul-dev-only', 'cookie-sign').toString('hex') });
    // Traçabilité sans PII : expose l'id requête en réponse (corrélé aux logs JSON).
    app.addHook('onSend', async (req, reply) => {
        reply.header('x-request-id', req.id);
    });
    await app.register(swagger, {
        openapi: { info: { title: 'Ludoskul API', version: '0.1.0' }, paths: {} },
    });
    // Swagger UI : jamais en production (surface d'attaque, inventaire des routes). La spec reste générée pour openapi.json.
    if (!isProduction()) {
        await app.register(swaggerUi, { routePrefix: '/api/docs' });
    }
    // Dépendances jeu/classement : une instance Redis + socket.io par application, fermées à l'arrêt.
    const prisma = getPrisma();
    const redis = createRedisHandle();
    const deps: GameDeps = { prisma, redis, broadcaster: null };
    // Limites anti-abus par IP/cible (revue E2/E6/M7) : Redis partagé, repli mémoire.
    app.decorate('limiter', createLimiter(redis));
    deps.broadcaster = attachRankingSocket(app, { prisma, redis }, config.corsOrigins);
    app.addHook('preClose', async () => {
        await deps.broadcaster?.close();
    });
    app.addHook('onClose', async () => {
        await redis.close();
    });
    await app.register(async (scope) => healthRoutes(scope, deps));
    await app.register(async (scope) => exerciseRoutes(scope, deps));
    await app.register(async (scope) => sessionRoutes(scope, deps));
    await app.register(async (scope) => progressRoutes(scope, deps));
    await app.register(async (scope) => rankingRoutes(scope, deps));
    await app.register(configRoutes);
    await app.register(emailOtpRoutes);
    await app.register(passwordRoutes);
    await app.register(oauthRoutes);
    await app.register(phoneRoutes);
    await app.register(guestRoutes);
    await app.register(identityRoutes);
    await app.register(deviceRoutes);
    await app.register(familyRoutes);
    await app.register(profileRoutes);
    await app.register(mergeRoutes);
    return app;
}
