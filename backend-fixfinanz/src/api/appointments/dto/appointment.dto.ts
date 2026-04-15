import {
  NotificationCategory,
  AppointmentType,
} from '@api/types/notification.types';
import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsDate,
  IsOptional,
  IsUUID,
  Matches,
  IsEnum,
  IsEmail,
} from 'class-validator';

export enum MeetingSource {
  PHONE = 'Phone',
  ZOOM = 'Zoom',
  GOOGLE_MEET = 'Google Meet',
  MICROSOFT_TEAMS = 'Microsoft Teams',
  OFFICE_LOCATION = 'Office Location',
}

export enum PipelineSource {
  MANUAL = 'Manuell hinzugefügt',
  PUBLIC = 'Öffentliches Profil',
  FORM = 'Formular ( my funnel )',
  FACEBOOK = 'Facebook',
  INSTAGRAM = 'Instagram',
}

export class CreateAppointmentDto {
  @ApiProperty()
  @IsEmail()
  @IsOptional()
  email?: string;

  @ApiProperty()
  @IsUUID()
  @IsOptional()
  customer_id?: string;

  @ApiProperty({ required: false, description: 'ID of the advisor this appointment is booked WITH' })
  @IsUUID()
  @IsOptional()
  advisor_user_id?: string;

  @ApiProperty()
  @IsUUID()
  @IsOptional()
  meeting_id?: string;

  // NEW: Pipeline and Stage handling
  @ApiProperty({ required: false })
  @IsUUID()
  @IsOptional()
  pipeline_id?: string;

  @ApiProperty({ required: false })
  @IsUUID()
  @IsOptional()
  stage_id?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  new_pipeline_name?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  new_stage_name?: string;

  @ApiProperty({ required: false })
  @IsEnum(PipelineSource)
  @IsOptional()
  pipeline_source?: PipelineSource;

  @ApiProperty({
    enum: AppointmentType,
    description: 'The type of appointment',
    default: AppointmentType.VIDEO,
  })
  @IsEnum(AppointmentType)
  type: AppointmentType;

  @ApiProperty()
  @IsDate()
  date: Date;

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
  @IsString()
  @IsOptional()
  title?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({ enum: MeetingSource })
  @IsEnum(MeetingSource)
  source: MeetingSource;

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

  // NEW: Customer information for new contacts
  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  first_name?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  last_name?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  phone?: string;

  @ApiProperty({ required: false, description: 'Duration in minutes (optional; derived if omitted)' })
  @IsOptional()
  appointment_duration?: number;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  company_id?: string;
}

export class UpdateAppointmentDto extends CreateAppointmentDto {
  @ApiProperty({ required: false, description: 'Appointment status (e.g. pending, confirmed, cancelled, completed)' })
  @IsString()
  @IsOptional()
  status?: string;
}
