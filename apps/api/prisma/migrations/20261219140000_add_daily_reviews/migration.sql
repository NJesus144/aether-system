-- CreateEnum
CREATE TYPE "review_action" AS ENUM ('keep', 'tomorrow', 'date', 'undated', 'cancel');

-- CreateTable
CREATE TABLE "daily_reviews" (
    "day" VARCHAR(10) NOT NULL,
    "rating" INTEGER,
    "wentWell" VARCHAR(2000) NOT NULL DEFAULT '',
    "hindered" VARCHAR(2000) NOT NULL DEFAULT '',
    "changeTomorrow" VARCHAR(2000) NOT NULL DEFAULT '',
    "closedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "daily_reviews_pkey" PRIMARY KEY ("day")
);

-- CreateTable
CREATE TABLE "review_items" (
    "id" SERIAL NOT NULL,
    "reviewDay" VARCHAR(10) NOT NULL,
    "questId" INTEGER NOT NULL,
    "action" "review_action" NOT NULL,
    "targetDay" VARCHAR(10),
    "reasonId" INTEGER,
    "note" VARCHAR(2000) NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "review_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "review_items_questId_idx" ON "review_items"("questId");

-- CreateIndex
CREATE INDEX "review_items_reasonId_idx" ON "review_items"("reasonId");

-- CreateIndex
CREATE UNIQUE INDEX "review_items_reviewDay_questId_key" ON "review_items"("reviewDay", "questId");

-- AddForeignKey
ALTER TABLE "review_items" ADD CONSTRAINT "review_items_reviewDay_fkey" FOREIGN KEY ("reviewDay") REFERENCES "daily_reviews"("day") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_items" ADD CONSTRAINT "review_items_questId_fkey" FOREIGN KEY ("questId") REFERENCES "quests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_items" ADD CONSTRAINT "review_items_reasonId_fkey" FOREIGN KEY ("reasonId") REFERENCES "impediment_reasons"("id") ON DELETE SET NULL ON UPDATE CASCADE;
