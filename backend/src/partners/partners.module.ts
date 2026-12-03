import { Module } from '@nestjs/common';
import { JobsModule } from '../jobs/jobs.module';
import { EmployerController, InvitationsController, UniversityController } from './partners.controller';
import { PartnersService } from './partners.service';

@Module({
  imports: [JobsModule],
  controllers: [EmployerController, InvitationsController, UniversityController],
  providers: [PartnersService],
})
export class PartnersModule {}
