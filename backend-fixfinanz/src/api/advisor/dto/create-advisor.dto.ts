import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
  MaxLength,
  IsDateString,
} from 'class-validator';

export class CreateAdvisorDto {
  @ApiProperty({
    description: 'User ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  @IsNotEmpty()
  user_id: string;

  @ApiProperty({ example: true })
  @IsBoolean()
  broker: boolean;

  @ApiPropertyOptional({
    example:
      'Experienced financial advisor with over 10 years in the industry.',
  })
  @IsString()
  @IsOptional()
  @MaxLength(1000)
  about?: string;

  @ApiPropertyOptional({ example: '123e4567-e89b-12d3-a456-426614174001' })
  @IsUUID()
  @IsOptional()
  service_category_id?: string;

  @ApiPropertyOptional({ example: 'Financial Planning and Investment Advice' })
  @IsString()
  @IsOptional()
  @MaxLength(200)
  service_title?: string;

  @ApiPropertyOptional({
    example:
      'Comprehensive financial planning and investment advice for individuals and businesses.',
  })
  @IsString()
  @IsOptional()
  @MaxLength(1000)
  service_details?: string;

  @ApiPropertyOptional({ example: 100.0 })
  @IsNumber()
  @Min(0)
  @IsOptional()
  service_price?: number;

  @ApiProperty({ example: true })
  @IsBoolean()
  is_visible: boolean;

  @ApiPropertyOptional({ example: '123e4567-e89b-12d3-a456-426614174002' })
  @IsUUID()
  @IsOptional()
  company_id?: string;

  @ApiProperty({ example: false })
  @IsBoolean()
  freelancer: boolean;

  @ApiPropertyOptional({ example: '1980-01-01' })
  @IsDateString()
  @IsOptional()
  date_of_birth?: string;

  @ApiProperty({ example: true })
  @IsBoolean()
  advisor_contract_accepted: boolean;

  @ApiPropertyOptional({ example: false, default: true })
  @IsBoolean()
  @IsOptional()
  welcome_modal?: boolean;

  @ApiProperty({ example: true })
  @IsBoolean()
  terms_and_conditions: boolean;

  @ApiPropertyOptional({ example: 10, default: 0 })
  @IsNumber()
  @Min(0)
  @Max(100)
  @IsOptional()
  commission_level_settler?: number;

  @ApiPropertyOptional({ example: 5, default: 0 })
  @IsNumber()
  @Min(0)
  @Max(100)
  @IsOptional()
  commission_level_closer?: number;
}
