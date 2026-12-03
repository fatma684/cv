import {
  IsBoolean,
  IsIn,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CvContentData } from '../cv.types';

export class CreateCvDto {
  @ApiProperty({ example: 'Lebenslauf — Fachinformatiker Ausbildung' })
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  title!: string;

  @ApiPropertyOptional({ example: 'Fachinformatiker Anwendungsentwicklung' })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  targetRole?: string;

  @ApiPropertyOptional({ enum: ['fr', 'de', 'en', 'ar'], default: 'fr' })
  @IsOptional()
  @IsIn(['fr', 'de', 'en', 'ar'])
  languageCode?: string;

  @ApiPropertyOptional({ enum: ['modern', 'classic', 'europass'], default: 'modern' })
  @IsOptional()
  @IsIn(['modern', 'classic', 'europass'])
  templateStyle?: string;

  @ApiProperty()
  @IsObject()
  currentData!: CvContentData;
}

export class UpdateCvDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(150)
  targetRole?: string;

  @ApiPropertyOptional({ enum: ['fr', 'de', 'en', 'ar'] })
  @IsOptional()
  @IsIn(['fr', 'de', 'en', 'ar'])
  languageCode?: string;

  @ApiPropertyOptional({ enum: ['modern', 'classic', 'europass'] })
  @IsOptional()
  @IsIn(['modern', 'classic', 'europass'])
  templateStyle?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  currentData?: CvContentData;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  createVersion?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  summaryNote?: string;
}

export class AnalyzeCvDto {
  @ApiPropertyOptional({ description: 'Optional target job posting text for ATS keyword matching' })
  @IsOptional()
  @IsString()
  @MaxLength(8000)
  jobDescription?: string;
}

export class DuplicateCvDto {
  @ApiProperty({ enum: ['fr', 'de', 'en', 'ar'] })
  @IsIn(['fr', 'de', 'en', 'ar'])
  languageCode!: string;
}
