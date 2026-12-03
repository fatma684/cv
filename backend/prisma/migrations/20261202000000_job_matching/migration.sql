-- CreateEnum
CREATE TYPE "OpportunityType" AS ENUM ('JOB', 'AUSBILDUNG', 'INTERNSHIP');

-- CreateEnum
CREATE TYPE "JobMatchStatus" AS ENUM ('NEW', 'SAVED', 'APPLIED', 'DISMISSED');

-- CreateEnum
CREATE TYPE "AlertChannel" AS ENUM ('EMAIL', 'TELEGRAM', 'NONE');

-- CreateEnum
CREATE TYPE "AlertFrequency" AS ENUM ('DAILY', 'WEEKLY');

-- CreateTable
CREATE TABLE "JobPreference" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "opportunityTypes" "OpportunityType"[],
    "countryCode" TEXT NOT NULL DEFAULT 'DE',
    "cities" TEXT[],
    "professionalField" TEXT NOT NULL,
    "keywords" TEXT[],
    "remoteOk" BOOLEAN NOT NULL DEFAULT false,
    "minScore" INTEGER NOT NULL DEFAULT 60,
    "cvId" TEXT,
    "alertChannel" "AlertChannel" NOT NULL DEFAULT 'EMAIL',
    "alertFrequency" "AlertFrequency" NOT NULL DEFAULT 'DAILY',
    "telegramChatId" TEXT,
    "aiConsent" BOOLEAN NOT NULL DEFAULT false,
    "consentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "JobPreference_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JobOffer" (
    "id" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "company" TEXT,
    "city" TEXT,
    "countryCode" TEXT NOT NULL,
    "type" "OpportunityType" NOT NULL,
    "url" TEXT NOT NULL,
    "description" TEXT,
    "startDate" TIMESTAMP(3),
    "deadline" TIMESTAMP(3),
    "postedAt" TIMESTAMP(3),
    "fetchedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "JobOffer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JobMatch" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "jobOfferId" TEXT NOT NULL,
    "cvId" TEXT,
    "score" INTEGER NOT NULL,
    "reasons" JSONB NOT NULL,
    "missingSkills" JSONB NOT NULL,
    "missingDocuments" JSONB NOT NULL,
    "tips" JSONB NOT NULL,
    "status" "JobMatchStatus" NOT NULL DEFAULT 'NEW',
    "applicationFolderId" TEXT,
    "notifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "JobMatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AutomationRun" (
    "id" TEXT NOT NULL,
    "workflow" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "message" TEXT,
    "stats" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AutomationRun_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "JobPreference_userId_key" ON "JobPreference"("userId");

-- CreateIndex
CREATE INDEX "JobPreference_countryCode_idx" ON "JobPreference"("countryCode");

-- CreateIndex
CREATE INDEX "JobOffer_countryCode_type_idx" ON "JobOffer"("countryCode", "type");

-- CreateIndex
CREATE INDEX "JobOffer_fetchedAt_idx" ON "JobOffer"("fetchedAt");

-- CreateIndex
CREATE UNIQUE INDEX "JobOffer_source_externalId_key" ON "JobOffer"("source", "externalId");

-- CreateIndex
CREATE INDEX "JobMatch_userId_status_idx" ON "JobMatch"("userId", "status");

-- CreateIndex
CREATE INDEX "JobMatch_score_idx" ON "JobMatch"("score");

-- CreateIndex
CREATE UNIQUE INDEX "JobMatch_userId_jobOfferId_key" ON "JobMatch"("userId", "jobOfferId");

-- CreateIndex
CREATE INDEX "AutomationRun_workflow_createdAt_idx" ON "AutomationRun"("workflow", "createdAt");

-- AddForeignKey
ALTER TABLE "JobPreference" ADD CONSTRAINT "JobPreference_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobMatch" ADD CONSTRAINT "JobMatch_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobMatch" ADD CONSTRAINT "JobMatch_jobOfferId_fkey" FOREIGN KEY ("jobOfferId") REFERENCES "JobOffer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

