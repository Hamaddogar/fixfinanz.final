import { MeetingSource } from '@api/appointments/dto/appointment.dto';

export interface IEventType {
  id: string;
  user_id: string;
  title: string;
  duration_minutes: number;
  source: MeetingSource;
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
  is_default?: boolean;
  is_deleted?: boolean;
  // Extended fields
  description?: string;
  slug?: string;
  pipeline_id?: string;
  stage_id?: string;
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
