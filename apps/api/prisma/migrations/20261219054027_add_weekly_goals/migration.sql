-- CreateTable
CREATE TABLE "weekly_goals" (
    "id" SERIAL NOT NULL,
    "categoryId" INTEGER NOT NULL,
    "minutes" INTEGER NOT NULL,
    "startWeek" VARCHAR(10) NOT NULL,
    "repeat" BOOLEAN NOT NULL DEFAULT true,
    "endWeek" VARCHAR(10),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "weekly_goals_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "weekly_goals_categoryId_idx" ON "weekly_goals"("categoryId");

-- AddForeignKey
ALTER TABLE "weekly_goals" ADD CONSTRAINT "weekly_goals_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
