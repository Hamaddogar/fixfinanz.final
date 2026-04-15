import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsUrl, IsUUID } from 'class-validator';

export class CreateAdvisorSocialDto {
  @ApiProperty({
    description: 'User ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID()
  @IsNotEmpty()
  user_id: string;

  @ApiPropertyOptional({
    description: 'Facebook profile URL',
    example: 'https://facebook.com/financial-advisor',
  })
  @IsOptional()
  @IsUrl(
    { require_protocol: true },
    { message: 'Facebook URL must be a valid URL with http:// or https://' },
  )
  facebook_url?: string;

  @ApiPropertyOptional({
    description: 'Instagram profile URL',
    example: 'https://instagram.com/financial-advisor',
  })
  @IsOptional()
  @IsUrl(
    { require_protocol: true },
    { message: 'Instagram URL must be a valid URL with http:// or https://' },
  )
  instagram_url?: string;

  @ApiPropertyOptional({
    description: 'LinkedIn profile URL',
    example: 'https://linkedin.com/in/financial-advisor',
  })
  @IsOptional()
  @IsUrl(
    { require_protocol: true },
    { message: 'LinkedIn URL must be a valid URL with http:// or https://' },
  )
  linkedin_url?: string;

  @ApiPropertyOptional({
    description: 'TikTok profile URL',
    example: 'https://tiktok.com/@financial-advisor',
  })
  @IsOptional()
  @IsUrl(
    { require_protocol: true },
    { message: 'TikTok URL must be a valid URL with http:// or https://' },
  )
  tiktok_url?: string;

  @ApiPropertyOptional({
    description: 'Twitter/X profile URL',
    example: 'https://twitter.com/financial-advisor',
  })
  @IsOptional()
  @IsUrl(
    { require_protocol: true },
    { message: 'Twitter/X URL must be a valid URL with http:// or https://' },
  )
  twitter_url?: string;
}
