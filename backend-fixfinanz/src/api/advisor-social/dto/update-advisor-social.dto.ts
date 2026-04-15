import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateAdvisorSocialDto {
  @ApiPropertyOptional({
    description: 'Facebook profile URL',
    example: 'https://facebook.com/financial-advisor',
  })
  facebook_url?: string;

  @ApiPropertyOptional({
    description: 'Instagram profile URL',
    example: 'https://instagram.com/financial-advisor',
  })
  instagram_url?: string;

  @ApiPropertyOptional({
    description: 'LinkedIn profile URL',
    example: 'https://linkedin.com/in/financial-advisor',
  })
  linkedin_url?: string;

  @ApiPropertyOptional({
    description: 'TikTok profile URL',
    example: 'https://tiktok.com/@financial-advisor',
  })
  tiktok_url?: string;

  @ApiPropertyOptional({
    description: 'Twitter/X profile URL',
    example: 'https://twitter.com/financial-advisor',
  })
  twitter_url?: string;
}
