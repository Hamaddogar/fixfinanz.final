import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsEmail,
  IsUUID,
  IsOptional,
  IsNotEmpty,
  Matches,
  IsBoolean,
  IsNumber,
} from 'class-validator';

export class CreatePublicAppointmentDto {
  @ApiProperty()
  @IsString()
  first_name: string;

  @ApiProperty()
  @IsString()
  last_name: string;

  @ApiProperty()
  @IsEmail()
  email: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  phone: string;

  @ApiProperty()
  @IsUUID()
  advisor_id: string;

  @ApiProperty({ required: false })
  @IsUUID()
  @IsOptional()
  advisor_user_id?: string;

  @ApiProperty()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'Date must be in YYYY-MM-DD format',
  })
  date: string;

  @ApiProperty()
  @IsString()
  @Matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, {
    message: 'Invalid time format. Use HH:MM',
  })
  start_time: string;

  @ApiProperty()
  @IsString()
  @Matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, {
    message: 'Invalid time format. Use HH:MM',
  })
  end_time: string;

  @ApiProperty({ required: false })
  @IsNumber()
  @IsOptional()
  appointment_duration?: number;

  @ApiProperty({ required: false })
  @IsBoolean()
  @IsOptional()
  sync_to_google_calendar?: boolean;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  calendar_event_title?: string;

  @ApiProperty({ required: false })
  @IsUUID()
  @IsOptional()
  meeting_id?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  title?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  message?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  type?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  source?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  link?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  address1?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  address2?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  state?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  city?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  country?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  zip?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  longitude?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  latitude?: string;
}