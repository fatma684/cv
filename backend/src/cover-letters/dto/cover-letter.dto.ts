import {
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateCoverLetterDto {
  @ApiProperty({ example: 'Motivationsschreiben — Pflegefachkraft Berlin' })
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  title!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  cvId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  applicationFolderId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  recipientCompany?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  recipientRole?: string;

  @ApiPropertyOptional({ enum: ['fr', 'de', 'en', 'ar'], default: 'fr' })
  @IsOptional()
  @IsIn(['fr', 'de', 'en', 'ar'])
  languageCode?: string;

  @ApiPropertyOptional({ enum: ['formal', 'professional', 'enthusiastic'], default: 'professional' })
  @IsOptional()
  @IsIn(['formal', 'professional', 'enthusiastic'])
  tone?: string;

  @ApiProperty()
  @IsString()
  @MinLength(10)
  @MaxLength(15000)
  content!: string;
}

export class UpdateCoverLetterDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  recipientCompany?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  recipientRole?: string;

  @ApiPropertyOptional({ enum: ['fr', 'de', 'en', 'ar'] })
  @IsOptional()
  @IsIn(['fr', 'de', 'en', 'ar'])
  languageCode?: string;

  @ApiPropertyOptional({ enum: ['formal', 'professional', 'enthusiastic'] })
  @IsOptional()
  @IsIn(['formal', 'professional', 'enthusiastic'])
  tone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(10)
  @MaxLength(15000)
  content?: string;
}

export class GenerateCoverLetterTemplateDto {
  @ApiProperty()
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  title!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  cvId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  recipientCompany?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  recipientRole?: string;

  @ApiPropertyOptional({ enum: ['fr', 'de', 'en', 'ar'], default: 'fr' })
  @IsOptional()
  @IsIn(['fr', 'de', 'en', 'ar'])
  languageCode?: string;

  @ApiPropertyOptional({ enum: ['formal', 'professional', 'enthusiastic'], default: 'professional' })
  @IsOptional()
  @IsIn(['formal', 'professional', 'enthusiastic'])
  tone?: string;
}
