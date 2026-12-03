import { Module } from '@nestjs/common';
import { ApplicationsModule } from '../applications/applications.module';
import { AutomationKeyGuard } from '../jobs/automation-key.guard';
import { InboxAutomationController, InboxController } from './inbox.controller';
import { InboxService } from './inbox.service';

@Module({
  imports: [ApplicationsModule],
  controllers: [InboxController, InboxAutomationController],
  providers: [InboxService, AutomationKeyGuard],
})
export class InboxModule {}
