import { Module } from '@nestjs/common';
import { ApplicationsModule } from '../applications/applications.module';
import { AutomationKeyGuard } from './automation-key.guard';
import { CompanyBoardsService } from './company-boards.service';
import { AutomationController, JobsController } from './jobs.controller';
import { JobsService } from './jobs.service';

@Module({
  imports: [ApplicationsModule],
  controllers: [JobsController, AutomationController],
  providers: [JobsService, CompanyBoardsService, AutomationKeyGuard],
  exports: [JobsService],
})
export class JobsModule {}
