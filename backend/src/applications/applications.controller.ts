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
import { ApplicationsService } from './applications.service';
import {
  AddChecklistItemDto,
  CreateApplicationFolderDto,
  UpdateApplicationFolderDto,
  UpdateChecklistItemDto,
} from './dto/application.dto';

@ApiTags('Applications & Checklists')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('applications')
export class ApplicationsController {
  constructor(private readonly applicationsService: ApplicationsService) {}

  @Get('references')
  @ApiOperation({ summary: 'List supported countries, training types, and languages' })
  getReferences() {
    return this.applicationsService.getReferences();
  }

  @Get()
  @ApiOperation({ summary: 'List all application folders owned by current user' })
  findAll(@CurrentUser() user: AuthenticatedUser) {
    return this.applicationsService.findAll(user.id);
  }

  @Post()
  @ApiOperation({ summary: 'Create an application folder with dynamic checklist' })
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateApplicationFolderDto,
  ) {
    return this.applicationsService.create(user.id, dto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get application folder details and checklist' })
  findOne(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.applicationsService.findOne(user.id, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update application folder metadata or status' })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateApplicationFolderDto,
  ) {
    return this.applicationsService.update(user.id, id, dto);
  }

  @Post(':id/checklist/items')
  @ApiOperation({ summary: 'Add a custom item to folder checklist' })
  addChecklistItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AddChecklistItemDto,
  ) {
    return this.applicationsService.addChecklistItem(user.id, id, dto);
  }

  @Patch(':id/checklist/items/:itemId')
  @ApiOperation({ summary: 'Update checklist item status or comments' })
  updateChecklistItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('itemId', ParseUUIDPipe) itemId: string,
    @Body() dto: UpdateChecklistItemDto,
  ) {
    return this.applicationsService.updateChecklistItem(user.id, id, itemId, dto);
  }

  @Post(':id/checklist/items/:itemId/upload')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 15 * 1024 * 1024 },
    }),
  )
  @ApiOperation({ summary: 'Upload private attachment to checklist item' })
  uploadItemDocument(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('itemId', ParseUUIDPipe) itemId: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) {
      throw new BadRequestException('File is required');
    }
    return this.applicationsService.attachDocumentToItem(
      user.id,
      id,
      itemId,
      file,
    );
  }

  @Get('documents/:documentId/download')
  @ApiOperation({ summary: 'Securely download private document owned by user' })
  async downloadDocument(
    @CurrentUser() user: AuthenticatedUser,
    @Param('documentId', ParseUUIDPipe) documentId: string,
    @Res() res: Response,
  ) {
    const { doc, stream } = await this.applicationsService.downloadDocument(
      user.id,
      documentId,
    );
    res.setHeader('Content-Type', doc.mimeType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${doc.originalFilename}"`,
    );
    stream.pipe(res);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete application folder and associated private objects' })
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.applicationsService.remove(user.id, id);
  }
}
