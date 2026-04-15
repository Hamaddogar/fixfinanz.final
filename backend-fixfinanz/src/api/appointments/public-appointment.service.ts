import {
  Injectable,
  NotFoundException,
  BadRequestException,
  InternalServerErrorException,
  Logger,
  forwardRef,
  Inject,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseClient, createClient } from '@supabase/supabase-js';
import { CreatePublicAppointmentDto } from './dto/public-appointment.dto';
import { v4 as uuidv4 } from 'uuid';
import { LegalDocumentsService } from '../legal-documents/legal-documents.service';
import { LegalDocumentType } from '@api/types/legal-document.types';
import { GoogleCalendarService } from '../google-calendar/google-calendar.service';
import { GoogleIntegrationsService } from '../google-integrations/google-integrations.service';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class PublicAppointmentService {
  private readonly supabase: SupabaseClient;
  private readonly logger = new Logger(PublicAppointmentService.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly legalDocumentsService: LegalDocumentsService,
    private readonly googleCalendarService: GoogleCalendarService,
    @Inject(forwardRef(() => GoogleIntegrationsService))
    private readonly googleIntegrationsService: GoogleIntegrationsService,
    private readonly notificationsService: NotificationsService,
  ) {
    const supabaseUrl = this.configService.getOrThrow<string>('SUPABASE_URL');
    const supabaseServiceKey = this.configService.getOrThrow<string>('SUPABASE_SECRET');
    this.supabase = createClient(supabaseUrl, supabaseServiceKey);
  }

  
  /**
   * Register a new user in the system
   */
  private async registerNewUser(dto: CreatePublicAppointmentDto): Promise<string> {
    try {
      const tempPassword = this.generateTempPassword();
      
      const { data: authData, error: authError } = await this.supabase.auth.admin.createUser({
        email: dto.email,
        password: tempPassword,
        email_confirm: true,
        user_metadata: {
          first_name: dto.first_name,
          last_name: dto.last_name,
          phone: dto.phone,
          registered_from: 'appointment_booking',
        },
      });

      if (authError) {
        throw new BadRequestException(`Failed to register user: ${authError.message}`);
      }

      const userId = authData.user.id;

      // Create user profile
      const { error: userError } = await this.supabase
        .from('users')
        .insert({
          id: userId,
          // email: dto.email,
          first_name: dto.first_name,
          last_name: dto.last_name,
          // phone: dto.phone,
          // role: 'user',
          is_active: true,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        });
      

      if (userError) {
        // Cleanup: delete auth user if profile creation fails
        await this.supabase.auth.admin.deleteUser(userId);
        throw new BadRequestException('Failed to create user profile');
      }

      // TODO: Send welcome email with temp password
      // await this.emailService.sendWelcomeEmail(dto.email, tempPassword);

      return userId;

    } catch (error) {
      throw error;
    }
  }

  /**
   * Create appointment record in database
   */
async createPublicAppointment(dto: CreatePublicAppointmentDto) {
  try {
    // 1. Look up advisor by advisors.id (preferred) or advisors.user_id (backward-compatible)
    const { data: advisor } = await this.supabase
      .from('advisors')
      .select('id, user_id, is_visible')
      .or(`id.eq.${dto.advisor_id},user_id.eq.${dto.advisor_id}`)
      .maybeSingle();

    if (!advisor) {
      throw new BadRequestException(`Advisor not found with ID: ${dto.advisor_id}`);
    }

    const advisorUserId = advisor.user_id;

    // 2. Get advisor user details
    const { data: advisorUser } = await this.supabase
      .from('users')
      .select('id, email, first_name, last_name')
      .eq('id', advisorUserId)
      .maybeSingle();

    if (!advisorUser) {
      throw new BadRequestException('Advisor user not found');
    }

    // Prevent self-appointment
    if (advisorUser.email === dto.email) {
      return {
        success: false,
        message: 'You cannot book an appointment with yourself.',
      };
    }

    // Prevent double-booking: reject if the slot is already taken
    await this.checkPublicSlotAvailability(advisorUserId, dto.date, dto.start_time, dto.end_time);

    // 1. Check if the user already exists
    const { data: existingUser } = await this.supabase
      .from('users')
      .select('*')
      .eq('email', dto.email)
      .single();

    let userId: string;
    let isNewUser = false;

    if (existingUser) {
      userId = existingUser.id;
    } else {
      // 2. Register new user
      const tempPassword = this.generateTempPassword();

      const { data: authData, error: authError } = await this.supabase.auth.admin.createUser({
        email: dto.email,
        password: tempPassword,
        email_confirm: true,
        user_metadata: {
          first_name: dto.first_name,
          last_name: dto.last_name,
          phone: dto.phone,
          registered_from: 'appointment_booking',
        },
      });

      if (authError) throw new BadRequestException('Failed to register user');

      userId = authData.user.id;

      const { error: userError } = await this.supabase
        .from('users')
        .insert({
          id: userId,
          email: dto.email,
          first_name: dto.first_name,
          last_name: dto.last_name,
          phone: dto.phone,
          lead_email: dto.email,
          lead_phone: dto.phone,
          // role: 'user',
          is_active: true,
        });

      if (userError) {
        await this.supabase.auth.admin.deleteUser(userId);
        throw new BadRequestException('Failed to create user profile');
      }

      isNewUser = true;

      // Record that the guest user accepted the privacy policy during booking
      try {
        const consentTypes: LegalDocumentType[] = ['privacy_policy'];
        await this.legalDocumentsService.recordUserConsents({
          userId,
          types: consentTypes,
          ipAddress: null,
          userAgent: null,
        });
      } catch (consentError) {
        // Consent recording failed - continue anyway
      }
    }

    // 3. Resolve event type for public bookings:
    //    - if the client provided meeting_id, use it
    //    - otherwise use the advisor's default event type (30 min phone)
    let resolvedMeetingId: string | null = (dto as any).meeting_id || null;
    let resolvedEventType: any = null;

    if (!resolvedMeetingId) {
      const { data: defaultEventType } = await this.supabase
        .from('event_types')
        .select('*')
        .eq('user_id', advisorUserId)
        .eq('is_default', true)
        .eq('is_deleted', false)
        .maybeSingle();

      if (defaultEventType?.id) {
        resolvedMeetingId = defaultEventType.id;
        resolvedEventType = defaultEventType;
      }
    }

    if (resolvedMeetingId && !resolvedEventType) {
      const { data: selectedEventType } = await this.supabase
        .from('event_types')
        .select('*')
        .eq('id', resolvedMeetingId)
        .eq('is_deleted', false)
        .maybeSingle();
      resolvedEventType = selectedEventType;
    }

    // 4. Determine which pipeline/stage to use:
    //    Priority: event type's configured pipeline > profile pipeline (auto-created)
    let pipelineId: string;
    let stageId: string;

    if (resolvedEventType?.pipeline_id && resolvedEventType?.stage_id) {
      pipelineId = resolvedEventType.pipeline_id;
      stageId = resolvedEventType.stage_id;
    } else {
      const { pipeline, stage } = await this.getOrCreateProfilePipeline(advisorUserId);
      pipelineId = pipeline.id;
      stageId = stage.id;
    }

    // 5. Add customer to pipeline
    await this.addCustomerToPipeline(userId, advisorUserId, pipelineId, stageId);

    // 6. Create appointment with customer and sync details
    const appointmentDuration = dto.appointment_duration || 
      this.calculateDurationInMinutes(dto.start_time, dto.end_time);
    const bookingCustomerName =
      `${dto.first_name || ''} ${dto.last_name || ''}`.trim() ||
      dto.email ||
      'Kunde';
    
    // Build description with customer info (until schema is migrated)
    const customerInfo = `Customer: ${dto.first_name} ${dto.last_name}\nEmail: ${dto.email}\nPhone: ${dto.phone}`;

    const appointmentData: any = {
      customer_id: userId,
      date: dto.date,
      start_time: dto.start_time,
      end_time: dto.end_time,
      title: `Termin mit ${bookingCustomerName}`,
      description: dto.description ? `${dto.description}\n\n${customerInfo}` : customerInfo,
      // Prefer the event type's duration/type if present
      type: dto.type || (resolvedEventType?.source === 'Phone' ? 'telephone' : 'video'),
      status: 'scheduled',
      created_by: advisorUserId,
      pipeline_id: pipelineId,
      is_deleted: false,
      meeting_id: resolvedMeetingId,
      appointment_duration:
        (dto as any).appointment_duration ?? resolvedEventType?.duration_minutes ?? appointmentDuration,
      source: resolvedEventType?.source ?? (dto as any).source ?? null,
      link: resolvedEventType?.link ?? (dto as any).link ?? null,
      address1: resolvedEventType?.address1 ?? (dto as any).address1 ?? null,
      address2: resolvedEventType?.address2 ?? (dto as any).address2 ?? null,
      city: resolvedEventType?.city ?? (dto as any).city ?? null,
      state: resolvedEventType?.state ?? (dto as any).state ?? null,
      zip: resolvedEventType?.zip ?? (dto as any).zip ?? null,
      country: resolvedEventType?.country ?? (dto as any).country ?? null,
      latitude: resolvedEventType?.latitude ?? (dto as any).latitude ?? null,
      longitude: resolvedEventType?.longitude ?? (dto as any).longitude ?? null,
    };

    const { data: appointment, error: appointmentError } = await this.supabase
      .from('appointments')
      .insert(appointmentData)
      .select()
      .single();

    if (appointmentError) {
      throw new BadRequestException(
        `Termin konnte nicht erstellt werden: ${appointmentError.message}`,
      );
    }

    // 6. Get customer data
    const { data: customer } = await this.supabase
      .from('users')
      .select('id, first_name, last_name, email, phone')
      .eq('id', userId)
      .single();

    // 6b. Send confirmation email if the event type has this notification enabled (best-effort)
    try {
      if (resolvedEventType?.id) {
        await this.notificationsService.sendPublicBookingConfirmation({
          advisorUserId,
          eventTypeId: resolvedEventType.id,
          customerEmail: dto.email,
          customerName: bookingCustomerName,
          advisorName: `${advisorUser.first_name || ''} ${advisorUser.last_name || ''}`.trim(),
          date: dto.date,
          startTime: dto.start_time,
          endTime: dto.end_time,
          eventTypeTitle: resolvedEventType.title || 'Termin',
          source: resolvedEventType.source || null,
        });
      }
    } catch (notifError) {
      this.logger.warn(`Confirmation email failed (non-blocking): ${notifError?.message}`);
    }

    // 6c. Notify the advisor that a new booking was made (best-effort)
    try {
      if (resolvedEventType?.id && advisorUser?.email) {
        await this.notificationsService.sendPublicBookingAdvisorNotification({
          advisorUserId,
          advisorEmail: advisorUser.email,
          advisorName: `${advisorUser.first_name || ''} ${advisorUser.last_name || ''}`.trim(),
          eventTypeId: resolvedEventType.id,
          customerName: bookingCustomerName,
          customerEmail: dto.email,
          customerPhone: dto.phone || '',
          date: dto.date,
          startTime: dto.start_time,
          endTime: dto.end_time,
          eventTypeTitle: resolvedEventType.title || 'Termin',
        });
      }
    } catch (notifError) {
      this.logger.warn(`Advisor notification failed (non-blocking): ${notifError?.message}`);
    }

    // 7. Attempt Google Calendar sync
    let googleCalendarEvent: any = null;
    let syncError: string | null = null;
    let syncStatus: 'pending' | 'synced' | 'not_connected' | 'partial' | 'failed' = 'pending';
    const syncResults: Array<{ user: string; status: string; event_id?: string; error?: string }> = [];

    if (dto.sync_to_google_calendar !== false) {
      try {
        // Use the same source of truth as the rest of the system
        // (and be backward-compatible with older calendar_settings rows).
        const advisorCalendarId = await this.googleCalendarService.getUserCalendarId(advisorUserId);
        const customerCalendarId = await this.googleCalendarService.getUserCalendarId(userId);

        const advisorCalendarConnected = Boolean(advisorCalendarId);
        const customerCalendarConnected = Boolean(customerCalendarId);

        if (!advisorCalendarConnected && !customerCalendarConnected) {
          syncStatus = 'not_connected';
        } else {
          const eventData = {
            title: dto.calendar_event_title || `${dto.first_name} ${dto.last_name}`,
            date: dto.date,
            start_time: dto.start_time,
            end_time: dto.end_time,
            customer_email: dto.email,
            customer_name: `${dto.first_name} ${dto.last_name}`,
            customer_first_name: dto.first_name,
            customer_last_name: dto.last_name,
            customer_phone: dto.phone,
            description: dto.description || dto.message,
            type: dto.type || 'video',
            advisor_email: advisorUser.email,
          };

          // PRIORITY #1: Sync to advisor's calendar
          if (advisorCalendarConnected) {
            try {
              const result = await this.syncAppointmentToGoogleCalendar(
                appointment.id,
                advisorUserId,
                eventData,
              );
              googleCalendarEvent = result.event;
              syncResults.push({
                user: 'advisor',
                status: result.status,
                event_id: result.event?.event_id,
              });
            } catch (advisorError) {
              this.logger.error(
                `❌ Failed to sync to advisor calendar: ${advisorError instanceof Error ? advisorError.message : String(advisorError)}`,
              );
              syncResults.push({
                user: 'advisor',
                status: 'failed',
                error: String(advisorError),
              });
            }
          }

          // PRIORITY #2: Sync to customer's calendar
          if (customerCalendarConnected && userId !== advisorUserId) {
            try {
              const result = await this.syncAppointmentToGoogleCalendar(
                appointment.id,
                userId,
                eventData,
              );
              syncResults.push({
                user: 'customer',
                status: result.status,
                event_id: result.event?.event_id,
              });
            } catch (customerError) {
              this.logger.error(
                `❌ Failed to sync to customer calendar: ${customerError instanceof Error ? customerError.message : String(customerError)}`,
              );
              syncResults.push({
                user: 'customer',
                status: 'failed',
                error: String(customerError),
              });
            }
          }

          const successCount = syncResults.filter((r) => r.status === 'synced').length;
          if (successCount > 0) {
            syncStatus = 'synced';
          } else if (syncResults.length > 0) {
            syncStatus = 'partial';
          } else {
            syncStatus = 'failed';
          }
        }
      } catch (error) {
        syncError = error instanceof Error ? error.message : String(error);
        syncStatus = 'failed';
      }

      // Store sync metadata (best-effort)
      try {
        await this.supabase
          .from('appointments')
          .update({
            google_calendar_event_id: googleCalendarEvent?.event_id || null,
            google_calendar_event_link: googleCalendarEvent?.event_link || null,
            updated_at: new Date().toISOString(),
          })
          .eq('id', appointment.id);
      } catch (updateError) {
        this.logger.warn(
          `Could not update Google Calendar event details: ${updateError instanceof Error ? updateError.message : String(updateError)}`,
        );
      }
    }

    // Booking should succeed even if Google sync is not connected/failed.
    return {
      success: true,
      appointment: {
        id: appointment.id,
        advisor_id: appointment.created_by,
        customer_first_name: appointment.customer_first_name,
        customer_last_name: appointment.customer_last_name,
        customer_email: appointment.customer_email,
        date: appointment.date,
        start_time: appointment.start_time,
        end_time: appointment.end_time,
        status: appointment.status,
        created_at: appointment.created_at,
        is_new_user: isNewUser,
      },
      google_calendar_event: googleCalendarEvent,
      sync_status: syncStatus,
      sync_error: syncError,
      sync_results: syncResults,
      message: isNewUser
        ? 'Termin erfolgreich gebucht! Bitte E-Mail prüfen (Login-Daten).'
        : 'Termin erfolgreich gebucht!',
    };

  } catch (error) {
    if (error instanceof BadRequestException) {
      throw error;
    }

    throw new BadRequestException(
      error instanceof Error
        ? error.message
        : 'Öffentlicher Termin konnte nicht erstellt werden'
    );
  }
}

  /**
   * Add customer to advisor's pipeline.
   * FIXED: on unique violation for customers insert, we still proceed to customer_stage
   * so the lead always appears in the pipeline view.
   */
  private async addCustomerToPipeline(
    customerId: string,
    advisorId: string,
    pipelineId: string,
    stageId: string,
  ): Promise<void> {
    try {
      // Check if customer record already exists (use maybeSingle to avoid throwing)
      const { data: existingCustomer } = await this.supabase
        .from('customers')
        .select('id')
        .eq('user_id', customerId)
        .eq('consultant_id', advisorId)
        .maybeSingle();

      if (!existingCustomer) {
        // Try to create the customers record
        const dealName = `Lead - Deal`;
        const { error: customerError } = await this.supabase
          .from('customers')
          .insert({
            user_id: customerId,
            consultant_id: advisorId,
            deal_name: dealName,
            created_at: new Date().toISOString(),
          });

        // On unique violation the record already exists — that's fine, fall through
        if (customerError && customerError.code !== '23505') {
          // Non-duplicate error — still don't block the booking
          this.logger.warn(`customers insert error (non-blocking): ${customerError.message}`);
          return;
        }
      }

      // Always attempt to add to customer_stage (idempotent thanks to ON CONFLICT ignore)
      const { error: stageError } = await this.supabase
        .from('customer_stage')
        .insert({
          customer_id: customerId,
          stage_id: stageId,
          created_at: new Date().toISOString(),
        });

      if (stageError && stageError.code !== '23505') {
        this.logger.warn(`customer_stage insert error (non-blocking): ${stageError.message}`);
      }
    } catch (error) {
      // Don't throw — this is a secondary operation
      this.logger.warn(`addCustomerToPipeline unexpected error: ${error?.message}`);
    }
  }

  /**
   * Get or create profile pipeline for advisor
   */
  private async getOrCreateProfilePipeline(advisorId: string) {
    try {
      // Check for existing pipeline with type='profile'
      const { data: existingPipeline, error: pipelineQueryError } = await this.supabase
        .from('pipelines')
        .select('*, stages(*)')
        .eq('user_id', advisorId)
        .eq('type', 'profile')
        .eq('is_deleted', false)
        .order('created_at', { ascending: true })
        .limit(1)
        .single();

      if (pipelineQueryError && pipelineQueryError.code !== 'PGRST116') {
        // Error querying - will create new pipeline
      }

      if (existingPipeline && existingPipeline.stages?.length > 0) {
        // Sort stages by position to get the first one
        const sortedStages = existingPipeline.stages
          .filter((s: any) => !s.is_deleted)
          .sort((a: any, b: any) => a.position - b.position);

        // Get first stage (lowest position)
        const firstStage = sortedStages[0];

        return {
          pipeline: existingPipeline,
          stage: firstStage
        };
      }

      // Create new pipeline with type='profile'
      const pipelineData = {
        user_id: advisorId,
        name: 'Profile Leads',
        source: 'profile',
        type: 'profile',
        slug: `profile-${uuidv4()}`,
        is_deleted: false,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      const { data: newPipeline, error: pipelineError } = await this.supabase
        .from('pipelines')
        .insert(pipelineData)
        .select()
        .single();

      if (pipelineError) {
        throw pipelineError;
      }

      // Create default stage
      const { data: newStage, error: stageError } = await this.supabase
        .from('stages')
        .insert({
          pipeline_id: newPipeline.id,
          name: 'Standard',
          color: '#3B82F6',
          position: 0,
          is_deleted: false,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .select()
        .single();

      if (stageError) {
        throw stageError;
      }

      return { pipeline: newPipeline, stage: newStage };

    } catch (error) {
      throw new BadRequestException('Failed to get or create profile pipeline');
    }
  }

  /**
   * Reject if the advisor already has a non-cancelled appointment that overlaps
   * with the requested [startTime, endTime) window on the given date.
   */
  private async checkPublicSlotAvailability(
    advisorUserId: string,
    date: string,
    startTime: string,
    endTime: string,
  ): Promise<void> {
    // Normalise "HH:MM" → "HH:MM:SS" so PostgreSQL time comparisons work correctly
    const norm = (t: string) => (t.split(':').length === 2 ? `${t}:00` : t);
    const startNorm = norm(startTime);
    const endNorm = norm(endTime);

    const { data } = await this.supabase
      .from('appointments')
      .select('id')
      .eq('created_by', advisorUserId)
      .eq('date', date)
      .neq('status', 'cancelled')
      // Standard interval-overlap condition: existing.start < newEnd AND existing.end > newStart
      .lt('start_time', endNorm)
      .gt('end_time', startNorm);

    if (data && data.length > 0) {
      throw new BadRequestException(
        'Dieser Zeitslot ist bereits gebucht. Bitte wählen Sie einen anderen Termin.',
      );
    }
  }

  /**
   * Generate temporary password for new users
   */
  private generateTempPassword(): string {
    const length = 12;
    const charset = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*';
    let password = '';
    for (let i = 0; i < length; i++) {
      password += charset.charAt(Math.floor(Math.random() * charset.length));
    }
    return password;
  }

  async getAppointmentsByAdvisorId(advisorId: string) {
    try {
      // advisorId may be the advisor profile UUID (advisors.id) OR the user UUID (users.id).
      // Appointments store created_by = user_id, so we must resolve the user_id first.
      const { data: advisor } = await this.supabase
        .from('advisors')
        .select('user_id')
        .or(`id.eq.${advisorId},user_id.eq.${advisorId}`)
        .maybeSingle();

      const resolvedUserId = advisor?.user_id || advisorId;

      const { data, error } = await this.supabase
        .from('appointments')
        .select('id, date, start_time, end_time, status')
        .eq('created_by', resolvedUserId)
        .neq('status', 'cancelled')
        .order('date', { ascending: true })
        .order('start_time', { ascending: true });

      if (error) {
        throw new Error(`Database error: ${error.message}`);
      }
      
      // Return sanitized appointments (no customer_id or sensitive details)
      return (data || []).map((apt) => ({
        date: apt.date,
        start_time: apt.start_time,
        end_time: apt.end_time,
        status: apt.status,
      }));

    } catch (error) {
      throw new InternalServerErrorException('Failed to fetch appointments');
    }
  }

  /**
   * Calculate appointment duration in minutes from time strings
   */
  private calculateDurationInMinutes(startTime: string, endTime: string): number {
    const [startHour, startMin] = startTime.split(':').map(Number);
    const [endHour, endMin] = endTime.split(':').map(Number);

    const startTotalMin = startHour * 60 + startMin;
    const endTotalMin = endHour * 60 + endMin;

    return Math.max(0, endTotalMin - startTotalMin);
  }

  /**
   * Sync appointment to advisor's Google Calendar
   */
  private async syncAppointmentToGoogleCalendar(
    appointmentId: string,
    advisorUserId: string,
    eventData: {
      title: string;
      date: string;
      start_time: string;
      end_time: string;
      customer_email: string;
      customer_name: string;
      customer_first_name?: string;
      customer_last_name?: string;
      customer_phone?: string;
      description?: string;
      type?: string;
      advisor_email?: string;
    }
  ): Promise<{ event: { event_id: string; title: string; start: string; end: string; calendar_id?: string; attendees: any[]; status: string }; status: string }> {
    try {
      this.logger.log(`Syncing appointment ${appointmentId} to Google Calendar for user ${advisorUserId}`);

      // 1. Get advisor's timezone from calendar settings
      const { data: calendarSettings, error: settingsError } = await this.supabase
        .from('calendar_settings')
        .select('timezone')
        .eq('user_id', advisorUserId)
        .maybeSingle();

      const timezone = calendarSettings?.timezone || 'Europe/Berlin';
      this.logger.log(`Using timezone: ${timezone}`);

      // 2. Get Google Calendar ID
      const calendarId = await this.googleCalendarService.getUserCalendarId(advisorUserId);
      if (!calendarId) {
        throw new Error('Advisor has not connected Google Calendar');
      }

      // 3. Get authorized client
      const auth = await this.googleIntegrationsService.getAuthorizedClient(advisorUserId);
      const { google } = require('googleapis');
      const cal = google.calendar({ version: 'v3', auth });

      // 4. Build event with enhanced structure
      const eventStart = `${eventData.date}T${eventData.start_time}:00`;
      const eventEnd = `${eventData.date}T${eventData.end_time}:00`;

      // Build title: "Erstgespräch - Vorname Nachname"
      const eventTitle = eventData.customer_first_name && eventData.customer_last_name 
        ? `Erstgespräch - ${eventData.customer_first_name} ${eventData.customer_last_name}`
        : eventData.title;

      const event: any = {
        summary: eventTitle,
        description: this.buildEventDescription(eventData),
        start: {
          dateTime: eventStart,
          timeZone: timezone,
        },
        end: {
          dateTime: eventEnd,
          timeZone: timezone,
        },
        // Advisor as organizer, customer as attendee guest
        organizer: eventData.advisor_email ? {
          email: eventData.advisor_email,
          displayName: 'Advisor',
        } : undefined,
        attendees: [
          {
            email: eventData.customer_email,
            displayName: eventData.customer_name,
            responseStatus: 'needsAction',
          }
        ],
        // 30-minute reminder instead of useDefault
        reminders: {
          useDefault: true,
        },
        // Add location for phone meetings
        location: eventData.type === 'phone' 
          ? 'Telefonat - Link wird per E-Mail versendet'
          : undefined,
        // Extended properties for internal tracking and customer data
        extendedProperties: {
          private: {
            appointmentId: appointmentId,
            customerId: eventData.customer_email,
            customerFirstName: eventData.customer_first_name || '',
            customerLastName: eventData.customer_last_name || '',
            customerPhone: eventData.customer_phone || '',
            type: eventData.type || 'video',
            source: 'public_booking',
          },
        },
      };

      // 5. Insert event
      const response = await cal.events.insert({
        calendarId,
        requestBody: event,
        sendUpdates: 'all',
      });

      const googleEvent = response.data;
      if (!googleEvent || !googleEvent.id) {
        throw new Error('Failed to create Google Calendar event - no event ID returned');
      }

      // 6. Update appointment with Google event ID
      const { error: updateError } = await this.supabase
        .from('appointments')
        .update({
          google_calendar_event_id: googleEvent.id,
          google_sync_status: 'synced',
          google_synced_at: new Date().toISOString(),
        })
        .eq('id', appointmentId);

      if (updateError) {
        this.logger.warn(`Failed to update appointment with Google event ID: ${updateError.message}`);
      }

      this.logger.log(`Successfully synced appointment ${appointmentId} to Google Calendar (event: ${googleEvent.id})`);

      return {
        event: {
          event_id: googleEvent.id,
          title: googleEvent.summary,
          start: googleEvent.start?.dateTime || googleEvent.start?.date,
          end: googleEvent.end?.dateTime || googleEvent.end?.date,
          calendar_id: googleEvent.organizer?.email,
          attendees: googleEvent.attendees || [],
          status: 'synced',
        },
        status: 'synced',
      };
    } catch (error) {
      this.logger.error(`Error syncing appointment to Google Calendar: ${error.message}`);
      throw error;
    }
  }

  /**
   * Build event description for Google Calendar with customer details
   */
  private buildEventDescription(eventData: {
    type?: string;
    customer_email: string;
    customer_name: string;
    customer_first_name?: string;
    customer_last_name?: string;
    customer_phone?: string;
    description?: string;
  }): string {
    const lines: string[] = [];
    
    /*if (eventData.type) {
      const typeLabel = eventData.type === 'video' ? 'Videoanruf' : 'Telefonat';
      lines.push(`Termin-Typ: ${typeLabel}`);
    }*/
    
    lines.push('--- Kundendaten ---');
    if (eventData.customer_first_name && eventData.customer_last_name) {
      lines.push(`Name: ${eventData.customer_first_name} ${eventData.customer_last_name}`);
    } else {
      lines.push(`Name: ${eventData.customer_name}`);
    }
    lines.push(`Email: ${eventData.customer_email}`);
    
    if (eventData.customer_phone) {
      lines.push(`Telefon: ${eventData.customer_phone}`);
    }
    
    if (eventData.description) {
      lines.push('--- Anmerkungen ---');
      lines.push(eventData.description);
    }

    return lines.join('\n');
  }

  /**
   * Check if advisor has Google Calendar connected and configured
   */
  private async isAdvisorCalendarConnected(advisorUserId: string): Promise<boolean> {
    try {
      // Single source of truth for "connected" + calendar id selection
      const calendarId = await this.googleCalendarService.getUserCalendarId(advisorUserId);
      return Boolean(calendarId);
    } catch (error: any) {
      this.logger.error(
        `Error verifying Google Calendar connection: ${error?.message || String(error)}`,
      );
      return false;
    }
  }
}
