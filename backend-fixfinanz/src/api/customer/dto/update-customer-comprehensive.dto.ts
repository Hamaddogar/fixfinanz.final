import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsOptional,
  IsString,
  MaxLength,
  IsUUID,
  IsEmail,
  IsUrl,
} from 'class-validator';

export class UpdateCustomerComprehensiveDto {
  // ==================== USER TABLE FIELDS ====================
  @ApiPropertyOptional({
    example: 'John',
    description:
      'Customer first name (users table). Will auto-generate deal_name as "first_name last_name - Deal"',
  })
  @IsString()
  @IsOptional()
  @MaxLength(100)
  first_name?: string;

  @ApiPropertyOptional({
    example: 'Doe',
    description:
      'Customer last name (users table). Will auto-generate deal_name as "first_name last_name - Deal"',
  })
  @IsString()
  @IsOptional()
  @MaxLength(100)
  last_name?: string;

  @ApiPropertyOptional({
    example: 'john.doe@example.com',
    description: 'Lead email address (users table)',
  })
  @IsEmail()
  @IsOptional()
  @MaxLength(255)
  lead_email?: string;

  @ApiPropertyOptional({
    example: '+49123456789',
    description: 'Lead phone number (users table)',
  })
  @IsString()
  @IsOptional()
  @MaxLength(20)
  lead_phone?: string;

  @ApiPropertyOptional({
    example: 'https://www.example.com',
    description: 'Website URL (users table)',
  })
  @IsUrl()
  @IsOptional()
  @MaxLength(255)
  website?: string;

  // ==================== CUSTOMER TABLE FIELDS ====================
  @ApiPropertyOptional({
    example: 'Acme Corporation',
    description: 'Company name (customers table)',
  })
  @IsString()
  @IsOptional()
  @MaxLength(200)
  company_name?: string;

  // NOTE: deal_name is auto-generated as "first_name last_name - Deal" and not included as input

  // ==================== STAGE RELATIONSHIP ====================
  @ApiPropertyOptional({
    example: '123e4567-e89b-12d3-a456-426614174000',
    description: 'Stage ID for customer stage relationship',
  })
  @IsUUID()
  @IsOptional()
  stage_id?: string;

  @ApiPropertyOptional({
    description: 'Pipeline ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID()
  pipeline_id?: string;

  // ==================== ADDITIONAL CUSTOMER FIELDS ====================
  @ApiPropertyOptional({
    example: 'profile',
    description:
      'Lead source/platform stored on customers.platform (e.g. fb, ig, manual, profile, funnel, meta)',
  })
  @IsString()
  @IsOptional()
  @MaxLength(50)
  platform?: string;

  @ApiPropertyOptional({
    example: 'No Status',
    description: 'Lead status (customers.status)',
  })
  @IsString()
  @IsOptional()
  @MaxLength(50)
  status?: string;
}
