import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { AuthenticatedUser, CurrentUser } from '../auth/decorators/auth.decorators';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { sendDocument } from '../common/documents/download';
import { CvsService } from './cvs.service';
import { AnalyzeCvDto, CreateCvDto, DuplicateCvDto, UpdateCvDto } from './dto/cv.dto';

@ApiTags('CVs')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('cvs')
export class CvsController {
  constructor(private readonly cvsService: CvsService) {}

  @Get()
  @ApiOperation({ summary: 'List all CVs owned by current user' })
  findAll(@CurrentUser() user: AuthenticatedUser) {
    return this.cvsService.findAll(user.id);
  }

  @Post()
  @ApiOperation({ summary: 'Create a structured CV' })
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateCvDto) {
    return this.cvsService.create(user.id, dto);
  }

  @Post('import')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 15 * 1024 * 1024 },
    }),
  )
  @ApiOperation({ summary: 'Import a CV from PDF or DOCX' })
  importCv(
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile() file: Express.Multer.File,
    @Body('title') title?: string,
    @Body('languageCode') languageCode?: string,
  ) {
    if (!file) {
      throw new BadRequestException('File is required');
    }
    return this.cvsService.importFile(user.id, file, title, languageCode);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get CV with version history' })
  findOne(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.cvsService.findOne(user.id, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update CV and optionally create a new version snapshot' })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCvDto,
  ) {
    return this.cvsService.update(user.id, id, dto);
  }

  @Post(':id/restore/:versionId')
  @ApiOperation({ summary: 'Restore a previous CV version' })
  restoreVersion(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('versionId', ParseUUIDPipe) versionId: string,
  ) {
    return this.cvsService.restoreVersion(user.id, id, versionId);
  }

  @Post(':id/duplicate')
  @ApiOperation({ summary: 'Create another language version of this CV' })
  duplicate(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DuplicateCvDto,
  ) {
    return this.cvsService.duplicate(user.id, id, dto.languageCode);
  }

  @Get(':id/corrections')
  @ApiOperation({ summary: 'CV score and the concrete mistakes to fix' })
  corrections(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.cvsService.corrections(user.id, id);
  }

  @Post(':id/analyze')
  @ApiOperation({ summary: 'Run structure quality and ATS scoring analysis' })
  analyze(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AnalyzeCvDto,
  ) {
    return this.cvsService.analyzeCv(user.id, id, dto.jobDescription);
  }

  @Get(':id/export-pdf')
  @ApiOperation({ summary: 'Export CV as A4 PDF' })
  async exportPdf(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Res() res: Response,
  ) {
    const { buffer, title } = await this.cvsService.exportDocument(user.id, id, 'pdf');
    sendDocument(res, buffer, title, 'pdf');
  }

  @Get(':id/export-docx')
  @ApiOperation({ summary: 'Export CV as Word (.docx)' })
  async exportDocx(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Res() res: Response,
  ) {
    const { buffer, title } = await this.cvsService.exportDocument(user.id, id, 'docx');
    sendDocument(res, buffer, title, 'docx');
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a CV' })
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.cvsService.remove(user.id, id);
  }
}
