import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MinLength,
  IsBoolean,
  IsUrl,
  Matches,
  IsUUID,
} from 'class-validator';
import { EmploymentStatus, UserRole } from '@api/types/user.types';
import { Match } from '@api/decorators/match.decorator';
import { Type } from 'class-transformer';
import { ApiConsumes } from '@nestjs/swagger';

export class RegisterDto {
  @ApiProperty({ example: 'john.doe@example.com' })
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @ApiProperty({ example: 'password123', minLength: 8 })
  @IsString()
  @IsNotEmpty()
  @MinLength(8)
  password: string;

  @ApiPropertyOptional({ example: 'John' })
  @IsString()
  @IsOptional()
  first_name?: string;

  @ApiPropertyOptional({ example: 'Doe' })
  @IsString()
  @IsOptional()
  last_name?: string;

  @ApiProperty({
    enum: UserRole,
    example: UserRole.USER,
    description:
      'User role - can be any valid role (user, financial-advisor, premium-financial-advisor, etc.)',
  })
  @IsEnum(UserRole)
  @IsNotEmpty()
  role: UserRole;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174000' })
  @IsOptional()
  @IsString()
  category_id?: string;

  @ApiPropertyOptional({
    example: 'Acme Corp',
    description: 'Company name (advisor only)',
  })
  @IsString()
  @IsOptional()
  company?: string;

  @ApiPropertyOptional({
    example: true,
    description: 'Is broker (advisor only)',
  })
  @IsBoolean()
  @IsOptional()
  isBroker?: boolean;

  @ApiPropertyOptional({ example: '123 Main St', description: 'Address' })
  @IsString()
  @IsOptional()
  address?: string;

  @ApiPropertyOptional({ example: '12345', description: 'Postal code' })
  @IsString()
  @IsOptional()
  postal_code?: string;

  @ApiPropertyOptional({ example: 'Berlin', description: 'City' })
  @IsString()
  @IsOptional()
  city?: string;

  @ApiPropertyOptional({ example: 'Berlin', description: 'State' })
  @IsString()
  @IsOptional()
  state?: string;

  @ApiPropertyOptional({ example: 'Germany', description: 'Country' })
  @IsString()
  @IsOptional()
  country?: string;

  @ApiPropertyOptional({
    example: 52.52,
    description: 'Latitude for the user address (optional)',
  })
  @IsOptional()
  @Type(() => Number)
  lat?: number;

  @ApiPropertyOptional({
    example: 13.405,
    description: 'Longitude for the user address (optional)',
  })
  @IsOptional()
  @Type(() => Number)
  lng?: number;

  @ApiPropertyOptional({
    example: 'https://example.com',
    description: 'Website (advisor only)',
  })
  @IsString()
  @IsOptional()
  website?: string;

  @ApiPropertyOptional({
    example: true,
    description: 'Accept terms (advisor/user)',
  })
  @IsBoolean()
  @IsOptional()
  accept_terms?: boolean;

  @ApiPropertyOptional({
    example: true,
    description: 'Accept privacy policy (advisor/user)',
  })
  @IsBoolean()
  @IsOptional()
  accept_privacy_policy?: boolean;

  @ApiPropertyOptional({
    example: '1990-01-01',
    description: 'Date of birth (user only)',
  })
  @IsString()
  @IsOptional()
  dob?: string;

  @ApiPropertyOptional({
    example: 'Mr.',
    description: 'Salutation (user only)',
  })
  @IsString()
  @IsOptional()
  salutation?: string;
}

export class LoginDto {
  @ApiProperty({ example: 'john.doe@example.com' })
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @ApiProperty({ example: 'password123' })
  @IsString()
  @IsNotEmpty()
  password: string;
}

export class GoogleAuthUrlDto {
  @ApiProperty({ example: 'http://localhost:3000/auth/google/callback' })
  @IsString()
  @IsNotEmpty()
  redirectUrl: string;
}

export class GoogleAuthCallbackDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  access_token: string;

  @ApiProperty({
    enum: [UserRole.USER, UserRole.FINANCE_ADVISOR],
    example: UserRole.USER,
    description: 'User role - can be either "user" or "financial-advisor"',
  })
  @IsEnum([UserRole.USER, UserRole.FINANCE_ADVISOR])
  @IsNotEmpty()
  role: UserRole;
}

export class ProfilePictureDto {
  @ApiProperty({
    type: 'string',
    format: 'binary',
    description: 'Profile picture file (JPEG, PNG, or WebP)',
  })
  file: Express.Multer.File;
}

export class ProfilePictureResponse {
  @ApiProperty({
    example:
      'https://your-project.supabase.co/storage/v1/object/public/avatars/user-123/profile.jpg',
  })
  url: string;
}

export class UserResponse {
  @ApiProperty({ example: 'uuid' })
  id: string;

  @ApiProperty({ example: 'john.doe@example.com' })
  email: string;

  @ApiPropertyOptional({ example: 'John' })
  first_name?: string;

  @ApiPropertyOptional({ example: 'Doe' })
  last_name?: string;

  @ApiProperty({
    enum: UserRole,
    example: UserRole.USER,
  })
  role: UserRole;

  @ApiProperty({ example: true })
  is_active: boolean;

  @ApiProperty({ example: true })
  is_approved: boolean;

  @ApiPropertyOptional({
    example:
      'https://your-project.supabase.co/storage/v1/object/public/avatars/user-123/profile.jpg',
  })
  avatar_url?: string;

  @ApiProperty({ example: '2024-03-21T12:00:00Z' })
  created_at: Date;

  @ApiProperty({ example: '2024-03-21T12:00:00Z' })
  updated_at: Date;

  @ApiPropertyOptional({ example: null })
  deleted_at?: Date;
}

export class AuthResponse {
  @ApiProperty({
    description: 'User information',
    example: {
      id: '123e4567-e89b-12d3-a456-426614174000',
      role: 'user',
      is_active: true,
      is_approved: true,
      profile: null,
    },
  })
  user: {
    id: string;
    role: string;
    is_active: boolean;
    is_approved: boolean;
    created_at?: Date;
    updated_at?: Date;
    deleted_at?: Date;
    profile?: any;
  };

  @ApiProperty({
    description: 'JWT access token',
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
  })
  access_token: string;

  @ApiProperty({
    description: 'JWT refresh token',
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
  })
  refresh_token: string;
}

export class UpdateProfileDto {
  @ApiPropertyOptional({ example: 'John' })
  @IsString()
  @IsOptional()
  first_name?: string;

  @ApiPropertyOptional({ example: 'Doe' })
  @IsString()
  @IsOptional()
  last_name?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  city?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  state?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  country?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  address?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  bio?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  marital_status?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  monthly_income?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  monthly_expense?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  living_situation?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  employer?: string;

  @ApiProperty({ required: false, enum: EmploymentStatus })
  @IsOptional()
  employment_status?: EmploymentStatus;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  education?: string;
}

export class UpdateSocialLinksDto {
  @ApiPropertyOptional({ example: 'https://facebook.com/profile' })
  @IsUrl()
  @IsOptional()
  facebook_url?: string;

  @ApiPropertyOptional({ example: 'https://instagram.com/username' })
  @IsUrl()
  @IsOptional()
  instagram_url?: string;

  @ApiPropertyOptional({ example: 'https://linkedin.com/in/username' })
  @IsUrl()
  @IsOptional()
  linkedin_url?: string;

  @ApiPropertyOptional({ example: 'https://tiktok.com/@username' })
  @IsUrl()
  @IsOptional()
  tiktok_url?: string;

  @ApiPropertyOptional({ example: 'https://twitter.com/username' })
  @IsUrl()
  @IsOptional()
  twitter_url?: string;
}

export class UpdateBasicInfoDto {
  @ApiPropertyOptional({ example: 'johndoe' })
  @IsString()
  @IsOptional()
  username?: string;

  @ApiPropertyOptional({ example: 'John' })
  @IsString()
  @IsOptional()
  first_name?: string;

  @ApiPropertyOptional({ example: 'Doe' })
  @IsString()
  @IsOptional()
  last_name?: string;
}

export class UpdateBusinessInfoDto {
  @ApiPropertyOptional({ example: 'https://example.com' })
  @IsUrl()
  @IsOptional()
  website?: string;

  @ApiPropertyOptional({ example: 'https://example.com/impressum' })
  @IsUrl()
  @IsOptional()
  imprint_url?: string;

  @ApiPropertyOptional({ example: 'https://example.com/datenschutz' })
  @IsUrl()
  @IsOptional()
  privacy_policy_url?: string;

  @ApiPropertyOptional({ example: '123e4567-e89b-12d3-a456-426614174000' })
  @IsString()
  @IsOptional()
  company_id?: string;

  @ApiPropertyOptional({ example: true })
  @IsBoolean()
  @IsOptional()
  broker?: boolean;

  @ApiPropertyOptional({ example: '123 Main St' })
  @IsString()
  @IsOptional()
  address?: string;

  @ApiPropertyOptional({ example: '12345' })
  @IsString()
  @IsOptional()
  postal_code?: string;

  @ApiPropertyOptional({ example: 'California' })
  @IsString()
  @IsOptional()
  state?: string;

  @ApiPropertyOptional({ example: 'Los Angeles' })
  @IsString()
  @IsOptional()
  city?: string;

  @ApiPropertyOptional({ example: '+1234567890' })
  @IsString()
  @IsOptional()
  phone?: string;

  @ApiProperty({ example: 'United States' })
  @IsOptional()
  @IsString()
  country?: string;
}

export class UpdatePasswordDto {
  @ApiProperty({
    description: 'Current password',
    example: 'currentPass123',
  })
  @IsString()
  @MinLength(8)
  current_password: string;

  @ApiProperty({
    description: 'New password',
    example: 'newPass123',
  })
  @IsString()
  @MinLength(8)
  @Matches(/((?=.*\d)|(?=.*\W+))(?![.\n])(?=.*[A-Z])(?=.*[a-z]).*$/, {
    message:
      'Password must contain at least 1 uppercase letter, 1 lowercase letter, and 1 number or special character',
  })
  new_password: string;

  @ApiProperty({
    description: 'Confirm new password',
    example: 'newPass123',
  })
  @IsString()
  @MinLength(8)
  @Match('new_password', { message: 'Passwords do not match' })
  confirm_password: string;
}

export class ActivateAccountDto {
  @ApiProperty({
    description: 'User ID to activate (Admin only)',
    example: '123e4567-e89b-12d3-a456-426614174000',
    required: false,
  })
  @IsString()
  @IsOptional()
  user_id?: string;
}

export class DeactivateAccountDto {
  @ApiProperty({
    description: 'User ID to deactivate',
    example: '123e4567-e89b-12d3-a456-426614174000',
    required: false,
  })
  @IsString()
  @IsOptional()
  user_id?: string;
}

export class UserInviteDto {
  @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174000' })
  @IsString()
  @IsNotEmpty()
  userId: string;
}

export class VerifyEmailDto {
  @ApiProperty({ example: 'abc123def456' })
  @IsString()
  @IsNotEmpty()
  token: string;
}

export class ToggleAdvisorContractDto {
  @ApiProperty({
    description: 'Whether the advisor has accepted the contract',
    example: true,
  })
  @IsBoolean()
  advisor_contract_accepted: boolean;
}

export class ForgotPasswordDto {
  @ApiProperty({
    description: 'Email address of the user requesting password reset',
    example: 'user@example.com',
  })
  @IsEmail()
  @IsNotEmpty()
  email: string;
}

export class ResetPasswordDto {
  @ApiProperty({
    description: 'Password reset token received via email',
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
  })
  @IsString()
  @IsNotEmpty()
  token: string;

  @ApiProperty({
    description: 'New password (minimum 8 characters)',
    example: 'newSecurePassword123',
    minLength: 8,
  })
  @IsString()
  @MinLength(8, { message: 'Password must be at least 8 characters long' })
  new_password: string;

  @ApiProperty({
    description: 'Confirmation of the new password',
    example: 'newSecurePassword123',
    minLength: 8,
  })
  @IsString()
  @MinLength(8, {
    message: 'Password confirmation must be at least 8 characters long',
  })
  confirm_password: string;
}

export class ValidateResetTokenDto {
  @ApiProperty({
    description: 'Password reset token to validate',
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
  })
  @IsString()
  @IsNotEmpty()
  token: string;
}

export class CompleteRegistrationDto {
  @ApiProperty({
    description: 'Invitation token sent to the lead',
    example: 'abc123def456ghi789',
    required: true,
  })
  @IsString()
  @IsNotEmpty()
  token: string;

  @ApiProperty({
    description: 'User password (minimum 6 characters)',
    example: 'SecurePassword123!',
    minLength: 6,
    required: true,
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(6, { message: 'Password must be at least 6 characters long' })
  password: string;

  @ApiPropertyOptional({
    example: true,
    description:
      'Accept terms and conditions during invitation-based registration',
  })
  @IsBoolean()
  @IsOptional()
  accept_terms?: boolean;

  @ApiPropertyOptional({
    example: true,
    description: 'Accept privacy policy during invitation-based registration',
  })
  @IsBoolean()
  @IsOptional()
  accept_privacy_policy?: boolean;
}

export class RepairAuthUserUuidDto {
  @ApiPropertyOptional({
    description: 'Existing public.users.id UUID to enforce in auth.users',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsOptional()
  @IsUUID()
  public_user_id?: string;

  @ApiPropertyOptional({
    description:
      'Email address to locate the user (matches public.users.email or public.users.lead_email)',
    example: 'user@example.com',
  })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional({
    description:
      'Password to set on the repaired auth user (required if a mismatched auth user must be recreated)',
    minLength: 8,
    example: 'NewSecurePassword123!',
  })
  @IsOptional()
  @IsString()
  @MinLength(8)
  password?: string;

  @ApiPropertyOptional({
    description: 'When true, do not change anything and only report actions',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  dry_run?: boolean;
}
