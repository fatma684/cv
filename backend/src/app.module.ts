import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AiModule } from './ai/ai.module';
import { ApplicationsModule } from './applications/applications.module';
import { AuthModule } from './auth/auth.module';
import { AutopilotModule } from './autopilot/autopilot.module';
import { AuditModule } from './common/audit/audit.service';
import { GrowthModule } from './growth/growth.module';
import { InboxModule } from './inbox/inbox.module';
import { OpsModule } from './ops/ops.module';
import { PartnersModule } from './partners/partners.module';
import { BillingModule } from './billing/billing.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { LoggerModule } from './common/logger/logger.module';
import { CoverLettersModule } from './cover-letters/cover-letters.module';
import { CvsModule } from './cvs/cvs.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { HealthModule } from './health/health.module';
import { JobsModule } from './jobs/jobs.module';
import { PrismaModule } from './prisma/prisma.module';
import { StorageModule } from './storage/storage.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../.env'],
    }),
    ThrottlerModule.forRoot([
      {
        ttl: 60000,
        limit: 120,
      },
    ]),
    LoggerModule,
    PrismaModule,
    StorageModule,
    AuthModule,
    BillingModule,
    UsersModule,
    DashboardModule,
    CvsModule,
    CoverLettersModule,
    ApplicationsModule,
    AiModule,
    JobsModule,
    AuditModule,
    AutopilotModule,
    InboxModule,
    GrowthModule,
    PartnersModule,
    OpsModule,
    HealthModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_FILTER,
      useClass: AllExceptionsFilter,
    },
  ],
})
export class AppModule {}
