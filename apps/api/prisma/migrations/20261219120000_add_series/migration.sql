-- CreateTable
CREATE TABLE "series" (
    "id" SERIAL NOT NULL,
    "frequency" VARCHAR(8) NOT NULL,
    "weekdays" INTEGER[],
    "first" VARCHAR(10) NOT NULL,
    "until" VARCHAR(10),
    "skip" TEXT[],
    "title" VARCHAR(200) NOT NULL,
    "description" VARCHAR(2000) NOT NULL DEFAULT '',
    "reference" VARCHAR(500) NOT NULL DEFAULT '',
    "estimateMin" INTEGER,
    "categoryId" INTEGER,
    "typeId" INTEGER,
    "priority" BOOLEAN NOT NULL DEFAULT false,
    "delivery" BOOLEAN NOT NULL DEFAULT false,
    "attribute" VARCHAR(4) NOT NULL DEFAULT 'auto',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "series_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "series_first_until_idx" ON "series"("first", "until");

-- CreateIndex
CREATE UNIQUE INDEX "quests_seriesId_occasion_key" ON "quests"("seriesId", "occasion");

-- AddForeignKey
ALTER TABLE "quests" ADD CONSTRAINT "quests_seriesId_fkey" FOREIGN KEY ("seriesId") REFERENCES "series"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "series" ADD CONSTRAINT "series_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "series" ADD CONSTRAINT "series_typeId_fkey" FOREIGN KEY ("typeId") REFERENCES "activity_types"("id") ON DELETE SET NULL ON UPDATE CASCADE;

