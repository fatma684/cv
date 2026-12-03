import { Body, Controller, Get, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger';
import { IsString, MaxLength } from 'class-validator';
import { AuthenticatedUser, CurrentUser } from '../auth/decorators/auth.decorators';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AutomationKeyGuard } from '../jobs/automation-key.guard';
import { InboxService } from './inbox.service';

export class InboundEmailDto {
  @ApiProperty() @IsString() @MaxLength(320) to!: string;
  @ApiProperty() @IsString() @MaxLength(320) from!: string;
  @ApiProperty() @IsString() @MaxLength(500) subject!: string;
  @ApiProperty() @IsString() @MaxLength(50000) text!: string;
}

@ApiTags('Inbox')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('inbox')
export class InboxController {
  constructor(private readonly inbox: InboxService) {}

  @Get('address')
  @ApiOperation({ summary: 'Your personal address to forward recruiter emails to' })
  address(@CurrentUser() u: AuthenticatedUser) {
    return this.inbox.address(u.id);
  }

  @Get()
  list(@CurrentUser() u: AuthenticatedUser) {
    return this.inbox.list(u.id);
  }

  @Post(':id/apply')
  @ApiOperation({ summary: 'Apply what the email means to the linked application (status, proof, papers)' })
  act(@CurrentUser() u: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.inbox.act(u.id, id);
  }
}

@ApiTags('Automation (n8n)')
@ApiHeader({ name: 'x-automation-key', required: true })
@UseGuards(AutomationKeyGuard)
@Controller('automation')
export class InboxAutomationController {
  constructor(private readonly inbox: InboxService) {}

  @Post('inbound-email')
  @ApiOperation({ summary: 'A message from the inbound mailbox (W6)' })
  receive(@Body() dto: InboundEmailDto) {
    return this.inbox.receive(dto);
  }
}
