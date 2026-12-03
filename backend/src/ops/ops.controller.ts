import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { AuthenticatedUser, CurrentUser, Roles } from '../auth/decorators/auth.decorators';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { AuditService } from '../common/audit/audit.service';
import { OpsService } from './ops.service';

@ApiTags('Notifications & audit')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller()
export class OpsController {
  constructor(
    private readonly ops: OpsService,
    private readonly audit: AuditService,
  ) {}

  @Get('notifications')
  @ApiOperation({ summary: 'What is waiting for you (counts by kind)' })
  notifications(@CurrentUser() u: AuthenticatedUser) {
    return this.ops.notifications(u.id, u.role);
  }

  @Get('admin/audit')
  @Roles(Role.ADMIN)
  auditLog() {
    return this.audit.list(60);
  }
}
