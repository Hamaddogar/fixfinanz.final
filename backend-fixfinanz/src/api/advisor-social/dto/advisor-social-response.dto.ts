import { ApiProperty } from '@nestjs/swagger';

export class AdvisorSocialResponseDto {
  @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174000' })
  id: string;

  @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174000' })
  user_id: string;

  @ApiProperty({
    example: 'https://facebook.com/financial-advisor',
    required: false,
  })
  facebook_url?: string;

  @ApiProperty({
    example: 'https://instagram.com/financial-advisor',
    required: false,
  })
  instagram_url?: string;

  @ApiProperty({
    example: 'https://linkedin.com/in/financial-advisor',
    required: false,
  })
  linkedin_url?: string;

  @ApiProperty({
    example: 'https://tiktok.com/@financial-advisor',
    required: false,
  })
  tiktok_url?: string;

  @ApiProperty({
    example: 'https://twitter.com/financial-advisor',
    required: false,
  })
  twitter_url?: string;

  @ApiProperty({ example: '2023-01-01T00:00:00.000Z' })
  created_at: string;

  @ApiProperty({ example: '2023-01-01T00:00:00.000Z' })
  updated_at: string;
}
