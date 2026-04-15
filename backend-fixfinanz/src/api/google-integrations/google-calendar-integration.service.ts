import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseClient, createClient } from '@supabase/supabase-js';
import { google } from 'googleapis';
import { GoogleIntegrationsService } from './google-integrations.service';

@Injectable()
export class GoogleCalendarIntegrationService {
  private readonly supabase: SupabaseClient;

  constructor(
    private readonly configService: ConfigService,
    private readonly integrations: GoogleIntegrationsService,
  ) {
    const supabaseUrl = this.configService.getOrThrow<string>('SUPABASE_URL');
    const supabaseServiceKey =
      this.configService.getOrThrow<string>('SUPABASE_SECRET');
    this.supabase = createClient(supabaseUrl, supabaseServiceKey);
  }

  async listCalendars(userId: string) {
    const auth = await this.integrations.getAuthorizedClient(userId);
    const cal = google.calendar({ version: 'v3', auth });

    const resp = await cal.calendarList.list({ maxResults: 250 });
    const items = resp.data.items || [];

    return {
      calendars: items.map((c) => ({
        id: c.id,
        summary: c.summary,
        primary: c.primary || false,
        accessRole: c.accessRole,
        timeZone: c.timeZone,
      })),
    };
  }

  async selectCalendar(userId: string, calendarId: string) {
    if (!calendarId) {
      throw new BadRequestException('Missing calendar_id');
    }

    // Ensure settings exist
    const { data: existing, error: fetchError } = await this.supabase
      .from('calendar_settings')
      .select('id')
      .eq('user_id', userId)
      .maybeSingle();

    if (fetchError) {
      throw new InternalServerErrorException(
        `Failed to load calendar settings: ${fetchError.message}`,
      );
    }

    if (!existing) {
      const { error: insertError } = await this.supabase
        .from('calendar_settings')
        .insert({
          user_id: userId,
          google_calendar_connected: true,
          google_calendar_selected_id: calendarId,
          google_calendar_id: calendarId,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          is_deleted: false,
        });

      if (insertError) {
        throw new InternalServerErrorException(
          `Failed to create calendar settings: ${insertError.message}`,
        );
      }

      return { selected: true };
    }

    const { error: updateError } = await this.supabase
      .from('calendar_settings')
      .update({
        google_calendar_connected: true,
        google_calendar_selected_id: calendarId,
        google_calendar_id: calendarId,
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', userId);

    if (updateError) {
      throw new InternalServerErrorException(
        `Failed to update calendar settings: ${updateError.message}`,
      );
    }

    return { selected: true };
  }

  async disconnectCalendar(userId: string) {
    const { error } = await this.supabase
      .from('calendar_settings')
      .update({
        google_calendar_connected: false,
        google_calendar_selected_id: null,
        google_calendar_id: null,
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', userId);

    if (error) {
      throw new InternalServerErrorException(
        `Failed to disconnect calendar: ${error.message}`,
      );
    }

    return { disconnected: true };
  }
}
