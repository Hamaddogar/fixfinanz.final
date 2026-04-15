import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class GoogleOauthUrlDto {
  @ApiPropertyOptional({
    description: 'Frontend return path after successful connection',
    example: '/my-profile',
  })
  @IsOptional()
  @IsString()
  returnPath?: string;
}

export class GoogleOauthExchangeDto {
  @ApiProperty({ description: 'Authorization code returned by Google' })
  @IsString()
  code: string;

  @ApiPropertyOptional({ description: 'State value returned by Google' })
  @IsOptional()
  @IsString()
  state?: string;
}

export class LinkBusinessLocationDto {
  @ApiProperty({
    description: 'Business Profile location resource name',
    example: 'accounts/123/locations/456',
  })
  @IsString()
  location_name: string;

  @ApiPropertyOptional({
    description: 'Google Maps place_id for this location (from the locations list response)',
    example: 'ChIJR_t5T0Mg2wkRMpiyfaqffIs',
  })
  @IsOptional()
  @IsString()
  place_id?: string;

  @ApiPropertyOptional({
    description: 'Human-readable title/name of the location',
    example: 'Mein Büro München',
  })
  @IsOptional()
  @IsString()
  title?: string;
}

export class SelectCalendarDto {
  @ApiProperty({
    description: 'Selected Google Calendar ID',
    example: 'primary',
  })
  @IsString()
  calendar_id: string;
}
