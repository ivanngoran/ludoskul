import { PSEUDO_NOT_ALLOWED_MESSAGE, moderatePseudo } from '@ludoskul/shared';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { errorBody } from './crypto.js';

/**
 * Hook `preValidation` (revue E5) : modère le pseudo brut AVANT la validation de forme, pour que
 * « Lucas Martin » ou « jean@gmail.com » reçoivent le message bienveillant PSEUDO_NOT_ALLOWED
 * plutôt qu'un VALIDATION_ERROR technique. À poser sur toute route qui crée ou modifie un pseudo.
 */
export async function pseudoGuard(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const body = req.body;
    const raw = body && typeof body === 'object' ? (body as { pseudo?: unknown }).pseudo : undefined;
    if (typeof raw !== 'string' || moderatePseudo(raw) === null) return;
    await reply.status(400).send(errorBody('PSEUDO_NOT_ALLOWED', PSEUDO_NOT_ALLOWED_MESSAGE));
}
