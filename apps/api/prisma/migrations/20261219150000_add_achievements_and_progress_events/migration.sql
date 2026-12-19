-- CreateEnum
CREATE TYPE "progress_event_kind" AS ENUM ('level_up', 'level_down', 'rank_up', 'rank_down', 'achievement', 'secret', 'revoked', 'title');

-- AlterTable
ALTER TABLE "players" ADD COLUMN     "syncedLevel" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "syncedRank" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "achievements" (
    "index" INTEGER NOT NULL,
    "unlockedOn" VARCHAR(10) NOT NULL,
    "unlockedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "achievements_pkey" PRIMARY KEY ("index")
);

-- CreateTable
CREATE TABLE "progress_events" (
    "id" SERIAL NOT NULL,
    "kind" "progress_event_kind" NOT NULL,
    "payload" JSONB NOT NULL,
    "day" VARCHAR(10) NOT NULL,
    "seen" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "progress_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "progress_events_seen_idx" ON "progress_events"("seen");
