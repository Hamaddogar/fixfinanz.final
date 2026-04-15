import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CategoryResponse {
  @ApiProperty({ example: 'uuid' })
  id: string;

  @ApiProperty({ example: 'uuid' })
  user_id: string;

  @ApiProperty({ example: 'Baufinanzierung' })
  name: string;

  @ApiPropertyOptional({ example: 'Baufinanzierung-1711611333.jpg' })
  image?: string;

  @ApiPropertyOptional({ example: 'Description of the category' })
  description?: string;

  @ApiPropertyOptional({ example: 1 })
  sort_order?: number;

  @ApiProperty({ example: '2024-03-28T06:16:37Z' })
  created_at: Date;

  @ApiProperty({ example: '2024-03-28T06:35:33Z' })
  updated_at: Date;

  @ApiPropertyOptional({ example: null })
  deleted_at?: Date;
}
