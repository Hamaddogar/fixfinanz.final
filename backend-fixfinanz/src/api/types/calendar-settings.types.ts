import { ApiProperty } from '@nestjs/swagger';

export interface IWeeklySchedule {
  weekday: string;
  start: string | null;
  end: string | null;
  is_available: boolean;
}

export interface ICalendarSettings {
  id: string;
  user_id: string;
  consultation_color: string;
  online_event_color: string;
  profile_booking_color: string;
  appointment_duration: number;
  reminder_email_minutes: number;
  google_calendar_id?: string;
  weekly_schedule: IWeeklySchedule[];
  use_custom_schedule: boolean;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
}

export interface ICalendarSettingsResponse {
  id: string;
  user_id: string;
  weekly_schedule: IWeeklySchedule[];
  use_custom_schedule: boolean;
}

export class CalendarSettingsResponse implements ICalendarSettings {
  @ApiProperty()
  id: string;

  @ApiProperty()
  user_id: string;

  @ApiProperty()
  consultation_color: string;

  @ApiProperty()
  online_event_color: string;

  @ApiProperty()
  profile_booking_color: string;

  @ApiProperty()
  appointment_duration: number;

  @ApiProperty()
  reminder_email_minutes: number;

  @ApiProperty({ required: false })
  google_calendar_id?: string;

  @ApiProperty({ type: [Object] })
  weekly_schedule: IWeeklySchedule[];

  @ApiProperty({ example: false })
  use_custom_schedule: boolean;

  @ApiProperty()
  is_deleted: boolean;

  @ApiProperty()
  created_at: string;

  @ApiProperty()
  updated_at: string;
}

export const DEFAULT_WEEKLY_SCHEDULE: IWeeklySchedule[] = [
  { weekday: 'Monday', start: '00:00', end: '23:45', is_available: true },
  { weekday: 'Tuesday', start: '00:00', end: '23:45', is_available: true },
  { weekday: 'Wednesday', start: '00:00', end: '23:45', is_available: true },
  { weekday: 'Thursday', start: '00:00', end: '23:45', is_available: true },
  { weekday: 'Friday', start: '00:00', end: '23:45', is_available: true },
  { weekday: 'Saturday', start: '00:00', end: '23:45', is_available: false },
  { weekday: 'Sunday', start: '00:00', end: '23:45', is_available: false },
];
