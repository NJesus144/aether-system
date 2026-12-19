-- AlterTable
ALTER TABLE "players" ADD COLUMN     "lastBackupAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "backup_snapshots" (
    "id" SERIAL NOT NULL,
    "data" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "backup_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "backup_snapshots_createdAt_idx" ON "backup_snapshots"("createdAt");
