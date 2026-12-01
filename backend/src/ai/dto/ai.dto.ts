import {
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AIActionType, AITargetType } from '@prisma/client';

export class ProposeAiActionDto {
  @ApiProperty({ enum: AITargetType })
  @IsEnum(AITargetType)
  targetType!: AITargetType;

  @ApiProperty()
  @IsUUID()
  targetId!: string;

  @ApiProperty({ enum: AIActionType })
  @IsEnum(AIActionType)
  actionType!: AIActionType;

  @ApiPropertyOptional({ enum: ['fr', 'de', 'en', 'ar'] })
  @IsOptional()
  @IsIn(['fr', 'de', 'en', 'ar'])
  targetLanguage?: string;

  @ApiPropertyOptional({ description: 'Optional instructions or target job description' })
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  instructions?: string;
}
