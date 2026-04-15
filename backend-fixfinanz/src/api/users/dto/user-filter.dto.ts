import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsBoolean, IsString } from 'class-validator';
import { UserRole } from '@api/types/user.types';

export class UserFilterDto {
  @ApiPropertyOptional({
    enum: UserRole,
    description: 'Filter users by role',
  })
  @IsEnum(UserRole)
  @IsOptional()
  role?: UserRole;

  @ApiPropertyOptional({
    description: 'Filter by active status',
  })
  @IsBoolean()
  @IsOptional()
  is_active?: boolean;

  @ApiPropertyOptional({
    description: 'Filter by approval status',
  })
  @IsBoolean()
  @IsOptional()
  is_approved?: boolean;

  @ApiPropertyOptional({
    description: 'Search by name or email',
  })
  @IsString()
  @IsOptional()
  search?: string;

  @ApiPropertyOptional({
    description: 'Filter users by consultant_id in customers table',
  })
  @IsString()
  @IsOptional()
  consultant_id?: string;
}
