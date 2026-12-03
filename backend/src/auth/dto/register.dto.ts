import {
  IsIn, IsEmail, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class RegisterDto {
  @ApiProperty({ example: 'amina@example.com' })
  @IsEmail()
  email!: string;

  @ApiProperty({ minLength: 8 })
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password!: string;

  @ApiProperty({ example: 'Amina' })
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  firstName!: string;

  @ApiProperty({ example: 'Benali' })
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  lastName!: string;

  @ApiProperty({ required: false, example: 'fr' })
  @IsOptional()
  @IsString()
  @MaxLength(5)
  preferredLocale?: string;

  @ApiProperty({ required: false, enum: ['candidate', 'employer', 'university'] })
  @IsOptional()
  @IsIn(['candidate', 'employer', 'university'])
  accountType?: 'candidate' | 'employer' | 'university';

  @ApiProperty({ required: false, example: 'Atlas Logistics', description: 'Company or university name (employer / university accounts)' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  organization?: string;
}
