import type { FastifyInstance } from 'fastify';
import { oauthLinkSchema, oauthProviderSchema, oauthStateSchema } from '@ludoskul/shared';
import { z } from 'zod';
import { getPrisma } from '../modules/auth/db.js';
import { errorBody, normalizeEmail } from '../modules/auth/crypto.js';
import { sendFailure } from '../modules/auth/otp.js';
import { issueSession, requireUserId } from '../modules/auth/session.js';
import { authSchemas } from './auth-schemas.js';
import { findUserByEmail } from '../modules/auth/users.js';
import { createOAuthIntent, findOrCreateOAuthUser, oauthConfigured, verifyOAuthProof, type OAuthProvider } from '../modules/oauth/provider.js';

/**
 * BE-2.3 OAuth Google + Apple URL/callback/link (08b-§4, revue M2).
 * - GET url : PKCE S256 + state/nonce 10 min + cookie signé liant le state au navigateur.
 * - GET callback : state + cookie exigés, échange + vérif id_token, email_verified exigé, fusion si email vérifié.
 * - POST link (Bearer, {code, state}) : ALREADY_LINKED / EMAIL_CONFLICT + suggestedAction.
 * - Fournisseur non configuré → 503 OAUTH_PROVIDER_NOT_CONFIGURED (le front masque le bouton via /api/config/flags).
 */

const callbackQuerySchema = z.object({ code: z.string().min(1).max(2048), state: oauthStateSchema });

const NOT_CONFIGURED = { status: 503, code: 'OAUTH_PROVIDER_NOT_CONFIGURED', message: 'Ce moyen de connexion n’est pas disponible pour le moment.' };

export async function oauthRoutes(app: FastifyInstance): Promise<void> {
    app.get('/api/auth/oauth/:provider/url', { schema: authSchemas.oauthUrl }, async (req, reply) => {
        const parsed = oauthProviderSchema.safeParse((req.params as { provider: string }).provider);
        if (!parsed.success) {
            return reply.status(400).send(errorBody('VALIDATION_ERROR', 'Provider inconnu'));
        }
        if (!oauthConfigured(parsed.data)) return sendFailure(reply, NOT_CONFIGURED);
        const { url, state } = await createOAuthIntent(parsed.data, reply);
        return { url, state };
    });

    app.get('/api/auth/oauth/:provider/callback', { schema: authSchemas.oauthCallback }, async (req, reply) => {
        const providerParsed = oauthProviderSchema.safeParse((req.params as { provider: string }).provider);
        const queryParsed = callbackQuerySchema.safeParse(req.query);
        if (!providerParsed.success || !queryParsed.success) {
            return reply.status(400).send(errorBody('VALIDATION_ERROR', 'Callback OAuth invalide'));
        }
        const provider: OAuthProvider = providerParsed.data;
        const profile = await verifyOAuthProof(req, reply, provider, queryParsed.data.code, queryParsed.data.state);
        if ('status' in profile) return sendFailure(reply, profile);
        if (!profile.emailVerified) {
            return reply.status(422).send(errorBody('EMAIL_INVALID', 'Email non vérifié chez le provider'));
        }
        const { userId, created } = await findOrCreateOAuthUser(provider, profile);
        const prisma = getPrisma();
        const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
        const { accessToken, refreshExpiresAt } = await issueSession(reply, user.id);
        return reply.status(created ? 201 : 200).send({
            user: { id: user.id, pseudo: user.pseudo, level: user.level, xp: user.xp },
            accessToken,
            refreshExpiresAt,
        });
    });

    app.post('/api/auth/oauth/:provider/link', { schema: authSchemas.oauthLink }, async (req, reply) => {
        const userId = await requireUserId(req, reply);
        if (!userId) return;
        const providerParsed = oauthProviderSchema.safeParse((req.params as { provider: string }).provider);
        const bodyParsed = oauthLinkSchema.safeParse(req.body);
        if (!providerParsed.success || !bodyParsed.success) {
            return reply.status(400).send(errorBody('VALIDATION_ERROR', 'Liaison OAuth invalide'));
        }
        const provider: OAuthProvider = providerParsed.data;
        const prisma = getPrisma();
        const profile = await verifyOAuthProof(req, reply, provider, bodyParsed.data.code, bodyParsed.data.state);
        if ('status' in profile) return sendFailure(reply, profile);
        if (!profile.emailVerified) {
            return reply.status(422).send(errorBody('EMAIL_INVALID', 'Email non vérifié chez le provider'));
        }
        const already = await prisma.identity.findUnique({
            where: { provider_providerSub: { provider, providerSub: profile.sub } },
            select: { userId: true },
        });
        if (already) {
            if (already.userId === userId) {
                return reply.status(409).send(errorBody('ALREADY_LINKED', 'Ce compte est déjà lié'));
            }
            const otherEmail = normalizeEmail(profile.email);
            const mine = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
            if (mine?.email && normalizeEmail(mine.email) === otherEmail) {
                return reply
                    .status(409)
                    .send(errorBody('EMAIL_CONFLICT', 'Un autre compte utilise cet email vérifié', { suggestedAction: 'merge_accounts' }));
            }
            return reply
                .status(409)
                .send(errorBody('EMAIL_CONFLICT', 'Ce compte appartient à un autre utilisateur', { suggestedAction: 'use_other_account' }));
        }
        const emailOwner = profile.isRelay ? null : await findUserByEmail(normalizeEmail(profile.email));
        if (emailOwner && emailOwner.id !== userId) {
            return reply
                .status(409)
                .send(errorBody('EMAIL_CONFLICT', 'Cet email est déjà utilisé', { suggestedAction: 'use_other_account' }));
        }
        await prisma.identity.create({
            data: {
                userId,
                provider,
                providerSub: profile.sub,
                // L'email est déjà porté par l'identité email du même compte : pas de doublon (unique emailLower).
                emailLower: profile.isRelay || emailOwner ? null : normalizeEmail(profile.email),
                emailVerifiedAt: new Date(),
            },
        });
        return { linked: true, provider };
    });
}
