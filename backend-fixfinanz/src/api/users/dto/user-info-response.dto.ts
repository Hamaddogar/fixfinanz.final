import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UserRole } from '@api/types/user.types';

export class UserInfoResponseDto {
  @ApiProperty({ example: 'uuid' })
  id: string;

  @ApiPropertyOptional({ example: 'John' })
  first_name?: string;

  @ApiPropertyOptional({ example: 'Doe' })
  last_name?: string;

  @ApiPropertyOptional({ example: '+1234567890' })
  phone?: string;

  @ApiProperty({ example: 'john.doe@example.com' })
  email: string;

  @ApiPropertyOptional({ example: '+1234567890' })
  lead_phone?: string;

  @ApiPropertyOptional({ example: 'john.lead@example.com' })
  lead_email?: string;

  @ApiPropertyOptional({ example: 'https://example.com/avatar.jpg' })
  avatar_url?: string;

  @ApiProperty({ example: true })
  is_active: boolean;

  @ApiProperty({ example: true })
  is_approved: boolean;

  @ApiPropertyOptional({ example: true })
  email_verified?: boolean;

  @ApiPropertyOptional({
    example: true,
    description:
      'Signup/completed registration flag used to distinguish registered users from leads',
  })
  signup?: boolean;

  @ApiProperty({ enum: UserRole, example: UserRole.USER })
  role: UserRole;

  @ApiPropertyOptional({
    example: '2024-03-21T12:00:00Z',
    description: 'Last login timestamp',
  })
  last_login?: Date;

  @ApiProperty({ example: '2024-03-21T12:00:00Z' })
  created_at: Date;

  @ApiPropertyOptional({
    example: true,
    description:
      'Whether user has uploaded contract (only for users with role "user")',
  })
  contract_uploaded?: boolean;

  @ApiPropertyOptional({
    example: 'ceo',
    description:
      'Lead type classification for this contact (normal, ceo, advisor). Only applicable for lead users.',
  })
  lead_type?: 'normal' | 'ceo' | 'advisor';
}

export class PaginatedUserInfoResponseDto {
  @ApiProperty({ type: [UserInfoResponseDto] })
  data: UserInfoResponseDto[];

  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 10 })
  limit: number;

  @ApiProperty({ example: 100 })
  total: number;

  @ApiProperty({ example: 10 })
  totalPages: number;

  @ApiProperty({ example: true })
  hasNextPage: boolean;

  @ApiProperty({ example: false })
  hasPrevPage: boolean;
}
