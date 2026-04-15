import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateCategoryDto {
  @ApiProperty({ example: 'Baufinanzierung' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiPropertyOptional({ example: 'Description of the category' })
  @IsString()
  @IsOptional()
  description?: string;
}

export class UpdateCategoryDto extends CreateCategoryDto {}
