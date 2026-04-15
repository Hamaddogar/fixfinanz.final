import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseClient, createClient } from '@supabase/supabase-js';
import { UpdateCalendarSettingsDto } from './dto/calendar-settings.dto';
import {
  ICalendarSettings,
  ICalendarSettingsResponse,
  DEFAULT_WEEKLY_SCHEDULE,
} from '@api/types/calendar-settings.types';

@Injectable()
export class CalendarSettingsService {
  private readonly supabase: SupabaseClient;

  constructor(private configService: ConfigService) {
    const supabaseUrl = this.configService.getOrThrow<string>('SUPABASE_URL');
    const supabaseServiceKey =
      this.configService.getOrThrow<string>('SUPABASE_SECRET');
    this.supabase = createClient(supabaseUrl, supabaseServiceKey);
  }

  async getSettings(userId: string): Promise<ICalendarSettings> {
    const { data, error } = await this.supabase
      .from('calendar_settings')
      .select('*')
      .eq('user_id', userId)
      .eq('is_deleted', false)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        // No settings found, create default settings
        return this.createDefaultSettings(userId);
      }
      throw error;
    }
    return data;
  }

  async getUserSettings(userId: string): Promise<ICalendarSettingsResponse> {
    const { data, error } = await this.supabase
      .from('calendar_settings')
      .select('id, user_id, weekly_schedule, use_custom_schedule')
      .eq('user_id', userId)
      .eq('is_deleted', false)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        // No settings found, create default settings
        return this.createDefaultSettings(userId);
      }
      throw error;
    }
    return data;
  }

  private async createDefaultSettings(
    userId: string,
  ): Promise<ICalendarSettings> {
    const defaultSettings: Partial<ICalendarSettings> = {
      user_id: userId,
      consultation_color: '#4285F4',
      online_event_color: '#34A853',
      profile_booking_color: '#FBBC05',
      appointment_duration: 30,
      reminder_email_minutes: 30,
      use_custom_schedule: false, // Use existing column
      weekly_schedule: [
        { weekday: 'Monday', start: '09:00', end: '17:00', is_available: true },
        {
          weekday: 'Tuesday',
          start: '09:00',
          end: '17:00',
          is_available: true,
        },
        {
          weekday: 'Wednesday',
          start: '09:00',
          end: '17:00',
          is_available: true,
        },
        {
          weekday: 'Thursday',
          start: '09:00',
          end: '17:00',
          is_available: true,
        },
        { weekday: 'Friday', start: '09:00', end: '17:00', is_available: true },
        { weekday: 'Saturday', start: null, end: null, is_available: false },
        { weekday: 'Sunday', start: null, end: null, is_available: false },
      ],
      is_deleted: false,
    };

    const { data, error } = await this.supabase
      .from('calendar_settings')
      .insert([defaultSettings])
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async initializeSettings(userId: string): Promise<ICalendarSettings> {
    // If settings already exist, return them (idempotent)
    const { data: existingSettings } = await this.supabase
      .from('calendar_settings')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    if (existingSettings) {
      return existingSettings;
    }

    const defaultSettings = {
      user_id: userId,
      consultation_color: '#FF0000',
      online_event_color: '#00FF00',
      profile_booking_color: '#0000FF',
      appointment_duration: 30,
      reminder_email_minutes: 30,
      use_custom_schedule: false,
      weekly_schedule: DEFAULT_WEEKLY_SCHEDULE,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await this.supabase
      .from('calendar_settings')
      .insert([defaultSettings])
      .select()
      .single();

    if (error) {
      if (error.code === '23505') {
        // Race condition: another request inserted between our check and insert — fetch and return
        const { data: raceSettings } = await this.supabase
          .from('calendar_settings')
          .select('*')
          .eq('user_id', userId)
          .single();
        return raceSettings;
      }
      throw error;
    }

    return data;
  }
  async updateSettings(
    userId: string,
    dto: UpdateCalendarSettingsDto,
  ): Promise<ICalendarSettings> {
    // First verify the settings exist
    await this.getSettings(userId);

    const { data, error } = await this.supabase
      .from('calendar_settings')
      .update(dto)
      .eq('user_id', userId)
      .eq('is_deleted', false)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async deleteSettings(userId: string): Promise<void> {
    // First verify the settings exist
    await this.getSettings(userId);

    const { error } = await this.supabase
      .from('calendar_settings')
      .update({ is_deleted: true })
      .eq('user_id', userId)
      .eq('is_deleted', false);

    if (error) throw error;
  }
}
