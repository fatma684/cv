import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthenticatedUser, CurrentUser } from '../auth/decorators/auth.decorators';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AiService } from './ai.service';
import { ProposeAiActionDto } from './dto/ai.dto';

@ApiTags('AI Assistant')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Get('analyses')
  @ApiOperation({ summary: 'List AI proposals and analyses for current user' })
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.aiService.listAnalyses(user.id);
  }

  @Post('propose')
  @ApiOperation({
    summary:
      'Generate an AI proposal without mutating the document (requires user confirmation)',
  })
  propose(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ProposeAiActionDto,
  ) {
    return this.aiService.propose(user.id, dto);
  }

  @Post('analyses/:id/confirm')
  @ApiOperation({ summary: 'Confirm and definitively apply an AI proposal' })
  confirm(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.aiService.confirmAndApply(user.id, id);
  }

  @Post('analyses/:id/reject')
  @ApiOperation({ summary: 'Reject an AI proposal without modifying documents' })
  reject(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.aiService.rejectProposal(user.id, id);
  }
}
