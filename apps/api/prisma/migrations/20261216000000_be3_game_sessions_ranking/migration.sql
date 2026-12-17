-- BE-3 → BE-7 : jeu complet (décision M 2026-12-16).
-- - 4 matières ajoutées à ExerciseCategory (FRANCAIS, SCIENCES, HISTGEO, ANGLAIS).
-- - État de jeu serveur sur Session, Answer unique par (session, niveau, bloc, index).
-- - Ranking : tie-break 09-§2 (finishedAt) + index de tri complet.
-- - Défi du jour, cap XP training, signalements, clôture hebdo.
-- - Trigger : rankingPublic=false à l'insertion d'un enfant (08-§1, 08b-§2).
-- Rollback : DROP des 4 tables + colonnes ajoutées + trigger ; les valeurs d'enum
-- ajoutées ne peuvent pas être retirées sans recréer le type (runbook BE-1.1).

ALTER TYPE "ExerciseCategory" ADD VALUE 'FRANCAIS';
ALTER TYPE "ExerciseCategory" ADD VALUE 'SCIENCES';
ALTER TYPE "ExerciseCategory" ADD VALUE 'HISTGEO';
ALTER TYPE "ExerciseCategory" ADD VALUE 'ANGLAIS';

-- DropIndex
DROP INDEX "Ranking_exerciseId_weekStart_score_idx";

-- AlterTable
ALTER TABLE "Answer" ADD COLUMN     "fast" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "points" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "timedOut" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Ranking" ADD COLUMN     "finishedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "sessionId" TEXT;

-- AlterTable
ALTER TABLE "Session" ADD COLUMN     "abandoned" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "flagged" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "gameOver" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "inputMode" TEXT NOT NULL DEFAULT 'mouse',
ADD COLUMN     "invalid" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "level" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "levelsCleared" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "lives" INTEGER NOT NULL DEFAULT 3,
ADD COLUMN     "maxStreak" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "servedAt" TIMESTAMP(3),
ADD COLUMN     "servedBlock" INTEGER,
ADD COLUMN     "servedLevel" INTEGER,
ADD COLUMN     "streak" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "xpGained" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "helpOpens" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "prefsUpdatedAt" TIMESTAMP(3),
ADD COLUMN     "ttsPlays" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "DailyReward" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "exerciseCode" TEXT NOT NULL,
    "xp" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DailyReward_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TrainingXpDay" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "exerciseId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "xp" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "TrainingXpDay_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RankingReport" (
    "id" TEXT NOT NULL,
    "reporterId" TEXT NOT NULL,
    "reportedUserId" TEXT NOT NULL,
    "exerciseId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "comment" TEXT,
    "status" TEXT NOT NULL DEFAULT 'open',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RankingReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RankingWeek" (
    "id" TEXT NOT NULL,
    "weekStart" TIMESTAMP(3) NOT NULL,
    "finalizedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RankingWeek_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DailyReward_userId_day_key" ON "DailyReward"("userId", "day");

-- CreateIndex
CREATE UNIQUE INDEX "TrainingXpDay_userId_exerciseId_day_key" ON "TrainingXpDay"("userId", "exerciseId", "day");

-- CreateIndex
CREATE INDEX "RankingReport_status_createdAt_idx" ON "RankingReport"("status", "createdAt");

-- CreateIndex
CREATE INDEX "RankingReport_reporterId_createdAt_idx" ON "RankingReport"("reporterId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "RankingWeek_weekStart_key" ON "RankingWeek"("weekStart");

-- CreateIndex
CREATE INDEX "Answer_sessionId_createdAt_idx" ON "Answer"("sessionId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Answer_sessionId_level_blockIndex_questionIndex_key" ON "Answer"("sessionId", "level", "blockIndex", "questionIndex");

-- CreateIndex
CREATE INDEX "Ranking_exerciseId_weekStart_score_accuracy_timeSpent_finis_idx" ON "Ranking"("exerciseId", "weekStart", "score" DESC, "accuracy" DESC, "timeSpent", "finishedAt", "userId");

-- CreateIndex
CREATE INDEX "Session_userId_finishedAt_idx" ON "Session"("userId", "finishedAt");

-- CreateIndex
CREATE INDEX "Session_userId_createdAt_idx" ON "Session"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "DailyReward" ADD CONSTRAINT "DailyReward_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrainingXpDay" ADD CONSTRAINT "TrainingXpDay_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrainingXpDay" ADD CONSTRAINT "TrainingXpDay_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "Exercise"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RankingReport" ADD CONSTRAINT "RankingReport_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RankingReport" ADD CONSTRAINT "RankingReport_reportedUserId_fkey" FOREIGN KEY ("reportedUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RankingReport" ADD CONSTRAINT "RankingReport_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "Exercise"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- 08-§1 : rankingPublic défaut false si isChild (garantie base, en plus du code applicatif).
CREATE OR REPLACE FUNCTION ludoskul_child_ranking_private() RETURNS trigger AS $$
BEGIN
    IF NEW."isChild" THEN
        NEW."rankingPublic" := false;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "User_child_ranking_private" ON "User";
CREATE TRIGGER "User_child_ranking_private"
    BEFORE INSERT ON "User"
    FOR EACH ROW EXECUTE FUNCTION ludoskul_child_ranking_private();
