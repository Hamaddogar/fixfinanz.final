import { MeetingSource } from '@api/appointments/dto/appointment.dto';

export interface IMeeting {
  id: string;
  user_id: string;
  source: MeetingSource;
  title: string;
  link?: string;
  // Location details for office meetings
  address1?: string;
  address2?: string;
  city?: string;
  state?: string;
  zip?: string;
  country?: string;
  latitude?: number;
  longitude?: number;
  created_at: Date;
  updated_at: Date;
  deleted_at?: Date;
}

export interface ILocation {
  address1: string;
  address2?: string;
  city: string;
  state: string;
  zip: string;
  country: string;
  latitude: number;
  longitude: number;
}
