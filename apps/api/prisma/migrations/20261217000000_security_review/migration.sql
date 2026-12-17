-- Revue sécurité 2026-12-17 (docs/10-§6).
-- E5 : attestation d'âge 15+ côté serveur + version des CGU ; classement public désactivé par défaut.
-- E1 : inscription par mot de passe en attente de vérification de l'email (charge utile chiffrée).
-- Rollback : DROP COLUMN des 3 colonnes ajoutées ; ALTER "rankingPublic" SET DEFAULT true.

ALTER TABLE "User" ADD COLUMN "ageConfirmedAt" TIMESTAMP(3);
ALTER TABLE "User" ADD COLUMN "termsVersion" TEXT;
ALTER TABLE "User" ALTER COLUMN "rankingPublic" SET DEFAULT false;

-- Aucun compte existant n'a d'attestation serveur : classement public désactivé (réactivable par
-- l'utilisateur 15+ via PATCH /api/auth/me {ageConfirmed:true}, ou par le parent pour un enfant).
UPDATE "User" SET "rankingPublic" = false WHERE "ageConfirmedAt" IS NULL;

ALTER TABLE "OtpChallenge" ADD COLUMN "payloadEncrypted" TEXT;

-- Sync : compteurs fun (helpOpens/ttsPlays) plafonnés par synchronisation et par jour UTC.
ALTER TABLE "User" ADD COLUMN "countersDay" TEXT;
ALTER TABLE "User" ADD COLUMN "helpOpensDay" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "User" ADD COLUMN "ttsPlaysDay" INTEGER NOT NULL DEFAULT 0;
