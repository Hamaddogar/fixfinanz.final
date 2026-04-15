import { ApiProperty } from '@nestjs/swagger';

export class RatingResponseDto {
  @ApiProperty({
    description: 'The unique identifier of the rating',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  id: string;

  @ApiProperty({
    description: 'The ID of the user being rated',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  user_id: string;

  @ApiProperty({
    description: 'The ID of the advisor being rated',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  advisor_id?: {
    id: string;
    first_name: string;
    last_name: string;
    avatar_url: string | null;
  };

  @ApiProperty({
    description: 'The source of the rating',
    example: 'appointment',
  })
  source: string;

  @ApiProperty({
    description: 'The ID of the user who provided the rating',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  rating_by: string;

  @ApiProperty({
    description: 'The message accompanying the rating',
    example: 'Great service!',
    nullable: true,
  })
  message: string | null;

  @ApiProperty({
    description: 'The number of stars (1-5)',
    example: 5,
    minimum: 1,
    maximum: 5,
  })
  stars: number;

  @ApiProperty({
    description: 'The date and time when the rating was created',
    example: '2023-01-01T00:00:00.000Z',
  })
  created_at: Date;

  @ApiProperty({
    description: 'The date and time when the rating was last updated',
    example: '2023-01-01T00:00:00.000Z',
  })
  updated_at: Date;

  @ApiProperty({
    description: 'Whether the rating has been deleted',
    example: false,
  })
  is_deleted: boolean;

  @ApiProperty({
    description: 'Moderation status of the rating',
    example: 'approved',
    nullable: true,
  })
  moderation_status?: string;

  @ApiProperty({
    description: 'The user who provided the rating',
    example: {
      id: '123e4567-e89b-12d3-a456-426614174000',
      first_name: 'John',
      last_name: 'Doe',
      avatar_url: 'https://example.com/avatar.jpg',
    },
  })
  rating_user?: {
    id: string;
    first_name: string;
    last_name: string;
    avatar_url: string | null;
  };
}
