-- CreateEnum
CREATE TYPE "quest_move_kind" AS ENUM ('reschedule', 'completion');

-- CreateTable
CREATE TABLE "categories" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(40) NOT NULL,
    "color" VARCHAR(7) NOT NULL,
    "icon" VARCHAR(20) NOT NULL,
    "archived" BOOLEAN NOT NULL DEFAULT false,
    "position" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "activity_types" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(40) NOT NULL,
    "archived" BOOLEAN NOT NULL DEFAULT false,
    "position" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "activity_types_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "impediment_reasons" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(40) NOT NULL,
    "archived" BOOLEAN NOT NULL DEFAULT false,
    "position" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "impediment_reasons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "players" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "name" VARCHAR(38) NOT NULL DEFAULT 'Jogador',
    "onboarded" BOOLEAN NOT NULL DEFAULT false,
    "since" VARCHAR(10) NOT NULL,
    "lastDay" VARCHAR(10),
    "highestLevel" INTEGER NOT NULL DEFAULT 1,
    "highestRank" INTEGER NOT NULL DEFAULT 0,
    "equippedTitle" INTEGER,
    "frame" INTEGER NOT NULL DEFAULT 0,
    "nameEffect" BOOLEAN NOT NULL DEFAULT false,
    "focusMode" INTEGER NOT NULL DEFAULT 0,
    "focusMin" INTEGER NOT NULL DEFAULT 25,
    "shortBreakMin" INTEGER NOT NULL DEFAULT 5,
    "longBreakMin" INTEGER NOT NULL DEFAULT 20,
    "longBreakEvery" INTEGER NOT NULL DEFAULT 4,
    "availableMin" INTEGER NOT NULL DEFAULT 0,
    "dailyGoalMin" INTEGER NOT NULL DEFAULT 0,
    "restDays" INTEGER[] DEFAULT ARRAY[0]::INTEGER[],
    "weekStart" INTEGER NOT NULL DEFAULT 1,
    "soundOn" BOOLEAN NOT NULL DEFAULT false,
    "volume" INTEGER NOT NULL DEFAULT 65,
    "soundPrefs" JSONB NOT NULL DEFAULT '{}',
    "reducedMotion" BOOLEAN NOT NULL DEFAULT false,
    "background" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "players_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quests" (
    "id" SERIAL NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description" VARCHAR(2000) NOT NULL DEFAULT '',
    "reference" VARCHAR(500) NOT NULL DEFAULT '',
    "date" VARCHAR(10),
    "estimateMin" INTEGER,
    "categoryId" INTEGER,
    "typeId" INTEGER,
    "priority" BOOLEAN NOT NULL DEFAULT false,
    "delivery" BOOLEAN NOT NULL DEFAULT false,
    "attribute" VARCHAR(4) NOT NULL DEFAULT 'auto',
    "earnedAttribute" VARCHAR(4),
    "doneOn" VARCHAR(10),
    "doneAt" TIMESTAMP(3),
    "cancelled" BOOLEAN NOT NULL DEFAULT false,
    "removedAt" TIMESTAMP(3),
    "xpBase" INTEGER,
    "position" INTEGER NOT NULL,
    "createdOn" VARCHAR(10) NOT NULL,
    "seriesId" INTEGER,
    "occasion" VARCHAR(10),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "quests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quest_moves" (
    "id" SERIAL NOT NULL,
    "questId" INTEGER NOT NULL,
    "from" VARCHAR(10),
    "to" VARCHAR(10),
    "on" VARCHAR(10) NOT NULL,
    "estimateMin" INTEGER,
    "priority" BOOLEAN NOT NULL DEFAULT false,
    "reasonId" INTEGER,
    "note" VARCHAR(2000) NOT NULL DEFAULT '',
    "kind" "quest_move_kind" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "quest_moves_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "day_plans" (
    "day" VARCHAR(10) NOT NULL,
    "priorityIds" INTEGER[],
    "rest" BOOLEAN NOT NULL DEFAULT false,
    "dailyGoalMin" INTEGER NOT NULL DEFAULT 0,
    "availableMin" INTEGER NOT NULL DEFAULT 0,
    "lockedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "day_plans_pkey" PRIMARY KEY ("day")
);

-- CreateIndex
CREATE INDEX "categories_position_idx" ON "categories"("position");

-- CreateIndex
CREATE INDEX "activity_types_position_idx" ON "activity_types"("position");

-- CreateIndex
CREATE INDEX "impediment_reasons_position_idx" ON "impediment_reasons"("position");

-- CreateIndex
CREATE INDEX "quests_date_removedAt_idx" ON "quests"("date", "removedAt");

-- CreateIndex
CREATE INDEX "quests_categoryId_idx" ON "quests"("categoryId");

-- CreateIndex
CREATE INDEX "quests_typeId_idx" ON "quests"("typeId");

-- CreateIndex
CREATE INDEX "quest_moves_questId_createdAt_idx" ON "quest_moves"("questId", "createdAt");

-- AddForeignKey
ALTER TABLE "quests" ADD CONSTRAINT "quests_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quests" ADD CONSTRAINT "quests_typeId_fkey" FOREIGN KEY ("typeId") REFERENCES "activity_types"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quest_moves" ADD CONSTRAINT "quest_moves_questId_fkey" FOREIGN KEY ("questId") REFERENCES "quests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quest_moves" ADD CONSTRAINT "quest_moves_reasonId_fkey" FOREIGN KEY ("reasonId") REFERENCES "impediment_reasons"("id") ON DELETE SET NULL ON UPDATE CASCADE;
