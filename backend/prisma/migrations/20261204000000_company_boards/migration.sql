-- CreateEnum
CREATE TYPE "AtsProvider" AS ENUM ('GREENHOUSE', 'LEVER', 'ASHBY');

-- AlterTable
ALTER TABLE "JobOffer" ADD COLUMN     "closedAt" TIMESTAMP(3),
ADD COLUMN     "remote" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "CompanyBoard" (
    "id" TEXT NOT NULL,
    "provider" "AtsProvider" NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "lastScanAt" TIMESTAMP(3),
    "lastStatus" TEXT,
    "lastCount" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CompanyBoard_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CompanyBoard_provider_slug_key" ON "CompanyBoard"("provider", "slug");

-- CreateIndex
CREATE INDEX "JobOffer_remote_idx" ON "JobOffer"("remote");

