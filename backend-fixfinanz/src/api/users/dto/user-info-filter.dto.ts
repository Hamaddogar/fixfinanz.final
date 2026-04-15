import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsOptional,
  IsEnum,
  IsBoolean,
  IsNumber,
  Min,
  Max,
  IsString,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { UserRole } from '@api/types/user.types';

export enum RegistrationDateFilter {
  LAST_7_DAYS = 'last_7_days',
  LAST_MONTH = 'last_month',
  LAST_YEAR = 'last_year',
}

export enum LoginActivityFilter {
  LAST_7_DAYS = 'last_7_days',
  LAST_30_DAYS = 'last_30_days',
  LAST_365_DAYS = 'last_365_days',
}

export enum InactiveFilter {
  LAST_7_DAYS = 'last_7_days',
  LAST_30_DAYS = 'last_30_days',
  LAST_365_DAYS = 'last_365_days',
}

export class UserInfoFilterDto {
  @ApiPropertyOptional({
    enum: RegistrationDateFilter,
    description: 'Filter users by registration date',
  })
  @IsOptional()
  @IsEnum(RegistrationDateFilter)
  registration_date?: RegistrationDateFilter;

  @ApiPropertyOptional({
    enum: LoginActivityFilter,
    description: 'Filter users who logged in within specified time',
  })
  @IsOptional()
  @IsEnum(LoginActivityFilter)
  last_login?: LoginActivityFilter;

  @ApiPropertyOptional({
    type: Boolean,
    description:
      'Filter users by contract upload status (only applicable for users with role "user")',
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true' || value === '1') return true;
    if (value === 'false' || value === '0') return false;
    return value;
  })
  @IsBoolean()
  contract_uploaded?: boolean;

  @ApiPropertyOptional({
    type: Boolean,
    description: 'Filter users by email verification status',
  })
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
    description: 'Filter users by a single role',
  })
  @IsOptional()
  @IsEnum(UserRole)
  role?: UserRole;

  @ApiPropertyOptional({
    enum: ['advisors'],
    description:
      'Filter users by grouped advisor roles (admin, co-admin, manager, and all financial advisor types)',
  })
  @IsOptional()
  @IsString()
  role_group?: 'advisors';

  @ApiPropertyOptional({
    type: Boolean,
    description: 'Filter users by status',
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true' || value === '1') return true;
    if (value === 'false' || value === '0') return false;
    return value;
  })
  @IsBoolean()
  is_active?: boolean;

  @ApiPropertyOptional({
    type: Boolean,
    description: 'Filter users by signup/completed registration flag',
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true' || value === '1') return true;
    if (value === 'false' || value === '0') return false;
    return value;
  })
  @IsBoolean()
  signup?: boolean;

  @ApiPropertyOptional({
    type: String,
    description: 'Optional lead type filter for leads (normal, ceo, advisor).',
    example: 'ceo',
  })
  @IsOptional()
  @IsString()
  lead_type?: 'normal' | 'ceo' | 'advisor';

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
}
