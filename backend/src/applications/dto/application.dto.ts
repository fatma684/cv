import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ChecklistItemStatus, FolderStatus } from '@prisma/client';

export class CreateApplicationFolderDto {
  @ApiProperty({ example: 'Ausbildung Pflege — Berlin 2027' })
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  title!: string;

  @ApiProperty()
  @IsUUID()
  countryId!: string;

  @ApiProperty()
  @IsUUID()
  trainingTypeId!: string;

  @ApiProperty()
  @IsUUID()
  languageId!: string;

  @ApiProperty({ example: 'Informatique / Soins infirmiers' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  professionalField!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(160)
  institution?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(160)
  company?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  deadline?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

export class UpdateApplicationFolderDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(160)
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  professionalField?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(160)
  institution?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(160)
  company?: string;

  @ApiPropertyOptional({ enum: FolderStatus })
  @IsOptional()
  @IsEnum(FolderStatus)
  status?: FolderStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  deadline?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;

  @ApiPropertyOptional({ description: 'Required to mark as submitted: receipt number, confirmation email, sent-mail reference' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  proof?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  interviewAt?: string;
}

export class UpdateChecklistItemDto {
  @ApiPropertyOptional({ enum: ChecklistItemStatus })
  @IsOptional()
  @IsEnum(ChecklistItemStatus)
  status?: ChecklistItemStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  comments?: string;
}

export class AddChecklistItemDto {
  @ApiProperty()
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  title!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isRequired?: boolean;
}
