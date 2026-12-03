import { ApiPropertyOptional } from '@nestjs/swagger';
import { AutopilotMode } from '@prisma/client';
import { ArrayMaxSize, IsArray, IsBoolean, IsEnum, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class UpdateAutopilotDto {
  @ApiPropertyOptional() @IsOptional() @IsBoolean() active?: boolean;
  @ApiPropertyOptional({ enum: AutopilotMode }) @IsOptional() @IsEnum(AutopilotMode) mode?: AutopilotMode;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(40) @Max(100) minScore?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) @Max(20) maxPerDay?: number;
  @ApiPropertyOptional({ type: [String] }) @IsOptional() @IsArray() @ArrayMaxSize(50) @IsString({ each: true }) @MaxLength(120, { each: true }) neverCompanies?: string[];
}
