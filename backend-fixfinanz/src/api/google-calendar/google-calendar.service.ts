import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseClient, createClient } from '@supabase/supabase-js';
import { google } from 'googleapis';
import { GoogleIntegrationsService } from '@api/google-integrations/google-integrations.service';

@Injectable()
export class GoogleCalendarService {
  private readonly logger = new Logger(GoogleCalendarService.name);
  private readonly supabase: SupabaseClient;

  constructor(
    private configService: ConfigService,
    private readonly integrations: GoogleIntegrationsService,
  ) {
    const supabaseUrl = this.configService.getOrThrow<string>('SUPABASE_URL');
    const supabaseServiceKey =
      this.configService.getOrThrow<string>('SUPABASE_SECRET');
    this.supabase = createClient(supabaseUrl, supabaseServiceKey);
  }

  public async getUserCalendarId(userId: string): Promise<string | null> {
    const { data } = await this.supabase
      .from('calendar_settings')
      .select('google_calendar_connected, google_calendar_selected_id, google_calendar_id')
      .eq('user_id', userId)
      .maybeSingle();

    const connected = Boolean(data?.google_calendar_connected);
    const id = data?.google_calendar_selected_id || data?.google_calendar_id || null;
    if (!connected || !id) return null;
    return String(id);
  }

  private buildEvent(appointmentDetails: any, timeZone: string) {
    const startDateTime = this.formatDateTime(
      appointmentDetails.date,
      appointmentDetails.startTime,
    );
    const endDateTime = this.formatDateTime(
      appointmentDetails.date,
      appointmentDetails.endTime,
    );

    const customerName =
      appointmentDetails.customerName ||
      appointmentDetails.customer_name ||
      'Customer';
    
    const advisorEmail = appointmentDetails.advisorEmail || '';
    const customerEmail = appointmentDetails.customerEmail || '';
    const appointmentType = appointmentDetails.type || 'video';

    // Build title: "Erstgespräch - Vorname Nachname"
    const eventTitle = `Erstgespräch - ${customerName}`;

    // Build description with customer details
    const description = this.buildEventDescription(appointmentDetails);

    return {
      summary: eventTitle,
      description: description,
      start: {
        dateTime: startDateTime,
        timeZone,
      },
      end: {
        dateTime: endDateTime,
        timeZone,
      },
      organizer: advisorEmail ? {
        email: advisorEmail,
        displayName: appointmentDetails.advisorName || 'Advisor',
      } : undefined,
      attendees: customerEmail ? [
        {
          email: customerEmail,
          displayName: customerName,
          responseStatus: 'needsAction',
        }
      ] : undefined,
      reminders: {
        useDefault: false,
        overrides: [
          {
            method: 'email',
            minutes: 30,
          },
          {
            method: 'popup',
            minutes: 30,
          },
        ],
      },
      location: appointmentType === 'phone' 
        ? 'Telefonat - Link wird per E-Mail versendet'
        : undefined,
      extendedProperties: {
        private: {
          appointmentId: appointmentDetails.appointmentId || '',
          customerId: appointmentDetails.customerId || customerEmail,
          customerName: customerName,
          customerPhone: appointmentDetails.customerPhone || '',
          type: appointmentType,
          source: 'regular_appointment',
        },
      },
    };
  }

  private buildEventDescription(appointmentDetails: any): string {
    const lines: string[] = [];

    /*if (appointmentDetails.type) {
      const typeLabel = appointmentDetails.type === 'video' ? 'Videoanruf' : 'Telefonat';
      lines.push(`Termin-Typ: ${typeLabel}`);
    }*/

    lines.push('--- Kundendaten ---');
    const customerName =
      appointmentDetails.customerName ||
      appointmentDetails.customer_name ||
      'Customer';
    lines.push(`Name: ${customerName}`);
    
    if (appointmentDetails.customerEmail || appointmentDetails.email) {
      lines.push(`Email: ${appointmentDetails.customerEmail || appointmentDetails.email}`);
    }

    if (appointmentDetails.customerPhone) {
      lines.push(`Telefon: ${appointmentDetails.customerPhone}`);
    }

    if (appointmentDetails.notes || appointmentDetails.description) {
      lines.push('--- Notizen ---');
      lines.push(appointmentDetails.notes || appointmentDetails.description);
    }

    return lines.join('\n');
  }

  async createCalendarEvent(userId: string, appointmentDetails: any): Promise<void> {
    try {
      const calendarId = await this.getUserCalendarId(userId);
      if (!calendarId) {
        return;
      }

      const auth = await this.integrations.getAuthorizedClient(userId);
      const cal = google.calendar({ version: 'v3', auth });

      const timeZone = 'Europe/Berlin';
      const event = this.buildEvent(appointmentDetails, timeZone);

      const response = await cal.events.insert({
        calendarId,
        requestBody: event,
        sendUpdates: 'all',
      });

      const eventId = response.data.id || null;
      const htmlLink = response.data.htmlLink || null;

      if (appointmentDetails?.appointmentId && eventId) {
        const { error } = await this.supabase
          .from('appointments')
          .update({
            google_calendar_event_id: eventId,
            google_calendar_event_link: htmlLink,
            updated_at: new Date().toISOString(),
          })
          .eq('id', appointmentDetails.appointmentId);
          
        if (error) {
          this.logger.warn(`Failed to update appointment with Google event ID: ${error.message}`);
        }
      }
    } catch (e: any) {
      this.logger.warn(
        `createCalendarEvent failed for user ${userId}: ${e?.message || String(e)}`,
      );
    }
  }

  async updateCalendarEvent(userId: string, appointmentId: string, appointmentDetails: any): Promise<void> {
    try {
      const calendarId = await this.getUserCalendarId(userId);
      if (!calendarId) return;

      const { data: appt } = await this.supabase
        .from('appointments')
        .select('google_calendar_event_id')
        .eq('id', appointmentId)
        .maybeSingle();

      const existingEventId = appt?.google_calendar_event_id || null;

      const auth = await this.integrations.getAuthorizedClient(userId);
      const cal = google.calendar({ version: 'v3', auth });

      const timeZone = 'Europe/Berlin';
      const event = this.buildEvent(appointmentDetails, timeZone);

      if (!existingEventId) {
        await this.createCalendarEvent(userId, { ...appointmentDetails, appointmentId });
        return;
      }

      await cal.events.patch({
        calendarId,
        eventId: String(existingEventId),
        requestBody: event,
        sendUpdates: 'all',
      });
    } catch (e: any) {
      this.logger.warn(
        `updateCalendarEvent failed for appointment ${appointmentId}: ${e?.message || String(e)}`,
      );
    }
  }

  async deleteCalendarEvent(userId: string, appointmentId: string): Promise<void> {
    try {
      const calendarId = await this.getUserCalendarId(userId);
      if (!calendarId) return;

      const { data: appt } = await this.supabase
        .from('appointments')
        .select('google_calendar_event_id')
        .eq('id', appointmentId)
        .maybeSingle();

      const eventId = appt?.google_calendar_event_id || null;
      if (!eventId) return;

      const auth = await this.integrations.getAuthorizedClient(userId);
      const cal = google.calendar({ version: 'v3', auth });

      await cal.events.delete({
        calendarId,
        eventId: String(eventId),
        sendUpdates: 'all',
      });

      await this.supabase
        .from('appointments')
        .update({
          google_calendar_event_id: null,
          google_calendar_event_link: null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', appointmentId);
    } catch (e: any) {
      this.logger.warn(
        `deleteCalendarEvent failed for appointment ${appointmentId}: ${e?.message || String(e)}`,
      );
    }
  }

  async fetchEvents(userId: string, startDate: string, endDate: string) {
    try {
      const calendarId = await this.getUserCalendarId(userId);
      if (!calendarId) {
        return { events: [], connected: false };
      }

      const auth = await this.integrations.getAuthorizedClient(userId);
      const cal = google.calendar({ version: 'v3', auth });

      const timeMin = new Date(startDate).toISOString();
      const timeMax = new Date(endDate).toISOString();

      const response = await cal.events.list({
        calendarId,
        timeMin,
        timeMax,
        singleEvents: true,
        orderBy: 'startTime',
        maxResults: 2500,
      });

      const events = (response.data.items || []).map((event) => ({
        id: event.id,
        summary: event.summary || 'Kein Titel',
        description: event.description || null,
        start: event.start?.dateTime || event.start?.date || null,
        end: event.end?.dateTime || event.end?.date || null,
        htmlLink: event.htmlLink || null,
        status: event.status || 'confirmed',
        isAllDay: !event.start?.dateTime,
        organizer: event.organizer?.email || null,
        attendees: (event.attendees || []).map((a) => ({
          email: a.email,
          responseStatus: a.responseStatus,
        })),
      }));

      return {
        events,
        connected: true,
        calendarId,
      };
    } catch (e: any) {
      this.logger.warn(
        `fetchEvents failed for user ${userId}: ${e?.message || String(e)}`,
      );
      return { events: [], connected: false, error: e?.message || String(e) };
    }
  }

  async getAppointmentsForDate(userId: string, date: string) {
    try {
      // Parse the date and create start/end of day
      const targetDate = new Date(date);
      const startOfDay = new Date(targetDate);
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(targetDate);
      endOfDay.setHours(23, 59, 59, 999);

      const startDateStr = startOfDay.toISOString().split('T')[0];
      const endDateStr = endOfDay.toISOString().split('T')[0];

      // Fetch FixFinanz appointments
      const { data: fixfinanzAppts, error } = await this.supabase
        .from('appointments')
        .select('id, date, start_time, end_time, type, description, status, customer_id')
        .eq('created_by', userId)
        .gte('date', startDateStr)
        .lte('date', endDateStr)
        .order('start_time', { ascending: true });

      if (error) {
        this.logger.error(`Failed to fetch FixFinanz appointments: ${error.message}`);
      }

      const fixfinanzAppointments = (fixfinanzAppts || []).map((appt) => ({
        id: appt.id,
        title: `${appt.type || 'Termin'}`,
        start: `${appt.date}T${appt.start_time}`,
        end: `${appt.date}T${appt.end_time}`,
        source: 'fixfinanz',
        status: appt.status || 'scheduled',
        description: appt.description,
        type: appt.type,
        customerId: appt.customer_id,
      }));

      // Fetch Google Calendar events
      const googleResult = await this.fetchEvents(userId, startDateStr, endDateStr);
      const googleAppointments = (googleResult.events || [])
        .filter((event: any) => event.status !== 'cancelled')
        .map((event: any) => ({
          id: event.id,
          title: event.summary,
          start: event.start,
          end: event.end,
          source: 'google',
          status: event.status,
          description: event.description,
          isAllDay: event.isAllDay,
          htmlLink: event.htmlLink,
        }));

      // Merge and sort by start time
      const allAppointments = [...fixfinanzAppointments, ...googleAppointments].sort((a, b) => {
        const timeA = new Date(a.start || 0).getTime();
        const timeB = new Date(b.start || 0).getTime();
        return timeA - timeB;
      });

      return {
        date: startDateStr,
        total: allAppointments.length,
        fixfinanzCount: fixfinanzAppointments.length,
        googleCount: googleAppointments.length,
        googleConnected: googleResult.connected,
        appointments: allAppointments,
      };
    } catch (e: any) {
      this.logger.error(
        `getAppointmentsForDate failed for user ${userId}, date ${date}: ${e?.message || String(e)}`,
      );
      return {
        date,
        total: 0,
        fixfinanzCount: 0,
        googleCount: 0,
        googleConnected: false,
        appointments: [],
        error: e?.message || String(e),
      };
    }
  }

  /**
   * Get public calendar availability (for booking pages)
   * Returns only booked time slots WITHOUT event details, titles, or attendee info
   * Used for public advisor booking pages to show availability
   */
  async getPublicCalendarAvailability(
    userId: string,
    startDate: string,
    endDate: string,
  ): Promise<{ bookedSlots: Array<{ date: string; startTime: string; endTime: string }> }> {
    try {
      // Fetch FixFinanz appointments (no details, just time slots)
      const { data: fixfinanzAppts, error: apptError } = await this.supabase
        .from('appointments')
        .select('date, start_time, end_time')
        .eq('created_by', userId)
        .gte('date', startDate)
        .lte('date', endDate)
        .neq('status', 'cancelled')
        .order('date', { ascending: true })
        .order('start_time', { ascending: true });

      if (apptError) {
        this.logger.warn(
          `Failed to fetch FixFinanz appointments for availability: ${apptError.message}`,
        );
      }

      // Fetch Google Calendar events (no details, just time slots)
      const calendarId = await this.getUserCalendarId(userId);
      let googleSlots: Array<{ date: string; startTime: string; endTime: string }> = [];

      if (calendarId) {
        try {
          const auth = await this.integrations.getAuthorizedClient(userId);
          const cal = google.calendar({ version: 'v3', auth });

          const timeMin = new Date(startDate).toISOString();
          const timeMax = new Date(endDate).toISOString();

          const response = await cal.events.list({
            calendarId,
            timeMin,
            timeMax,
            singleEvents: true,
            showDeleted: false,
          });

          googleSlots = (response.data.items || [])
            .filter((event: any) => event.status !== 'cancelled')
            .map((event: any) => {
              const eventStart = event.start?.dateTime || event.start?.date;
              const eventEnd = event.end?.dateTime || event.end?.date;
              if (!eventStart || !eventEnd) return null;

              const startDateStr = eventStart.split('T')[0];
              const startTime = eventStart.includes('T')
                ? eventStart.split('T')[1].slice(0, 5)
                : '00:00';
              const endTime = eventEnd.includes('T')
                ? eventEnd.split('T')[1].slice(0, 5)
                : '23:59';

              return {
                date: startDateStr,
                startTime,
                endTime,
              };
            })
            .filter((slot: any): slot is { date: string; startTime: string; endTime: string } => slot !== null);
        } catch (error: any) {
          this.logger.warn(
            `Failed to fetch Google Calendar slots: ${error?.message || String(error)}`,
          );
        }
      }

      // Combine slots from both sources
      const fixfinanzSlots = (fixfinanzAppts || []).map((appt) => ({
        date: appt.date,
        startTime: appt.start_time.slice(0, 5),
        endTime: appt.end_time.slice(0, 5),
      }));

      const allSlots = [...fixfinanzSlots, ...googleSlots];

      return { bookedSlots: allSlots };
    } catch (error: any) {
      this.logger.error(
        `getPublicCalendarAvailability failed: ${error?.message || String(error)}`,
      );
      return { bookedSlots: [] };
    }
  }

  private formatDateTime(date: string, time: string): string {
    // Support both ISO date (YYYY-MM-DD) and legacy locale dates.
    const d = String(date || '').trim();

    // If already ISO-like
    if (/^\d{4}-\d{2}-\d{2}$/.test(d)) {
      const formattedTime = String(time || '')
        .split(':')
        .map((n) => n.padStart(2, '0'))
        .slice(0, 3)
        .join(':');
      return `${d}T${formattedTime}`;
    }

    // Fallback: Parse date as MM/DD/YYYY
    const [month, day, year] = d
      .split('/')
      .map((num) => String(num).padStart(2, '0'));

    const formattedTime = String(time || '')
      .split(':')
      .map((num) => String(num).padStart(2, '0'))
      .slice(0, 3)
      .join(':');

    return `${year}-${month}-${day}T${formattedTime}`;
  }
}
