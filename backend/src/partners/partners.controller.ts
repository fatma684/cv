import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Role } from '@prisma/client';
import { AuthenticatedUser, CurrentUser, Roles } from '../auth/decorators/auth.decorators';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { AdvisingDto, CreatePostingDto, InviteDto } from './partners.dto';
import { PartnersService } from './partners.service';

@ApiTags('Employers')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.EMPLOYER)
@Controller('employer')
export class EmployerController {
  constructor(private readonly partners: PartnersService) {}

  @Get('postings')
  postings(@CurrentUser() u: AuthenticatedUser) {
    return this.partners.postings(u.id);
  }

  @Post('postings')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @ApiOperation({ summary: 'Publish a posting (free); consenting candidates are scored against it' })
  create(@CurrentUser() u: AuthenticatedUser, @Body() dto: CreatePostingDto) {
    return this.partners.createPosting(u.id, dto);
  }

  @Delete('postings/:id')
  close(@CurrentUser() u: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.partners.closePosting(u.id, id);
  }

  @Get('postings/:id/candidates')
  candidates(@CurrentUser() u: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.partners.candidates(u.id, id);
  }

  @Post('postings/:id/invite')
  invite(@CurrentUser() u: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: InviteDto) {
    return this.partners.invite(u.id, id, dto.candidateId);
  }
}

@ApiTags('Employers')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('invitations')
export class InvitationsController {
  constructor(private readonly partners: PartnersService) {}

  @Get()
  mine(@CurrentUser() u: AuthenticatedUser) {
    return this.partners.myInvitations(u.id);
  }

  @Post(':id/accept')
  accept(@CurrentUser() u: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.partners.answer(u.id, id, true);
  }

  @Post(':id/decline')
  decline(@CurrentUser() u: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.partners.answer(u.id, id, false);
  }
}

@ApiTags('Universities')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.UNIVERSITY)
@Controller('university')
export class UniversityController {
  constructor(private readonly partners: PartnersService) {}

  @Get('cohort')
  cohort(@CurrentUser() u: AuthenticatedUser, @Query('program') program?: string) {
    return this.partners.cohort(u.id, program || undefined);
  }

  @Post('advising')
  advising(@CurrentUser() u: AuthenticatedUser, @Body() dto: AdvisingDto) {
    return this.partners.offerAdvising(u.id, dto.studentId);
  }
}
