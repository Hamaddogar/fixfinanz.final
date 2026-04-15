import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  Min,
  ValidateIf,
} from 'class-validator';
import { ILocation, IEventType } from '@api/types/event-type.types';
import { MeetingSource } from '@api/appointments/dto/appointment.dto';

export class LocationDto implements ILocation {
  @ApiProperty({ description: 'Primary address line', example: 'Musterstraße 1' })
  @IsString()
  @IsNotEmpty()
  address1: string;

  @ApiPropertyOptional({ description: 'Secondary address line', example: '2. OG' })
  @IsString()
  @IsOptional()
  address2?: string;

  @ApiProperty({ description: 'City', example: 'Berlin' })
  @IsString()
  @IsNotEmpty()
  city: string;

  @ApiProperty({ description: 'State/Province', example: 'Berlin' })
  @IsString()
  @IsNotEmpty()
  state: string;

  @ApiProperty({ description: 'Postal code', example: '10115' })
  @IsString()
  @IsNotEmpty()
  zip: string;

  @ApiProperty({ description: 'Country', example: 'Deutschland' })
  @IsString()
  @IsNotEmpty()
  country: string;

  @ApiProperty({ description: 'Latitude', example: 52.52 })
  @IsNumber()
  @IsNotEmpty()
  latitude: number;

  @ApiProperty({ description: 'Longitude', example: 13.405 })
  @IsNumber()
  @IsNotEmpty()
  longitude: number;
}

export class CreateEventTypeDto {
  @ApiProperty({ description: 'Event type title', example: 'Kennenlerngespräch (Intro call)' })
  @IsString()
  @IsNotEmpty()
  title: string;

  @ApiProperty({ description: 'Duration in minutes', example: 30 })
  @IsNumber()
  @Min(1)
  duration_minutes: number;

  @ApiProperty({ description: 'Location type', enum: MeetingSource, example: MeetingSource.ZOOM })
  @IsEnum(MeetingSource)
  @IsNotEmpty()
  source: MeetingSource;

  @ApiPropertyOptional({ description: 'Meeting link (required for video calls)', example: 'https://zoom.us/j/123456789' })
  @IsString()
  @IsUrl()
  @ValidateIf((o) => o.source === MeetingSource.ZOOM || o.source === MeetingSource.GOOGLE_MEET || o.source === MeetingSource.MICROSOFT_TEAMS)
  @IsNotEmpty()
  link?: string;

  @ApiPropertyOptional({ description: 'Location details (required for office meetings)', type: LocationDto })
  @ValidateIf((o) => o.source === MeetingSource.OFFICE_LOCATION)
  @IsNotEmpty()
  location?: LocationDto;

  @ApiPropertyOptional({ description: 'Mark this as the default event type (one per user)', default: false })
  @IsOptional()
  is_default?: boolean;

  @ApiPropertyOptional({ description: 'Rich-text description shown on the booking page' })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiPropertyOptional({ description: 'URL slug (auto-generated from title if omitted)' })
  @IsString()
  @IsOptional()
  slug?: string;

  @ApiPropertyOptional({ description: 'Pipeline ID to assign new leads to' })
  @IsString()
  @IsOptional()
  pipeline_id?: string;

  @ApiPropertyOptional({ description: 'Stage ID within the pipeline' })
  @IsString()
  @IsOptional()
  stage_id?: string;
}

export class UpdateEventTypeDto {
  @ApiPropertyOptional({ description: 'Event type title' })
  @IsString()
  @IsOptional()
  title?: string;

  @ApiPropertyOptional({ description: 'Duration in minutes' })
  @IsNumber()
  @Min(1)
  @IsOptional()
  duration_minutes?: number;

  @ApiPropertyOptional({ description: 'Location type', enum: MeetingSource })
  @IsEnum(MeetingSource)
  @IsOptional()
  source?: MeetingSource;

  @ApiPropertyOptional({ description: 'Meeting link (required for video calls)' })
  @IsString()
  @IsUrl()
  @ValidateIf((o) => o.source && (o.source === MeetingSource.ZOOM || o.source === MeetingSource.GOOGLE_MEET || o.source === MeetingSource.MICROSOFT_TEAMS))
  @IsOptional()
  link?: string;

  @ApiPropertyOptional({ description: 'Location details (required for office meetings)', type: LocationDto })
  @ValidateIf((o) => o.source === MeetingSource.OFFICE_LOCATION)
  @IsOptional()
  location?: LocationDto;

  @ApiPropertyOptional({ description: 'Mark this as the default event type (one per user)' })
  @IsOptional()
  is_default?: boolean;

  @ApiPropertyOptional({ description: 'Rich-text description shown on the booking page' })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiPropertyOptional({ description: 'URL slug' })
  @IsString()
  @IsOptional()
  slug?: string;

  @ApiPropertyOptional({ description: 'Pipeline ID to assign new leads to' })
  @IsString()
  @IsOptional()
  pipeline_id?: string;

  @ApiPropertyOptional({ description: 'Stage ID within the pipeline' })
  @IsString()
  @IsOptional()
  stage_id?: string;
}

export class EventTypeResponse implements IEventType {
  @ApiProperty({ example: 'uuid' })
  id: string;

  @ApiProperty({ example: 'uuid' })
  user_id: string;

  @ApiProperty({ example: 'Kennenlerngespräch (Intro call)' })
  title: string;

  @ApiProperty({ example: 30 })
  duration_minutes: number;

  @ApiProperty({ enum: MeetingSource, example: MeetingSource.PHONE })
  source: MeetingSource;

  @ApiPropertyOptional({ example: 'https://zoom.us/j/123456789' })
  link?: string;

  @ApiPropertyOptional({ example: 'Musterstraße 1' })
  address1?: string;

  @ApiPropertyOptional({ example: '2. OG' })
  address2?: string;

  @ApiPropertyOptional({ example: 'Berlin' })
  city?: string;

  @ApiPropertyOptional({ example: 'Berlin' })
  state?: string;

  @ApiPropertyOptional({ example: '10115' })
  zip?: string;

  @ApiPropertyOptional({ example: 'Deutschland' })
  country?: string;

  @ApiPropertyOptional({ example: 52.52 })
  latitude?: number;

  @ApiPropertyOptional({ example: 13.405 })
  longitude?: number;

  @ApiPropertyOptional({ example: false })
  is_default?: boolean;

  @ApiProperty({ example: '2024-03-21T12:00:00Z' })
  created_at: Date;

  @ApiProperty({ example: '2024-03-21T12:00:00Z' })
  updated_at: Date;

  @ApiPropertyOptional({ example: null })
  deleted_at?: Date;

  @ApiPropertyOptional({ example: 'Details zur Beratung...' })
  description?: string;

  @ApiPropertyOptional({ example: 'kennenlerngespräch' })
  slug?: string;

  @ApiPropertyOptional({ example: 'uuid' })
  pipeline_id?: string;

  @ApiPropertyOptional({ example: 'uuid' })
  stage_id?: string;
}
