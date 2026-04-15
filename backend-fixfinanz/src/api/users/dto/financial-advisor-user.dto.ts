import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsNumber, Min, Max, IsBoolean, IsEnum } from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { UserRole } from '../../types/user.types';

export class FinancialAdvisorUserResponseDto {
  @ApiProperty({ description: 'User ID' })
  id: string;

  @ApiPropertyOptional({
    description:
      'Lead source/platform for this advisor (derived from customers.platform when present). Typical values: manual, fb, ig, meta',
  })
  platform?: string | null;

  @ApiProperty({ description: 'First name' })
  first_name: string;

  @ApiProperty({ description: 'Last name' })
  last_name: string;

  @ApiPropertyOptional({ description: 'Phone number' })
  phone?: string;

  @ApiPropertyOptional({ description: 'Email address' })
  email?: string;

  @ApiPropertyOptional({ description: 'Avatar URL' })
  avatar_url?: string;

  @ApiProperty({ description: 'Whether user is active' })
  is_active: boolean;

  @ApiProperty({ description: 'Whether user is approved' })
  is_approved: boolean;

  @ApiProperty({ description: 'Whether email is verified' })
  email_verified: boolean;

  @ApiProperty({ enum: UserRole, description: 'User role' })
  role: UserRole;

  @ApiPropertyOptional({ description: 'Last login timestamp' })
  last_login?: Date;

  @ApiProperty({ description: 'Account creation timestamp' })
  created_at: Date;
}

export class PaginatedFinancialAdvisorUserResponseDto {
  @ApiProperty({
    type: [FinancialAdvisorUserResponseDto],
    description: 'List of users',
  })
  data: FinancialAdvisorUserResponseDto[];

  @ApiProperty({ description: 'Current page number' })
  page: number;

  @ApiProperty({ description: 'Number of items per page' })
  limit: number;

  @ApiProperty({ description: 'Total number of items' })
  total: number;

  @ApiProperty({ description: 'Total number of pages' })
  totalPages: number;

  @ApiProperty({ description: 'Whether there is a next page' })
  hasNextPage: boolean;

  @ApiProperty({ description: 'Whether there is a previous page' })
  hasPrevPage: boolean;
}

export class FinancialAdvisorUserFilterDto {
  // Pagination parameters
  @ApiPropertyOptional({
    type: Number,
    minimum: 1,
    default: 1,
    description: 'Page number',
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({
    type: Number,
    minimum: 1,
    maximum: 100,
    default: 10,
    description: 'Number of items per page (max 100)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(100)
  limit?: number = 10;

  @ApiPropertyOptional({ description: 'Whether email is verified' })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true' || value === '1') return true;
    if (value === 'false' || value === '0') return false;
    return value;
  })
  @IsBoolean()
  email_verified?: boolean;

  @ApiPropertyOptional({
    enum: UserRole,
    description:
      'Optional: filter advisors by a specific role (e.g. agency-financial-advisor).',
  })
  @IsOptional()
  @IsEnum(UserRole)
  role?: UserRole;
}
