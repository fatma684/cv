import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthenticatedUser, CurrentUser } from '../auth/decorators/auth.decorators';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { UpdateAutopilotDto } from './autopilot.dto';
import { AutopilotService } from './autopilot.service';

@ApiTags('Autopilot')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('autopilot')
export class AutopilotController {
  constructor(private readonly autopilot: AutopilotService) {}

  @Get('settings')
  settings(@CurrentUser() u: AuthenticatedUser) {
    return this.autopilot.getSettings(u.id);
  }

  @Put('settings')
  update(@CurrentUser() u: AuthenticatedUser, @Body() dto: UpdateAutopilotDto) {
    return this.autopilot.updateSettings(u.id, dto);
  }

  @Get('queue')
  @ApiOperation({ summary: 'Prepares today’s applications within your rules, then lists the queue' })
  queue(@CurrentUser() u: AuthenticatedUser) {
    return this.autopilot.queue(u.id);
  }

  @Post('items/:id/approve')
  @ApiOperation({ summary: 'Create the application folder for this match (you send it yourself)' })
  approve(@CurrentUser() u: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.autopilot.approve(u.id, id);
  }

  @Post('items/:id/skip')
  skip(@CurrentUser() u: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.autopilot.skip(u.id, id);
  }
}
