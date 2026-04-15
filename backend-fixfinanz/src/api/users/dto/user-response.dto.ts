import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UserRole } from '@api/types/user.types';

export class UserResponseDto {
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
    example: 'https://example.com/avatar.jpg',
  })
  avatar_url?: string;

  @ApiProperty({ example: '2024-03-21T12:00:00Z' })
  created_at: Date;

  @ApiProperty({ example: '2024-03-21T12:00:00Z' })
  updated_at: Date;

  @ApiPropertyOptional({ example: null })
  deleted_at?: Date;

  @ApiPropertyOptional()
  advisor?: any;

  @ApiPropertyOptional()
  customer?: any;

  @ApiPropertyOptional()
  stage_id?: any;
}
