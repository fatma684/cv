-- CreateEnum
CREATE TYPE "AutopilotMode" AS ENUM ('SUGGEST', 'PREPARE', 'AUTO_PREPARE');

-- CreateEnum
CREATE TYPE "AutopilotItemStatus" AS ENUM ('WAITING', 'STOPPED', 'APPROVED', 'SKIPPED');

-- CreateEnum
CREATE TYPE "EmailKind" AS ENUM ('INTERVIEW', 'DOCUMENTS', 'RECEIVED', 'REJECTION', 'OTHER');

-- CreateEnum
CREATE TYPE "InvitationStatus" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "FolderStatus" ADD VALUE 'INTERVIEW';
ALTER TYPE "FolderStatus" ADD VALUE 'OFFER';
ALTER TYPE "FolderStatus" ADD VALUE 'REJECTED';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "Role" ADD VALUE 'EMPLOYER';
ALTER TYPE "Role" ADD VALUE 'UNIVERSITY';

-- AlterTable
ALTER TABLE "ApplicationFolder" ADD COLUMN     "interviewAt" TIMESTAMP(3),
ADD COLUMN     "proof" TEXT,
ADD COLUMN     "submittedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "JobMatch" ADD COLUMN     "breakdown" JSONB;

-- AlterTable
ALTER TABLE "JobPreference" ADD COLUMN     "visibleToEmployers" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Profile" ADD COLUMN     "inboxAlias" TEXT,
ADD COLUMN     "organization" TEXT,
ADD COLUMN     "shareWithSchool" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "universityCode" TEXT;

-- CreateTable
CREATE TABLE "AutopilotSettings" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT false,
    "mode" "AutopilotMode" NOT NULL DEFAULT 'PREPARE',
    "minScore" INTEGER NOT NULL DEFAULT 80,
    "maxPerDay" INTEGER NOT NULL DEFAULT 5,
    "neverCompanies" TEXT[],
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AutopilotSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AutopilotItem" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "matchId" TEXT NOT NULL,
    "status" "AutopilotItemStatus" NOT NULL DEFAULT 'WAITING',
    "reason" TEXT,
    "folderId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decidedAt" TIMESTAMP(3),

    CONSTRAINT "AutopilotItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InboundEmail" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "fromAddr" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "kind" "EmailKind" NOT NULL,
    "folderId" TEXT,
    "handled" BOOLEAN NOT NULL DEFAULT false,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InboundEmail_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LearningTask" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "skill" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "detail" TEXT NOT NULL,
    "done" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LearningTask_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmployerPosting" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "jobOfferId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmployerPosting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Invitation" (
    "id" TEXT NOT NULL,
    "employerId" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "jobOfferId" TEXT NOT NULL,
    "status" "InvitationStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "answeredAt" TIMESTAMP(3),

    CONSTRAINT "Invitation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "actorId" TEXT,
    "action" TEXT NOT NULL,
    "target" TEXT,
    "meta" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AutopilotSettings_userId_key" ON "AutopilotSettings"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "AutopilotItem_matchId_key" ON "AutopilotItem"("matchId");

-- CreateIndex
CREATE INDEX "AutopilotItem_userId_status_idx" ON "AutopilotItem"("userId", "status");

-- CreateIndex
CREATE INDEX "InboundEmail_userId_receivedAt_idx" ON "InboundEmail"("userId", "receivedAt");

-- CreateIndex
CREATE UNIQUE INDEX "LearningTask_userId_skill_title_key" ON "LearningTask"("userId", "skill", "title");

-- CreateIndex
CREATE UNIQUE INDEX "EmployerPosting_jobOfferId_key" ON "EmployerPosting"("jobOfferId");

-- CreateIndex
CREATE INDEX "Invitation_candidateId_status_idx" ON "Invitation"("candidateId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Invitation_employerId_candidateId_jobOfferId_key" ON "Invitation"("employerId", "candidateId", "jobOfferId");

-- CreateIndex
CREATE INDEX "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Profile_inboxAlias_key" ON "Profile"("inboxAlias");

-- AddForeignKey
ALTER TABLE "AutopilotSettings" ADD CONSTRAINT "AutopilotSettings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AutopilotItem" ADD CONSTRAINT "AutopilotItem_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InboundEmail" ADD CONSTRAINT "InboundEmail_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LearningTask" ADD CONSTRAINT "LearningTask_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployerPosting" ADD CONSTRAINT "EmployerPosting_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployerPosting" ADD CONSTRAINT "EmployerPosting_jobOfferId_fkey" FOREIGN KEY ("jobOfferId") REFERENCES "JobOffer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invitation" ADD CONSTRAINT "Invitation_employerId_fkey" FOREIGN KEY ("employerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invitation" ADD CONSTRAINT "Invitation_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

