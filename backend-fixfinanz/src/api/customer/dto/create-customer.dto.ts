import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  IsBoolean,
  MaxLength,
  IsPhoneNumber,
  IsEnum,
  IsDateString,
  IsUUID,
  Min,
  IsNumber,
  IsISO8601,
} from 'class-validator';
import { EmploymentStatus } from '@api/types/user.types';
import {
  CustomerStatus,
  HousingSituation,
  InvitationStatus,
  MaritalStatus,
} from '@api/types/customer.types';

export class CreateCustomerDto {
  @ApiProperty({
    description: 'User ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  @IsNotEmpty()
  user_id: string;

  @ApiPropertyOptional({ example: '123e4567-e89b-12d3-a456-426614174000' })
  @IsUUID()
  @IsOptional()
  consultant_id?: string;

  @ApiPropertyOptional({ example: '123e4567-e89b-12d3-a456-426614174000' })
  @IsUUID()
  @IsOptional()
  deal_id?: string;

  @ApiPropertyOptional({ example: '123e4567-e89b-12d3-a456-426614174000' })
  @IsUUID()
  @IsOptional()
  consultant_field_id?: string;

  @ApiProperty({ example: 'johndoe' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  username: string;

  @ApiPropertyOptional({ example: 'https://example.com/avatar.jpg' })
  @IsUrl()
  @IsOptional()
  avatar_url?: string;

  @ApiPropertyOptional({
    example: '1990-01-01',
    description: 'Date of birth in ISO format (YYYY-MM-DD)',
  })
  @IsDateString()
  @IsOptional()
  dob?: string;

  @ApiPropertyOptional({ example: 'Finance Corp' })
  @IsString()
  @IsOptional()
  @MaxLength(200)
  company_name?: string;

  @ApiPropertyOptional({
    enum: EmploymentStatus,
    example: EmploymentStatus.FULL_TIME,
  })
  @IsEnum(EmploymentStatus)
  @IsOptional()
  employment_status?: EmploymentStatus;

  @ApiPropertyOptional({
    enum: MaritalStatus,
    example: MaritalStatus.SINGLE,
  })
  @IsEnum(MaritalStatus)
  @IsOptional()
  marital_status?: MaritalStatus;

  @ApiPropertyOptional({ example: 'Software Engineer' })
  @IsString()
  @IsOptional()
  @MaxLength(200)
  occupation?: string;

  @ApiPropertyOptional({ example: 'German' })
  @IsString()
  @IsOptional()
  @MaxLength(100)
  nationality?: string;

  @ApiPropertyOptional({ example: 'Finance Corp' })
  @IsString()
  @IsOptional()
  @MaxLength(200)
  employer?: string;

  @ApiPropertyOptional({ example: 5000 })
  @IsNumber()
  @Min(0)
  @IsOptional()
  monthly_income?: number;

  @ApiPropertyOptional({ example: 3000 })
  @IsNumber()
  @Min(0)
  @IsOptional()
  monthly_expenses?: number;

  @ApiPropertyOptional({
    enum: HousingSituation,
    example: HousingSituation.OWN,
  })
  @IsEnum(HousingSituation)
  @IsOptional()
  housing_situation?: HousingSituation;

  @ApiPropertyOptional({ example: 'John Doe' })
  @IsString()
  @IsOptional()
  @MaxLength(500)
  signature?: string;

  @ApiPropertyOptional({ example: 'notes' })
  @IsString()
  @IsOptional()
  news?: string;

  @ApiPropertyOptional({ example: false })
  @IsBoolean()
  @IsOptional()
  manual?: boolean;

  @ApiPropertyOptional({
    enum: InvitationStatus,
    example: InvitationStatus.ACTIVE,
  })
  @IsEnum(InvitationStatus)
  @IsOptional()
  invitation_status?: InvitationStatus;

  @ApiPropertyOptional({ example: '2023-05-20T10:00:00.000Z' })
  @IsISO8601()
  @IsOptional()
  reminder_datetime?: string;

  @ApiPropertyOptional({ example: false })
  @IsBoolean()
  @IsOptional()
  reminder_sent?: boolean;

  @ApiPropertyOptional({ example: false })
  @IsBoolean()
  @IsOptional()
  transferred?: boolean;

  @ApiProperty({
    description: 'Lead source platform',
    required: false,
  })
  @IsOptional()
  platform?: string;

  @ApiPropertyOptional({
    enum: CustomerStatus,
    example: CustomerStatus.TERMINIERT,
  })
  @IsEnum(CustomerStatus)
  @IsOptional()
  status?: CustomerStatus;
}
