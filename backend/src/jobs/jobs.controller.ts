import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AlertFrequency, JobMatchStatus, Role } from '@prisma/client';
import { AuthenticatedUser, CurrentUser, Roles } from '../auth/decorators/auth.decorators';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { AutomationKeyGuard } from './automation-key.guard';
import {
  AckDigestDto,
  CreateCompanyBoardDto,
  IngestOffersDto,
  LogAutomationRunDto,
  UpdateCompanyBoardDto,
  UpdateJobMatchStatusDto,
  UpsertJobPreferenceDto,
} from './dto/jobs.dto';
import { CompanyBoardsService } from './company-boards.service';
import { JobsService } from './jobs.service';

@ApiTags('Job matching')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('jobs')
export class JobsController {
  constructor(
    private readonly jobs: JobsService,
    private readonly boards: CompanyBoardsService,
  ) {}

  @Get('preferences')
  @ApiOperation({ summary: 'Get my job search preferences (null if onboarding not done)' })
  async getPreferences(@CurrentUser() user: AuthenticatedUser) {
    return { preferences: await this.jobs.getPreferences(user.id) };
  }

  @Put('preferences')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @ApiOperation({ summary: 'Save preferences and consent; runs matching immediately when consent is given' })
  savePreferences(@CurrentUser() user: AuthenticatedUser, @Body() dto: UpsertJobPreferenceDto) {
    return this.jobs.upsertPreferences(user.id, dto);
  }

  @Get('matches')
  @ApiQuery({ name: 'status', enum: JobMatchStatus, required: false })
  listMatches(
    @CurrentUser() user: AuthenticatedUser,
    @Query('status', new ParseEnumPipe(JobMatchStatus, { optional: true })) status?: JobMatchStatus,
  ) {
    return this.jobs.listMatches(user.id, status);
  }

  @Get('stats')
  stats(@CurrentUser() user: AuthenticatedUser) {
    return this.jobs.stats(user.id);
  }

  @Get('keywords')
  @ApiOperation({ summary: 'Skills employers ask for that my CV lacks' })
  keywords(@CurrentUser() user: AuthenticatedUser) {
    return this.jobs.keywords(user.id);
  }

  @Post('scan')
  @Throttle({ default: { limit: 3, ttl: 60000 } })
  @ApiOperation({ summary: 'Re-run matching for me against the latest offers' })
  scan(@CurrentUser() user: AuthenticatedUser) {
    return this.jobs.runMatching(user.id);
  }

  @Delete('matches')
  @ApiOperation({ summary: 'Delete all my matches (except applied ones)' })
  deleteAll(@CurrentUser() user: AuthenticatedUser) {
    return this.jobs.deleteAllMatches(user.id);
  }

  @Get('matches/:id')
  getMatch(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.jobs.getMatch(user.id, id);
  }

  @Patch('matches/:id')
  updateStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateJobMatchStatusDto,
  ) {
    return this.jobs.updateStatus(user.id, id, dto.status);
  }

  @Post('matches/:id/apply')
  @ApiOperation({ summary: 'Create an application folder (checklist + offer requirements) from a match' })
  apply(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.jobs.apply(user.id, id);
  }

  @Get('admin/overview')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Automation health for admins' })
  adminOverview() {
    return this.jobs.adminOverview();
  }

  @Post('admin/run-matching')
  @Roles(Role.ADMIN)
  @Throttle({ default: { limit: 2, ttl: 60000 } })
  @ApiOperation({ summary: 'Admin: re-score every consenting user now' })
  runMatching() {
    return this.jobs.runMatching();
  }

  @Get('admin/company-boards')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Company career pages watched through public ATS APIs' })
  listBoards() {
    return this.boards.list();
  }

  @Post('admin/company-boards')
  @Roles(Role.ADMIN)
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @ApiOperation({ summary: 'Watch a company board (verified by fetching it once)' })
  createBoard(@Body() dto: CreateCompanyBoardDto) {
    return this.boards.create(dto);
  }

  @Patch('admin/company-boards/:id')
  @Roles(Role.ADMIN)
  updateBoard(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateCompanyBoardDto) {
    return this.boards.setActive(id, dto.active);
  }

  @Delete('admin/company-boards/:id')
  @Roles(Role.ADMIN)
  @HttpCode(204)
  async deleteBoard(@Param('id', ParseUUIDPipe) id: string) {
    await this.boards.remove(id);
  }

  @Post('admin/company-boards/scan')
  @Roles(Role.ADMIN)
  @Throttle({ default: { limit: 2, ttl: 60000 } })
  @ApiOperation({ summary: 'Scan all active boards now and re-run matching' })
  scanBoards() {
    return this.boards.scanAll();
  }
}

@ApiTags('Automation (n8n)')
@ApiHeader({ name: 'x-automation-key', required: true })
@UseGuards(AutomationKeyGuard)
@Controller('automation')
export class AutomationController {
  constructor(
    private readonly jobs: JobsService,
    private readonly boards: CompanyBoardsService,
  ) {}

  @Get('search-profiles')
  @ApiOperation({ summary: 'Distinct searches to run on job boards (no personal data)' })
  searchProfiles() {
    return this.jobs.searchProfiles();
  }

  @Post('offers')
  @ApiOperation({ summary: 'Upsert offers fetched from a job board' })
  ingest(@Body() dto: IngestOffersDto) {
    return this.jobs.ingestOffers(dto);
  }

  @Post('match-run')
  @ApiOperation({ summary: 'Match every consenting user against recent offers' })
  matchRun() {
    return this.jobs.runMatching();
  }

  @Get('digests')
  @ApiQuery({ name: 'frequency', enum: AlertFrequency })
  digests(@Query('frequency', new ParseEnumPipe(AlertFrequency)) frequency: AlertFrequency) {
    return this.jobs.digests(frequency);
  }

  @Post('digests/ack')
  ack(@Body() dto: AckDigestDto) {
    return this.jobs.ackDigests(dto.matchIds);
  }

  @Get('reminders')
  reminders() {
    return this.jobs.reminders();
  }

  @Post('company-scan')
  @ApiOperation({ summary: 'Scan all watched company career pages, then re-match (W5)' })
  companyScan() {
    return this.boards.scanAll();
  }

  @Post('runs')
  logRun(@Body() dto: LogAutomationRunDto) {
    return this.jobs.logRun(dto);
  }
}
