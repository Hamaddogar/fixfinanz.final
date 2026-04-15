import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  ValidateIf,
} from 'class-validator';
import { ILocation } from '@api/types/meeting.types';
import { MeetingSource } from '@api/appointments/dto/appointment.dto';

export class LocationDto implements ILocation {
  @ApiProperty({
    description: 'Primary address line',
    example: '123 Main Street',
  })
  @IsString()
  @IsNotEmpty()
  address1: string;

  @ApiPropertyOptional({
    description: 'Secondary address line',
    example: 'Suite 100',
  })
  @IsString()
  @IsOptional()
  address2?: string;

  @ApiProperty({
    description: 'City',
    example: 'Berlin',
  })
  @IsString()
  @IsNotEmpty()
  city: string;

  @ApiProperty({
    description: 'State/Province',
    example: 'Berlin',
  })
  @IsString()
  @IsNotEmpty()
  state: string;

  @ApiProperty({
    description: 'Postal code',
    example: '10115',
  })
  @IsString()
  @IsNotEmpty()
  zip: string;

  @ApiProperty({
    description: 'Country',
    example: 'Germany',
  })
  @IsString()
  @IsNotEmpty()
  country: string;

  @ApiProperty({
    description: 'Latitude',
    example: 52.52,
  })
  @IsNumber()
  @IsNotEmpty()
  latitude: number;

  @ApiProperty({
    description: 'Longitude',
    example: 13.405,
  })
  @IsNumber()
  @IsNotEmpty()
  longitude: number;
}

export class CreateMeetingDto {
  @ApiProperty({
    description: 'Meeting title',
    example: 'Financial Planning Discussion',
  })
  @IsString()
  @IsNotEmpty()
  title: string;

  @ApiProperty({
    description: 'Meeting source/platform',
    enum: MeetingSource,
    example: MeetingSource.ZOOM,
  })
  @IsEnum(MeetingSource)
  @IsNotEmpty()
  source: MeetingSource;

  @ApiProperty({
    description: 'Meeting link (required for virtual meetings)',
    example: 'https://zoom.us/j/123456789',
  })
  @IsString()
  @IsUrl()
  @ValidateIf((o) => o.source !== MeetingSource.OFFICE_LOCATION)
  @IsNotEmpty()
  link?: string;

  @ApiPropertyOptional({
    description: 'Location details (required for office meetings)',
    type: LocationDto,
  })
  @ValidateIf((o) => o.source === MeetingSource.OFFICE_LOCATION)
  @IsNotEmpty()
  location?: LocationDto;
}

export class UpdateMeetingDto {
  @ApiPropertyOptional({
    description: 'Meeting title',
    example: 'Financial Planning Discussion',
  })
  @IsString()
  @IsOptional()
  title?: string;

  @ApiPropertyOptional({
    description: 'Meeting source/platform',
    enum: MeetingSource,
    example: MeetingSource.ZOOM,
  })
  @IsEnum(MeetingSource)
  @IsOptional()
  source?: MeetingSource;

  @ApiPropertyOptional({
    description: 'Meeting link (required for virtual meetings)',
    example: 'https://zoom.us/j/123456789',
  })
  @IsString()
  @IsUrl()
  @ValidateIf((o) => o.source && o.source !== MeetingSource.OFFICE_LOCATION)
  @IsOptional()
  link?: string;

  @ApiPropertyOptional({
    description: 'Location details (required for office meetings)',
    type: LocationDto,
  })
  @ValidateIf((o) => o.source === MeetingSource.OFFICE_LOCATION)
  @IsOptional()
  location?: LocationDto;
}

export class MeetingResponse {
  @ApiProperty({ example: 'uuid' })
  id: string;

  @ApiProperty({ example: 'uuid' })
  user_id: string;

  @ApiProperty({ example: 'Financial Planning Discussion' })
  title: string;

  @ApiProperty({ enum: MeetingSource, example: MeetingSource.ZOOM })
  source: MeetingSource;

  @ApiPropertyOptional({ example: 'https://zoom.us/j/123456789' })
  link?: string;

  @ApiPropertyOptional({ example: '123 Main Street' })
  address1?: string;

  @ApiPropertyOptional({ example: 'Suite 100' })
  address2?: string;

  @ApiPropertyOptional({ example: 'Berlin' })
  city?: string;

  @ApiPropertyOptional({ example: 'Berlin' })
  state?: string;

  @ApiPropertyOptional({ example: '10115' })
  zip?: string;

  @ApiPropertyOptional({ example: 'Germany' })
  country?: string;

  @ApiPropertyOptional({ example: 52.52 })
  latitude?: number;

  @ApiPropertyOptional({ example: 13.405 })
  longitude?: number;

  @ApiProperty({ example: '2024-03-21T12:00:00Z' })
  created_at: Date;

  @ApiProperty({ example: '2024-03-21T12:00:00Z' })
  updated_at: Date;

  @ApiPropertyOptional({ example: null })
  deleted_at?: Date;
}
