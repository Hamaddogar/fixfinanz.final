import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsEnum, IsOptional } from 'class-validator';
import { SupportCategoryStatus } from '@api/types/support-category.types';

export class CreateSupportCategoryDto {
  @ApiProperty()
  @IsString()
  name: string;

  @ApiProperty({
    enum: SupportCategoryStatus,
    default: SupportCategoryStatus.ACTIVE,
  })
  @IsEnum(SupportCategoryStatus)
  @IsOptional()
  status?: SupportCategoryStatus;
}

export class UpdateSupportCategoryDto {
  @ApiProperty()
  @IsString()
  @IsOptional()
  name?: string;

  @ApiProperty({ enum: SupportCategoryStatus })
  @IsEnum(SupportCategoryStatus)
  @IsOptional()
  status?: SupportCategoryStatus;
}
