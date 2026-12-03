import { Equals, IsBoolean, IsEnum, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Role } from '@prisma/client';

export class UpdateProfileDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(80)
  firstName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(80)
  lastName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(80)
  nationality?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(80)
  currentCountry?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(80)
  targetCountry?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  targetField?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1500)
  bio?: string;

  @ApiPropertyOptional({ enum: ['fr', 'de', 'en', 'ar'] })
  @IsOptional()
  @IsIn(['fr', 'de', 'en', 'ar'])
  preferredLocale?: string;

  @ApiPropertyOptional({ description: 'Code given by your university career office' })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  universityCode?: string;

  @ApiPropertyOptional({ description: 'Share your placement progress with your university' })
  @IsOptional()
  @IsBoolean()
  shareWithSchool?: boolean;
}

export class AdminUpdateRoleDto {
  @IsEnum(Role)
  role!: Role;
}

export class AdminUpdateStatusDto {
  @IsBoolean()
  isActive!: boolean;
}

export class DeleteAccountDto {
  @ApiProperty({ description: 'Current password, re-entered to confirm' })
  @IsString()
  @MaxLength(128)
  password!: string;

  @ApiProperty({ example: 'DELETE' })
  @Equals('DELETE')
  confirm!: string;
}
