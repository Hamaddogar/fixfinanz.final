import {
  IsString,
  IsOptional,
  IsInt,
  IsDateString,
  IsPhoneNumber,
  IsPostalCode,
  IsEnum,
  IsDecimal,
  IsNumberString,
  Matches,
} from 'class-validator';
import { EmploymentStatus } from '../types/indext';
import { Decimal } from '@prisma/client/runtime/library';

export class ProfileDto {
  @IsOptional()
  @IsInt()
  userId?: number;

  @IsOptional()
  @IsString()
  firstName?: string;

  @IsOptional()
  @IsString()
  lastName?: string;

  @IsOptional()
  @IsDateString()
  dob?: Date;

  @IsOptional()
  @IsString()
  gender?: string;

  @IsOptional()
  @IsPhoneNumber('US') // You can pass a region code like 'US', 'PK', etc.
  phone?: string;

  @IsOptional()
  @IsString()
  city?: string;

  @IsOptional()
  @IsString()
  state?: string;

  @IsOptional()
  @IsString()
  country?: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsPostalCode('any')
  zip?: string;

  @IsOptional()
  @IsString()
  bio?: string;

  @IsOptional()
  @IsString()
  sign?: string;

  @IsOptional()
  @IsString()
  marital_status?: string;

  @IsOptional()
  @IsString()
  language?: string;

  @IsOptional()
  @IsString()
  education?: string;

  @IsOptional()
  @IsEnum(EmploymentStatus, { message: 'Invalid employment status' })
  employmentStatus?: EmploymentStatus;

  @IsOptional()
  @Matches(/^\d+(\.\d{1,2})?$/, {
    message:
      'Monthly income must be a valid number with up to 2 decimal places',
  })
  monthly_income?: number | Decimal;

  @IsOptional()
  @Matches(/^\d+(\.\d{1,2})?$/, {
    message:
      'Monthly income must be a valid number with up to 2 decimal places',
  })
  monthly_expense?: number | Decimal;
}
