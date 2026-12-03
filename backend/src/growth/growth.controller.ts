import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiProperty, ApiQuery, ApiTags } from '@nestjs/swagger';
import { IsBoolean, IsString, MaxLength } from 'class-validator';
import { AuthenticatedUser, CurrentUser } from '../auth/decorators/auth.decorators';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { GrowthService } from './growth.service';
import { InterviewType } from './interview-coach';

class TaskDoneDto { @ApiProperty() @IsBoolean() done!: boolean; }
class AnswerDto { @ApiProperty() @IsString() @MaxLength(5000) answer!: string; }
const TYPES = ['technical', 'behavioural', 'hr', 'language'];

@ApiTags('Skills & interview')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller()
export class GrowthController {
  constructor(private readonly growth: GrowthService) {}

  @Get('learning/gaps')
  gaps(@CurrentUser() u: AuthenticatedUser) {
    return this.growth.gaps(u.id);
  }

  @Get('learning/tasks')
  @ApiQuery({ name: 'skill' })
  tasks(@CurrentUser() u: AuthenticatedUser, @Query('skill') skill: string) {
    return this.growth.tasks(u.id, skill ?? '');
  }

  @Patch('learning/tasks/:id')
  done(@CurrentUser() u: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: TaskDoneDto) {
    return this.growth.setDone(u.id, id, dto.done);
  }

  @Get('interview/:matchId')
  @ApiQuery({ name: 'type', enum: TYPES })
  questions(@CurrentUser() u: AuthenticatedUser, @Param('matchId', ParseUUIDPipe) matchId: string, @Query('type') type: string) {
    return this.growth.interview(u.id, matchId, (TYPES.includes(type) ? type : 'technical') as InterviewType);
  }

  @Post('interview/feedback')
  feedback(@Body() dto: AnswerDto) {
    return this.growth.feedback(dto.answer);
  }
}
