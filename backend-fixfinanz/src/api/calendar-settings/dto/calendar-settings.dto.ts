import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsString,
  IsNumber,
  IsOptional,
  IsArray,
  ValidateNested,
  IsBoolean,
  Min,
  Max,
  Matches,
  IsHexColor,
} from 'class-validator';
import { IWeeklySchedule } from '@api/types/calendar-settings.types';

export class WeeklyScheduleDto implements IWeeklySchedule {
  @ApiProperty({ example: 'Monday' })
  @IsString()
  weekday: string;

  @ApiProperty({ example: '09:00' })
  @IsString()
  @Matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, {
    message: 'Time must be in format HH:mm (24-hour)',
  })
  start: string;

  @ApiProperty({ example: '17:00' })
  @IsString()
  @Matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, {
    message: 'Time must be in format HH:mm (24-hour)',
  })
  end: string;

  @ApiProperty({ example: true })
  @IsBoolean()
  is_available: boolean;
}

export class UpdateCalendarSettingsDto {
  @ApiPropertyOptional({ example: '#FF0000' })
  @IsOptional()
  @IsHexColor()
  consultation_color?: string;

  @ApiPropertyOptional({ example: '#00FF00' })
  @IsOptional()
  @IsHexColor()
  online_event_color?: string;

  @ApiPropertyOptional({ example: '#0000FF' })
  @IsOptional()
  @IsHexColor()
  profile_booking_color?: string;

  @ApiPropertyOptional({ example: 30, minimum: 15, maximum: 120 })
  @IsOptional()
  @IsNumber()
  @Min(15)
  @Max(120)
  appointment_duration?: number;

  @ApiPropertyOptional({ example: 30, minimum: 0, maximum: 1440 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1440)
  reminder_email_minutes?: number;

  @ApiPropertyOptional({
    example: 'google_calendar_id@group.calendar.google.com',
  })
  @IsOptional()
  @IsString()
  google_calendar_id?: string;

  @ApiPropertyOptional({ type: [WeeklyScheduleDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => WeeklyScheduleDto)
  weekly_schedule?: WeeklyScheduleDto[];

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  use_custom_schedule?: boolean;
}

export class CalendarSettingsResponse {
  @ApiProperty({ example: 'uuid' })
  id: string;

  @ApiProperty({ example: 'uuid' })
  user_id: string;

  @ApiProperty({ example: '#FF0000' })
  consultation_color: string;

  @ApiProperty({ example: '#00FF00' })
  online_event_color: string;

  @ApiProperty({ example: '#0000FF' })
  profile_booking_color: string;

  @ApiProperty({ example: 30 })
  appointment_duration: number;

  @ApiProperty({ example: 30 })
  reminder_email_minutes: number;

  @ApiPropertyOptional({
    example: 'google_calendar_id@group.calendar.google.com',
  })
  google_calendar_id?: string;

  @ApiProperty({ type: [WeeklyScheduleDto] })
  weekly_schedule: WeeklyScheduleDto[];

  @ApiProperty({ example: false })
  use_custom_schedule: boolean;

  @ApiProperty({ example: '2024-03-21T12:00:00Z' })
  created_at: Date;

  @ApiProperty({ example: '2024-03-21T12:00:00Z' })
  updated_at: Date;
}