-- AlterTable
ALTER TABLE "players" ADD COLUMN     "focusCycle" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "focusCycleDay" VARCHAR(10);

-- CreateTable
CREATE TABLE "focus_sessions" (
    "id" SERIAL NOT NULL,
    "questId" INTEGER,
    "day" VARCHAR(10) NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "endedAt" TIMESTAMP(3) NOT NULL,
    "plannedSec" INTEGER NOT NULL DEFAULT 0,
    "effectiveSec" INTEGER NOT NULL,
    "pausedSec" INTEGER NOT NULL DEFAULT 0,
    "pauses" INTEGER NOT NULL DEFAULT 0,
    "manual" BOOLEAN NOT NULL DEFAULT false,
    "interrupted" BOOLEAN NOT NULL DEFAULT false,
    "note" VARCHAR(2000) NOT NULL DEFAULT '',
    "categoryId" INTEGER,
    "typeId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "focus_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "active_runs" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "questId" INTEGER NOT NULL,
    "day" VARCHAR(10) NOT NULL,
    "mode" INTEGER NOT NULL,
    "isBreak" BOOLEAN NOT NULL DEFAULT false,
    "limitSec" INTEGER NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "resumedAt" TIMESTAMP(3),
    "spentMs" INTEGER NOT NULL DEFAULT 0,
    "pausedMs" INTEGER NOT NULL DEFAULT 0,
    "pauses" INTEGER NOT NULL DEFAULT 0,
    "pausedAt" TIMESTAMP(3),
    "offsetSec" INTEGER NOT NULL DEFAULT 0,
    "checkpointAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "active_runs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "focus_sessions_day_startedAt_idx" ON "focus_sessions"("day", "startedAt");

-- CreateIndex
CREATE INDEX "focus_sessions_questId_idx" ON "focus_sessions"("questId");

-- AddForeignKey
ALTER TABLE "focus_sessions" ADD CONSTRAINT "focus_sessions_questId_fkey" FOREIGN KEY ("questId") REFERENCES "quests"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "active_runs" ADD CONSTRAINT "active_runs_questId_fkey" FOREIGN KEY ("questId") REFERENCES "quests"("id") ON DELETE CASCADE ON UPDATE CASCADE;
