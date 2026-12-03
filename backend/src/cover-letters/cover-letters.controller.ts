import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { AuthenticatedUser, CurrentUser } from '../auth/decorators/auth.decorators';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { sendDocument } from '../common/documents/download';
import { CoverLettersService } from './cover-letters.service';
import {
  CreateCoverLetterDto,
  GenerateCoverLetterTemplateDto,
  UpdateCoverLetterDto,
} from './dto/cover-letter.dto';

@ApiTags('Cover Letters')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('cover-letters')
export class CoverLettersController {
  constructor(private readonly coverLettersService: CoverLettersService) {}

  @Get()
  @ApiOperation({ summary: 'List all cover letters owned by current user' })
  findAll(@CurrentUser() user: AuthenticatedUser) {
    return this.coverLettersService.findAll(user.id);
  }

  @Post()
  @ApiOperation({ summary: 'Create a cover letter' })
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateCoverLetterDto,
  ) {
    return this.coverLettersService.create(user.id, dto);
  }

  @Post('generate')
  @ApiOperation({ summary: 'Generate a personalized cover letter draft' })
  generate(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: GenerateCoverLetterTemplateDto,
  ) {
    return this.coverLettersService.generatePersonalizedTemplate(user.id, dto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single cover letter' })
  findOne(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.coverLettersService.findOne(user.id, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a cover letter' })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCoverLetterDto,
  ) {
    return this.coverLettersService.update(user.id, id, dto);
  }

  @Get(':id/export-pdf')
  @ApiOperation({ summary: 'Export cover letter as PDF' })
  async exportPdf(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Res() res: Response,
  ) {
    const { buffer, title } = await this.coverLettersService.exportDocument(user.id, id, 'pdf');
    sendDocument(res, buffer, title, 'pdf');
  }

  @Get(':id/export-docx')
  @ApiOperation({ summary: 'Export cover letter as Word (.docx)' })
  async exportDocx(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Res() res: Response,
  ) {
    const { buffer, title } = await this.coverLettersService.exportDocument(user.id, id, 'docx');
    sendDocument(res, buffer, title, 'docx');
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a cover letter' })
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.coverLettersService.remove(user.id, id);
  }
}
