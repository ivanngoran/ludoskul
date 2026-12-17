import { createId } from '@paralleldrive/cuid2';
import { randomInt } from 'node:crypto';
import { TERMS_VERSION, moderatePseudo } from '@ludoskul/shared';
import type { Prisma } from '@prisma/client';
import { getPrisma } from './db.js';

/**
 * Création/liaison User + Identity (08b-§1 : 1 humain = 1 User, N Identity).
 * - Fusion uniquement sur un email VÉRIFIÉ (revue E1) : `claimVerifiedEmail` après une preuve fraîche.
 * - Pseudo unique 3-16 (suffixe si conflit), modéré (10-§2) ; DeletedPseudo réservé 30j.
 * - Pseudo par défaut aléatoire : jamais dérivé de l'email ou du téléphone (identité réelle).
 */

const PSEUDO_ANIMALS = ['Lion', 'Tigre', 'Panda', 'Koala', 'Renard', 'Hibou', 'Dauphin', 'Zebre', 'Girafe', 'Lynx', 'Loutre', 'Castor', 'Faucon', 'Gecko', 'Okapi', 'Toucan'];

/** Pseudo par défaut sans donnée personnelle (ex. « Panda_482 »). */
export function randomPseudoBase(): string {
    return `${PSEUDO_ANIMALS[randomInt(0, PSEUDO_ANIMALS.length)]}_${randomInt(100, 1000)}`;
}

/** Attestation 15+ côté serveur (revue E5) : seule la version courante des CGU compte. */
export function attestationData(
    input: { ageConfirmed?: boolean; termsVersion?: string } | undefined,
    now = new Date(),
): { ageConfirmedAt: Date | null; termsVersion: string | null; rankingPublic: boolean } {
    const ok = input?.ageConfirmed === true && input.termsVersion === TERMS_VERSION;
    return ok ? { ageConfirmedAt: now, termsVersion: TERMS_VERSION, rankingPublic: true } : { ageConfirmedAt: null, termsVersion: null, rankingPublic: false };
}

export async function ensureUniquePseudo(base: string): Promise<string> {
    const prisma = getPrisma();
    let clean = (base || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 12);
    if (clean.length < 3 || moderatePseudo(clean)) clean = randomPseudoBase();
    for (let i = 0; i < 10; i += 1) {
        const candidate = i === 0 ? clean.slice(0, 16) : `${clean.slice(0, 12)}_${i}`;
        const taken =
            (await prisma.user.findUnique({ where: { pseudo: candidate }, select: { id: true } })) ??
            (await prisma.deletedPseudo.findUnique({ where: { pseudo: candidate }, select: { id: true } }));
        if (!taken) return candidate;
    }
    return `${clean.slice(0, 8)}_${createId().slice(0, 6)}`;
}

/** Propriétaire d'un email, vérifié ou non (connexion par mot de passe uniquement). */
export async function findUserByEmail(emailNormalized: string): Promise<{ id: string; verified: boolean } | null> {
    const prisma = getPrisma();
    const identity = await prisma.identity.findUnique({
        where: { emailLower: emailNormalized },
        select: { userId: true, emailVerifiedAt: true },
    });
    return identity ? { id: identity.userId, verified: identity.emailVerifiedAt !== null } : null;
}

/**
 * À appeler UNIQUEMENT après une preuve fraîche de possession de l'email (OTP consommé, lien magique,
 * id_token OIDC `email_verified`). Si l'identité n'avait jamais été vérifiée (compte pré-inscrit par
 * quelqu'un d'autre), le compte est « repris » : mot de passe supprimé, sessions révoquées, puis
 * l'identité est marquée vérifiée (revue E1).
 */
export async function claimVerifiedEmail(emailNormalized: string, tx?: Prisma.TransactionClient): Promise<{ id: string } | null> {
    const db = tx ?? getPrisma();
    const identity = await db.identity.findUnique({ where: { emailLower: emailNormalized }, select: { id: true, userId: true, emailVerifiedAt: true } });
    if (!identity) return null;
    const now = new Date();
    if (!identity.emailVerifiedAt) {
        await db.user.update({ where: { id: identity.userId }, data: { passwordHash: null } });
        await db.authRefresh.updateMany({ where: { userId: identity.userId, revokedAt: null }, data: { revokedAt: now } });
        await db.device.updateMany({ where: { userId: identity.userId, revokedAt: null }, data: { revokedAt: now } });
    }
    await db.identity.update({ where: { id: identity.id }, data: { emailVerifiedAt: identity.emailVerifiedAt ?? now, lastUsedAt: now } });
    return { id: identity.userId };
}

/** Crée un compte dont l'email vient d'être PROUVÉ (OTP/lien) : identité email vérifiée. */
export async function createUserWithEmailIdentity(
    emailNormalized: string,
    pseudoBase: string,
    opts: { passwordHash?: string | null; attestation?: { ageConfirmed?: boolean; termsVersion?: string }; birthYear?: number | null } = {},
): Promise<{ id: string }> {
    const prisma = getPrisma();
    const pseudo = await ensureUniquePseudo(pseudoBase);
    const now = new Date();
    return prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
            data: {
                email: emailNormalized,
                passwordHash: opts.passwordHash ?? null,
                pseudo,
                birthYear: opts.birthYear ?? null,
                ...attestationData(opts.attestation, now),
            },
            select: { id: true },
        });
        await tx.identity.create({
            data: {
                userId: user.id,
                provider: 'email',
                providerSub: `email:${emailNormalized}`,
                emailLower: emailNormalized,
                emailVerifiedAt: now,
            },
        });
        return user;
    });
}
