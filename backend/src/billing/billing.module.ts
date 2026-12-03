import { Global, Module } from '@nestjs/common';
import { BillingController } from './billing.controller';
import { BillingService } from './billing.service';
import { KonnectClient } from './konnect.client';

@Global()
@Module({
  controllers: [BillingController],
  providers: [BillingService, KonnectClient],
  exports: [BillingService],
})
export class BillingModule {}
