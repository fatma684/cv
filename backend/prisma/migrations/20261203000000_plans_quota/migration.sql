-- AlterEnum
ALTER TYPE "SubscriptionPlan" ADD VALUE 'STUDENT';
ALTER TYPE "SubscriptionPlan" ADD VALUE 'AUTOPILOT';

-- AlterTable
ALTER TABLE "Subscription" ADD COLUMN "quotaResetAt" TIMESTAMP(3);
