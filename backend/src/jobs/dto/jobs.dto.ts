import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AlertChannel, AlertFrequency, AtsProvider, JobMatchStatus, OpportunityType } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class UpsertJobPreferenceDto {
  @ApiProperty({ enum: OpportunityType, isArray: true })
  @IsArray()
  @ArrayMinSize(1)
  @IsEnum(OpportunityType, { each: true })
  opportunityTypes!: OpportunityType[];

  @ApiProperty({ example: 'DE' })
  @IsString()
  @Length(2, 2)
  countryCode!: string;

  @ApiProperty({ example: ['Stuttgart'] })
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @MaxLength(80, { each: true })
  cities!: string[];

  @ApiProperty({ example: 'Mechatronics' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  professionalField!: string;

  @ApiProperty({ example: ['Mechatroniker', 'Elektroniker'] })
  @IsArray()
  @ArrayMaxSize(15)
  @IsString({ each: true })
  @MaxLength(60, { each: true })
  keywords!: string[];

  @ApiProperty()
  @IsBoolean()
  remoteOk!: boolean;

  @ApiPropertyOptional({ default: 60 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  minScore?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  cvId?: string;

  @ApiProperty({ enum: AlertChannel })
  @IsEnum(AlertChannel)
  alertChannel!: AlertChannel;

  @ApiProperty({ enum: AlertFrequency })
  @IsEnum(AlertFrequency)
  alertFrequency!: AlertFrequency;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(40)
  telegramChatId?: string;

  @ApiProperty({ description: 'User consent to analyse the CV and match it with offers' })
  @IsBoolean()
  aiConsent!: boolean;

  @ApiPropertyOptional({ description: 'Anonymised profile visible to employers (name hidden until you accept an invitation)' })
  @IsOptional()
  @IsBoolean()
  visibleToEmployers?: boolean;
}

export class UpdateJobMatchStatusDto {
  @ApiProperty({ enum: JobMatchStatus })
  @IsEnum(JobMatchStatus)
  status!: JobMatchStatus;
}

export class JobOfferInputDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  externalId!: string;

  @ApiProperty()
  @IsString()
  @MinLength(2)
  @MaxLength(300)
  title!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  company?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  city?: string;

  @ApiProperty({ example: 'DE' })
  @IsString()
  @Length(2, 2)
  countryCode!: string;

  @ApiProperty({ enum: OpportunityType })
  @IsEnum(OpportunityType)
  type!: OpportunityType;

  @ApiProperty()
  @IsUrl({ protocols: ['https', 'http'], require_protocol: true })
  @MaxLength(1000)
  url!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(20000)
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  deadline?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  postedAt?: string;
}

export class IngestOffersDto {
  @ApiProperty({ example: 'bundesagentur' })
  @IsString()
  @MinLength(2)
  @MaxLength(40)
  source!: string;

  @ApiProperty({ type: [JobOfferInputDto] })
  @IsArray()
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => JobOfferInputDto)
  offers!: JobOfferInputDto[];
}

export class AckDigestDto {
  @ApiProperty()
  @IsArray()
  @ArrayMaxSize(1000)
  @IsUUID('all', { each: true })
  matchIds!: string[];
}

export class LogAutomationRunDto {
  @ApiProperty({ example: 'W1-fetch-jobs' })
  @IsString()
  @MaxLength(60)
  workflow!: string;

  @ApiProperty({ example: 'OK' })
  @IsString()
  @MaxLength(20)
  status!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  message?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  stats?: Record<string, unknown>;
}

export class CreateCompanyBoardDto {
  @ApiProperty({ enum: AtsProvider })
  @IsEnum(AtsProvider)
  provider!: AtsProvider;

  @ApiProperty({ example: 'gitlab', description: 'Board token / company slug in the ATS URL' })
  @Matches(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}$/)
  slug!: string;

  @ApiProperty({ example: 'GitLab' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;
}

export class UpdateCompanyBoardDto {
  @ApiProperty()
  @IsBoolean()
  active!: boolean;
}
