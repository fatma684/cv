import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { OpportunityType } from '@prisma/client';
import { ArrayMaxSize, IsArray, IsBoolean, IsDateString, IsEnum, IsOptional, IsString, IsUUID, Length, MaxLength, MinLength } from 'class-validator';

export class CreatePostingDto {
  @ApiProperty() @IsString() @MinLength(3) @MaxLength(160) title!: string;
  @ApiProperty({ enum: OpportunityType }) @IsEnum(OpportunityType) type!: OpportunityType;
  @ApiProperty({ example: 'TN' }) @IsString() @Length(2, 2) countryCode!: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(120) city?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() remote?: boolean;
  @ApiPropertyOptional({ type: [String] }) @IsOptional() @IsArray() @ArrayMaxSize(20) @IsString({ each: true }) @MaxLength(60, { each: true }) skills?: string[];
  @ApiProperty() @IsString() @MinLength(20) @MaxLength(8000) description!: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() deadline?: string;
}

export class InviteDto {
  @ApiProperty() @IsUUID() candidateId!: string;
}

export class AdvisingDto {
  @ApiProperty() @IsUUID() studentId!: string;
}
