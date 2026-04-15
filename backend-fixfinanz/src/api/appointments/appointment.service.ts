import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  SupabaseClient,
  createClient,
} from '@supabase/supabase-js';
import {
  CreateAppointmentDto,
  UpdateAppointmentDto,
  PipelineSource,
} from './dto/appointment.dto';
import { IAppointment } from '@api/types/appointment.types';
import { v4 as uuidv4 } from 'uuid';
import { EmailService } from '../email/email.service';
import { GoogleCalendarService } from '../google-calendar/google-calendar.service';
import { UserRole } from '@api/types/user.types';
import { formatTime } from './../../utils/time';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class AppointmentService {
  private readonly supabase: SupabaseClient;

  constructor(
    private configService: ConfigService,
    private emailService: EmailService,
    private googleCalendarService: GoogleCalendarService,
    private notificationsService: NotificationsService,
  ) {
    const supabaseUrl = this.configService.getOrThrow<string>('SUPABASE_URL');
    const supabaseServiceKey =
      this.configService.getOrThrow<string>('SUPABASE_SECRET');
    this.supabase = createClient(supabaseUrl, supabaseServiceKey);
  }

  async getAppointments(userId: string, startDate?: string, endDate?: string) {
    try {
      let query = this.supabase
        .from('appointments')
        .select('*, created_by(*), customer_id(*), event_type:event_types(*), meetings:event_types(*), pipelines(*, stages(*))')
        .neq('is_deleted', true)  // includes is_deleted=false AND is_deleted=null
        .or(`created_by.eq.${userId},customer_id.eq.${userId}`);

      if (startDate) {
        query = query.gte('date', startDate);
      }

      if (endDate) {
        query = query.lte('date', endDate);
      }

      const { data, error } = await query
        .order('date', { ascending: true })
        .order('start_time', { ascending: true });

      if (error) {
        console.error('Error fetching appointments:', error);
        throw error;
      }

      return data;
    } catch (error) {
      console.error('Error in getAppointments:', error);
      throw error;
    }
  }

  async getAppointment(id: string): Promise<IAppointment> {
    const { data, error } = await this.supabase
      .from('appointments')
      .select('*, created_by(*), customer_id(*), event_type:event_types(*), meetings:event_types(*), pipelines(*, stages(*))')
      .eq('id', id)
      .neq('is_deleted', true)
      .single();

    if (error) throw error;
    if (!data) throw new NotFoundException('Appointment not found');
    return data;
  }

  async createAppointment(
    dto: CreateAppointmentDto,
    createdById: string,
  ): Promise<any> {
    // Rewritten create flow to avoid duplicated/conflicting blocks and undefined vars
    // Format times
    try {
      dto.start_time = formatTime(dto.start_time);
      dto.end_time = formatTime(dto.end_time);
    } catch (err) {
      throw new BadRequestException('Invalid time format provided. Please use HH:mm or HH:mm:ss format');
    }

    console.log('📝 Creating appointment with data:', {
      new_pipeline_name: dto.new_pipeline_name,
      pipeline_id: dto.pipeline_id,
      stage_id: dto.stage_id,
      customer_id: dto.customer_id,
      email: dto.email,
    });

    // Get advisor (created_by) details
    const { data: advisorData, error: advisorError } = await this.supabase
      .from('users')
      .select('*')
      .eq('id', createdById)
      .single();

    if (advisorError || !advisorData) {
      throw new NotFoundException('Advisor not found');
    }

    // Prepare customer variables
    let customerId: string | null = dto.customer_id || null;
    let customerData: any = null;
    let isNewCustomer = false;

    // If customerId provided, fetch user
    if (customerId) {
      const { data, error } = await this.supabase
        .from('users')
        .select('*')
        .eq('id', customerId)
        .single();
      if (error || !data) throw new NotFoundException('Customer not found');
      customerData = data;
      
      // Prevent financial advisors from booking appointments with other financial advisors
      if (customerData.role === UserRole.FINANCE_ADVISOR) {
        throw new BadRequestException(
          'Financial advisors cannot book appointments with other financial advisors'
        );
      }
    } else if (dto.email) {
      // Try find existing by email
      const { data: existingCustomer, error: emailCheckError } = await this.supabase
        .from('users')
        .select('*')
        .eq('email', dto.email)
        .maybeSingle();

      if (emailCheckError) throw new BadRequestException('Error checking customer email');

      if (existingCustomer) {
        customerData = existingCustomer;
        customerId = existingCustomer.id;
        
        // Prevent financial advisors from booking appointments with other financial advisors
        if (existingCustomer.role === UserRole.FINANCE_ADVISOR) {
          throw new BadRequestException(
            'Financial advisors cannot book appointments with other financial advisors'
          );
        }
      } else {
        // Create auth user + users row + customers record
        const { data: authUser, error: authError } = await this.supabase.auth.admin.createUser({
          email: dto.email,
          email_confirm: true,
          user_metadata: { role: UserRole.USER },
        });
        if (authError || !authUser.user) throw new BadRequestException('Failed to create auth user account');

        const { data: newUser, error: createUserError } = await this.supabase
          .from('users')
          .insert({
            id: authUser.user.id,
            first_name: dto.first_name || '',
            last_name: dto.last_name || '',
            email: dto.email,
            // Store primary contact data as lead_* so this record is
            // treated as an unregistered lead rather than a full user.
            lead_email: dto.email,
            lead_phone: dto.phone || '',
            role: UserRole.USER,
            // Unregistered visitor booking an appointment → lead only
            is_active: false,
            is_approved: false,
            email_verified: false,
            signup: false,
          })
          .select()
          .single();
        if (createUserError) throw new BadRequestException('Failed to create new user');

        // create customers record
        const dealName = `${dto.first_name || ''} ${dto.last_name || ''}`.trim() || `${dto.email}`;
        const { data: newCustomerRec, error: newCustomerError } = await this.supabase
          .from('customers')
          .insert({
            user_id: newUser.id,
            consultant_id: createdById,
            deal_name: `${dealName} - Deal`,
          })
          .select()
          .single();
        if (newCustomerError) throw new BadRequestException('Failed to create customer record');

        customerData = newUser;
        customerId = newUser.id;
        isNewCustomer = true;
      }
    } else {
      throw new BadRequestException('Either customer_id or email must be provided');
    }

    // Check for overlapping appointments
    const hasOverlap = await this.checkForAppointmentOverlap(
      createdById,
      customerId as string,
      dto.date,
      dto.start_time,
      dto.end_time,
    );
    if (hasOverlap) throw new BadRequestException('Du hast bereits einen Termin um diese Uhrzeit. Bitte wähle eine andere Uhrzeit aus.');

    // Handle pipeline and stage creation/selection
    // IMPORTANT:
    // - Do NOT silently create a brand-new default pipeline when booking an appointment.
    // - Resolve missing pipeline/stage deterministically from existing data.
    let pipelineId = dto.pipeline_id;
    let stageId = dto.stage_id;

    if (dto.new_pipeline_name) {
      // Create new pipeline only when explicitly requested
      console.log('➕ Creating NEW pipeline with name:', dto.new_pipeline_name);

      const pipelineData = {
        user_id: createdById,
        name: dto.new_pipeline_name,
        source: dto.pipeline_source || PipelineSource.MANUAL,
        type: 'normal',
        slug: uuidv4(),
        company_id: dto.company_id || null,
      };

      console.log('📊 Pipeline data to insert:', pipelineData);

      const { data: newPipeline, error: pipelineError } = await this.supabase
        .from('pipelines')
        .insert(pipelineData)
        .select()
        .single();

      if (pipelineError || !newPipeline) {
        console.error('❌ Failed to create pipeline:', pipelineError);
        throw new BadRequestException(
          'Failed to create pipeline: ' + pipelineError?.message,
        );
      }

      console.log('✅ Created pipeline:', {
        id: newPipeline.id,
        name: newPipeline.name,
        slug: newPipeline.slug,
      });

      pipelineId = newPipeline.id;

      // Create new stage for the pipeline
      const stageName = dto.new_stage_name || 'Standard';
      console.log('➕ Creating stage:', stageName);

      const { data: newStage, error: stageError } = await this.supabase
        .from('stages')
        .insert({
          pipeline_id: pipelineId,
          name: stageName,
          color: '#10b981',
          position: 1,
        })
        .select()
        .single();

      if (stageError || !newStage) {
        console.error('❌ Failed to create stage:', stageError);
        throw new BadRequestException('Failed to create stage');
      }

      console.log('✅ Created stage:', newStage.id, newStage.name);
      stageId = newStage.id;
    } else {
      // If stage is provided but pipeline is missing, derive pipeline from stage.
      if (!pipelineId && stageId) {
        const { data: stageForPipeline, error: stageForPipelineError } =
          await this.supabase
            .from('stages')
            .select('id, pipeline_id')
            .eq('id', stageId)
            .maybeSingle();

        if (stageForPipelineError || !stageForPipeline) {
          throw new BadRequestException('Ausgewählte Stage wurde nicht gefunden');
        }
        pipelineId = stageForPipeline.pipeline_id;
      }

      // If both are missing, try to reuse customer's existing stage assignment first.
      if (!pipelineId && !stageId && customerId) {
        const { data: customerStage } = await this.supabase
          .from('customer_stage')
          .select(
            `
              stage_id,
              stages(
                id,
                pipeline_id
              )
            `,
          )
          .eq('customer_id', customerId)
          .maybeSingle();

        if (customerStage?.stage_id) {
          stageId = customerStage.stage_id;
          const stageRel = Array.isArray(customerStage.stages)
            ? customerStage.stages[0]
            : customerStage.stages;
          if (stageRel?.pipeline_id) {
            pipelineId = stageRel.pipeline_id;
          }
        }
      }

      // If pipeline is still missing, use the advisor's earliest existing normal pipeline.
      if (!pipelineId) {
        const { data: existingPipelines, error: pipelineLookupError } =
          await this.supabase
            .from('pipelines')
            .select('id')
            .eq('user_id', createdById)
            .eq('type', 'normal')
            .order('created_at', { ascending: true })
            .limit(1);

        if (pipelineLookupError) {
          throw new BadRequestException(
            'Pipeline konnte nicht ermittelt werden',
          );
        }

        pipelineId = existingPipelines?.[0]?.id || null;
      }

      if (!pipelineId) {
        throw new BadRequestException(
          'Bitte wählen Sie eine Pipeline und Stage aus oder legen Sie beim Termin eine neue Pipeline an.',
        );
      }

      // If stage is missing, resolve first stage in selected pipeline.
      if (!stageId) {
        const { data: firstStage, error: firstStageError } = await this.supabase
          .from('stages')
          .select('id')
          .eq('pipeline_id', pipelineId)
          .order('position', { ascending: true })
          .limit(1)
          .maybeSingle();

        if (firstStageError) {
          throw new BadRequestException('Stage konnte nicht ermittelt werden');
        }

        if (firstStage?.id) {
          stageId = firstStage.id;
        } else {
          // No stage exists yet in selected pipeline → create default stage only.
          const { data: newStage, error: newStageError } = await this.supabase
            .from('stages')
            .insert({
              pipeline_id: pipelineId,
              name: 'Standard',
              color: '#10b981',
              position: 1,
            })
            .select()
            .single();

          if (newStageError || !newStage) {
            throw new BadRequestException('Failed to create default stage');
          }
          stageId = newStage.id;
        }
      }

      // Final guard: stage must belong to selected pipeline.
      const { data: stageValidation, error: stageValidationError } =
        await this.supabase
          .from('stages')
          .select('id, pipeline_id')
          .eq('id', stageId)
          .maybeSingle();

      if (stageValidationError || !stageValidation) {
        throw new BadRequestException('Ausgewählte Stage wurde nicht gefunden');
      }

      if (stageValidation.pipeline_id !== pipelineId) {
        throw new BadRequestException(
          'Ausgewählte Stage gehört nicht zur gewählten Pipeline',
        );
      }

      console.log(
        '✅ Using resolved pipeline/stage:',
        pipelineId,
        stageId,
      );
    }

    // 🔥 CRITICAL: Ensure customer record exists in customers table with ALL required fields
    console.log('🔍 Checking for customer record...');

    const { data: existingCustomerRecord } = await this.supabase
      .from('customers')
      .select('*')
      .eq('user_id', customerId)
      .maybeSingle();

    if (!existingCustomerRecord) {
      console.log('➕ Creating customer record with all required fields');

      const dealName =
        customerData.first_name || customerData.last_name
          ? `${customerData.first_name || ''} ${customerData.last_name || ''} - Deal`.trim()
          : `${customerData.lead_email || customerData.email} - Deal`;

      // Create customer record with ALL fields needed for pipeline display
      const customerRecordData = {
        user_id: customerId,
        consultant_id: createdById, // Auth user ID as consultant_id - CRITICAL for pipeline
        deal_name: dealName,
        title: dto.title || null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      console.log('📊 Customer record data:', customerRecordData);

      const { data: newCustomerRecord, error: customerRecordError } = await this.supabase
        .from('customers')
        .insert(customerRecordData)
        .select()
        .single();

      if (customerRecordError) {
        console.error('❌ Error creating customer record:', customerRecordError);
        throw new BadRequestException('Failed to create customer record: ' + customerRecordError.message);
    }

    console.log('✅ Created customer record with consultant_id:', createdById);
  } else {
    console.log('✅ Customer record exists');

    // Update consultant_id if it's not set or different
    if (existingCustomerRecord.consultant_id !== createdById) {
      console.log('🔄 Updating customer consultant_id to:', createdById);

      const { error: updateError } = await this.supabase
        .from('customers')
        .update({
          consultant_id: createdById,
          updated_at: new Date().toISOString(),
        })
        .eq('user_id', customerId);

      if (updateError) {
        console.error('❌ Error updating customer consultant_id:', updateError);
      } else {
          console.log('✅ Updated customer consultant_id');
        }
      }
    }

    // 🔥 CRITICAL: Handle customer_stage for BOTH new and existing customers
    // This is needed for the customer to appear in the pipeline
    console.log('🔗 Handling customer_stage connection...');

    const { data: existingCustomerStage } = await this.supabase
      .from('customer_stage')
      .select('*')
    .eq('customer_id', customerId)
    .maybeSingle();

    if (!existingCustomerStage) {
      console.log('➕ Creating customer_stage record');

      const customerStageData = {
        customer_id: customerId,
        stage_id: stageId,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      console.log('📊 customer_stage data:', customerStageData);

      const { error: customerStageError } = await this.supabase
        .from('customer_stage')
        .insert(customerStageData);

      if (customerStageError) {
        console.error('❌ Error creating customer_stage:', customerStageError);
        throw new BadRequestException('Failed to assign customer to pipeline stage: ' + customerStageError.message);
      }

      console.log('✅ Created customer_stage record - Customer now appears in pipeline!');
    } else {
      console.log('✅ Customer_stage record exists');

      // Update existing customer_stage to new stage if different
      if (existingCustomerStage.stage_id !== stageId) {
        console.log('🔄 Updating customer_stage to new stage:', stageId);

        const { error: updateError } = await this.supabase
          .from('customer_stage')
          .update({
            stage_id: stageId,
            updated_at: new Date().toISOString(),
          })
          .eq('customer_id', customerId); // Use customer_id as unique identifier

        if (updateError) {
          console.error('❌ Error updating customer_stage:', updateError);
          throw new BadRequestException('Failed to update customer stage: ' + updateError.message);
        }

        console.log('✅ Updated customer_stage to stage:', stageId);
      } else {
        console.log('✅ Customer already in correct stage:', stageId);
      }
    }

    // Handle meeting creation
    /*if (!dto.meeting_id) {
      const meetingData = {
        title: dto.title,
        user_id: createdById,
        link: dto.source === 'Office Location' ? null : dto.link,
        address1: dto.source === 'Office Location' ? dto.address1 : null,
        address2: dto.source === 'Office Location' ? dto.address2 : null,
        city: dto.source === 'Office Location' ? dto.city : null,
        state: dto.source === 'Office Location' ? dto.state : null,
        zip: dto.source === 'Office Location' ? dto.zip : null,
        country: dto.source === 'Office Location' ? dto.country : null,
        latitude: dto.source === 'Office Location' ? dto.latitude : null,
        longitude: dto.source === 'Office Location' ? dto.longitude : null,
      };

      const { data: meeting, error: meetingError } = await this.supabase
        .from('meetings')
        .insert(meetingData)
      .select()
      .single();

    if (meetingError) {
      throw new BadRequestException('Failed to create meeting');
    }
    dto.meeting_id = meeting.id;
  }*/

    // Create appointment
    console.log('➕ Creating appointment...');

    // Use advisor_user_id from DTO if provided (booking WITH an advisor),
    // otherwise use the authenticated user as the advisor
    const advisorId = dto.advisor_user_id || createdById;

    // Derive duration if not provided
    const toMinutes = (timeStr: string): number => {
      const [h, m] = String(timeStr || '0:0').split(':').map(Number);
      return h * 60 + m;
    };

    let appointmentDuration: number | null =
      (dto as any).appointment_duration ?? null;
    if (!appointmentDuration && dto.start_time && dto.end_time) {
      appointmentDuration = Math.max(
        0,
        toMinutes(dto.end_time) - toMinutes(dto.start_time),
      );
    }

    // If a template (event type) is selected, denormalize its details into the appointment
    // so the appointment always contains the location info even if templates change later.
    let resolvedSource: any = (dto as any).source ?? null;
    let resolvedLink: any = (dto as any).link ?? null;
    let resolvedAddress: any = {
      address1: (dto as any).address1 ?? null,
      address2: (dto as any).address2 ?? null,
      city: (dto as any).city ?? null,
      state: (dto as any).state ?? null,
      zip: (dto as any).zip ?? null,
      country: (dto as any).country ?? null,
      latitude: (dto as any).latitude ?? null,
      longitude: (dto as any).longitude ?? null,
    };

    if (dto.meeting_id) {
      const { data: eventType, error: eventTypeError } = await this.supabase
        .from('event_types')
        .select('*')
        .eq('id', dto.meeting_id)
        .eq('is_deleted', false)
        .maybeSingle();

      if (eventTypeError || !eventType) {
        throw new BadRequestException('Ausgewählter Ereignistyp nicht gefunden');
      }

      resolvedSource = eventType.source;
      resolvedLink = eventType.link;
      resolvedAddress = {
        address1: eventType.address1,
        address2: eventType.address2,
        city: eventType.city,
        state: eventType.state,
        zip: eventType.zip,
        country: eventType.country,
        latitude: eventType.latitude,
        longitude: eventType.longitude,
      };

      if (!appointmentDuration) {
        appointmentDuration = eventType.duration_minutes ?? appointmentDuration;
      }
    }

    const appointmentData: any = {
      title: dto.title,
      description: dto.description,
      meeting_id: dto.meeting_id,
      pipeline_id: pipelineId,
      created_by: advisorId,
      customer_id: customerId,
      date: dto.date,
      start_time: dto.start_time,
      end_time: dto.end_time,
      status: 'pending',
      is_deleted: false,
      appointment_duration: appointmentDuration,
      source: resolvedSource,
      link: resolvedLink,
      ...resolvedAddress,
    };

    const { data: appointment, error: appointmentError } = await this.supabase
      .from('appointments')
      .insert(appointmentData)
    .select('*, pipelines(*, stages(*))')
    .single();

  if (appointmentError) {
    console.error('❌ Failed to create appointment:', appointmentError);
    throw new BadRequestException('Termin konnte nicht erstellt werden');
  }

    console.log('✅ Appointment created successfully:', appointment.id);
    console.log('📊 Final data:', {
      appointmentId: appointment.id,
      customerId: customerId,
      isNewCustomer: isNewCustomer,
      pipelineId: pipelineId,
      pipelineName: appointment.pipelines?.name,
      stageId: stageId,
      consultantId: createdById, // This is CRITICAL for pipeline display
    });

    // CRM Lead Overview auto-entry (non-blocking)
    try {
      const advisorRole = String(advisorData?.role || '').toLowerCase();
      if (advisorRole.includes('advisor') && customerId) {
        const advisorName =
          `${advisorData?.first_name || ''} ${advisorData?.last_name || ''}`.trim() ||
          'Finanzberater';
        const customerName =
          customerData?.first_name || customerData?.last_name
            ? `${customerData.first_name || ''} ${customerData.last_name || ''}`.trim()
            : customerData?.lead_email || customerData?.email || 'Kunde';
        const locationLabel = this.resolveAppointmentLocationLabel({
          source: resolvedSource,
          city: resolvedAddress?.city,
          link: resolvedLink,
        });

        await this.createCrmLeadOverviewEntry({
          customerId: String(customerId),
          advisorName,
          customerName,
          title: dto.title || 'Termin',
          locationLabel,
          date: dto.date,
          startTime: dto.start_time,
          endTime: dto.end_time,
          appointmentId: appointment.id,
        });
      }
    } catch (crmEntryError) {
      console.warn(
        '[CRM Lead Overview] Failed to write appointment lead entry:',
        (crmEntryError as any)?.message || crmEntryError,
      );
    }

    // Send notifications
    const appointmentDetails = {
      appointmentId: appointment.id,
      date: new Date(dto.date).toLocaleDateString(),
      startTime: dto.start_time,
      endTime: dto.end_time,
      duration: this.getDuration(appointment),
      type: dto.type,
      notes: dto.description,
      customerName:
        customerData.first_name && customerData.last_name
          ? `${customerData.first_name} ${customerData.last_name}`
        : customerData.lead_email || customerData.email,
      advisorName: `${advisorData.first_name} ${advisorData.last_name}`,
      customerEmail: customerData.lead_email || customerData.email,
      customerPhone: customerData.phone || customerData.lead_phone || '',
      advisorEmail: advisorData.email,
    };

    try {
      // Get the actual advisor ID from the appointment (created_by column)
      // Now it's a simple string UUID, not an expanded object
      const advisorIdFromAppt = appointment.created_by;
      
      if (!advisorIdFromAppt) {
        return appointment;
      }
      
      // Add customer ID and advisor ID to appointment details for calendar sync
      const appointmentDetailsForCalendar = {
        ...appointmentDetails,
        customerId: customerId,
        advisorId: advisorIdFromAppt,
      };
      
      const calendarSyncTasks = [
        // PRIORITY #1: Sync to advisor's calendar (the one creating/managing the appointment)
        (async () => {
          try {
            await this.googleCalendarService.createCalendarEvent(
              advisorIdFromAppt,
              appointmentDetailsForCalendar,
            );
          } catch (error) {
            throw error;
          }
        })(),
      ];
      
      // PRIORITY #2: Sync to customer's calendar (if different from advisor)
      if (customerId && customerId !== advisorIdFromAppt) {
        calendarSyncTasks.push(
          (async () => {
            try {
              await this.googleCalendarService.createCalendarEvent(
                customerId,
                appointmentDetailsForCalendar,
              );
            } catch (error) {
              throw error;
            }
          })(),
        );
      }
      
      const results = await Promise.allSettled([
        this.notificationsService.sendAppointmentNotification(
          advisorIdFromAppt,
          appointmentDetails,
        ),
        this.notificationsService.sendAdminAppointmentNotification(
          advisorIdFromAppt,
          appointmentDetails,
        ),
        ...calendarSyncTasks,
      ]);
    } catch (error) {
      // Continue anyway - don't block appointment creation
    }

    return appointment;
  }

  async updateAppointment(
    id: string,
    dto: UpdateAppointmentDto,
  ): Promise<IAppointment> {
    // Snapshot old values for date/time change detection
    const { data: oldAppt } = await this.supabase
      .from('appointments')
      .select('date, start_time, end_time')
      .eq('id', id)
      .maybeSingle();

    // Strip frontend-only fields AND expanded join objects sent from Redux
    const { sync_to_google_calendar, calendar_event_title, advisor_user_id,
      email, first_name, last_name, phone,
      pipeline_source, new_pipeline_name, new_stage_name,
      pipeline_id, stage_id, company_id,
      // Strip expanded join objects (customer_id/created_by may be objects from Redux)
      created_by: _createdByField,
      event_type: _eventTypeField,
      meetings: _meetingsField,
      pipelines: _pipelinesField,
      ...updateData } = dto as any;

    // Keep customer_id only if it's a plain UUID string; strip if it's an object
    if (typeof updateData.customer_id !== 'string') {
      delete updateData.customer_id;
    }

    const { data, error } = await this.supabase
      .from('appointments')
      .update(updateData)
      .eq('id', id)
      .neq('is_deleted', true)
      .select('*, created_by(*), customer_id(*), event_type:event_types(*), meetings:event_types(*), pipelines(*, stages(*))')
      .single();

    if (error) throw error;
    if (!data) throw new NotFoundException('Appointment not found');

    // Sync Google Calendar (best-effort)
    try {
      const createdById = (data as any)?.created_by?.id || (data as any)?.created_by;
      if (createdById) {
        const appointmentDetails = {
          appointmentId: data.id,
          date: new Date((data as any).date).toLocaleDateString(),
          startTime: (data as any).start_time,
          endTime: (data as any).end_time,
          type: (data as any).type,
          notes: (data as any).description,
          customerName:
            (data as any)?.customer_id?.first_name && (data as any)?.customer_id?.last_name
              ? `${(data as any).customer_id.first_name} ${(data as any).customer_id.last_name}`
              : (data as any)?.customer_id?.lead_email || (data as any)?.customer_id?.email,
        };

        await this.googleCalendarService.updateCalendarEvent(
          String(createdById),
          data.id,
          appointmentDetails,
        );
      }
    } catch {}

    // Fetch raw UUID fields directly from appointments table
    // (bypasses join expansion issues — data.customer_id from Redux may be an object with no 'id')
    const { data: rawAppt } = await this.supabase
      .from('appointments')
      .select('customer_id, created_by, meeting_id')
      .eq('id', id)
      .maybeSingle();

    const rawCustomerId = rawAppt?.customer_id as string | null;
    const rawAdvisorId = rawAppt?.created_by as string | null;
    const eventType = (data as any)?.event_type;

    console.log('[Notif] rawCustomerId:', rawCustomerId, ' rawAdvisorId:', rawAdvisorId);

    // Fetch customer and advisor directly for reliable email lookup
    const { data: customerRecord } = rawCustomerId
      ? await this.supabase
          .from('users')
          .select('email, lead_email, first_name, last_name')
          .eq('id', rawCustomerId)
          .maybeSingle()
      : { data: null };
    const { data: advisorRecord } = rawAdvisorId
      ? await this.supabase
          .from('users')
          .select('first_name, last_name')
          .eq('id', rawAdvisorId)
          .maybeSingle()
      : { data: null };

    console.log('[Notif] customerRecord:', customerRecord, ' advisorRecord:', advisorRecord);

    const notifCustomerEmail = customerRecord?.email || customerRecord?.lead_email;
    const notifCustomerName =
      `${customerRecord?.first_name || ''} ${customerRecord?.last_name || ''}`.trim() ||
      notifCustomerEmail || 'Kunde';
    const notifAdvisorName =
      `${advisorRecord?.first_name || ''} ${advisorRecord?.last_name || ''}`.trim();

    // Send date-change notification (best-effort)
    try {
      const dateChanged =
        (updateData as any).date !== undefined &&
        (updateData as any).date !== oldAppt?.date;
      const timeChanged =
        ((updateData as any).start_time !== undefined &&
          (updateData as any).start_time !== oldAppt?.start_time) ||
        ((updateData as any).end_time !== undefined &&
          (updateData as any).end_time !== oldAppt?.end_time);

      if (oldAppt && (dateChanged || timeChanged) && notifCustomerEmail && rawAdvisorId) {
        await this.notificationsService.sendAppointmentDateChangeNotification({
          advisorUserId: String(rawAdvisorId),
          eventTypeId: eventType?.id || (data as any).meeting_id || null,
          customerEmail: notifCustomerEmail,
          customerName: notifCustomerName,
          advisorName: notifAdvisorName,
          oldDate: oldAppt.date,
          oldStartTime: oldAppt.start_time,
          newDate: (data as any).date,
          startTime: (data as any).start_time,
          endTime: (data as any).end_time,
          eventTypeTitle: eventType?.title || 'Termin',
          source: (data as any).source || eventType?.source || null,
        });
      }
    } catch (err) {
      console.warn('[DateChange] notification error:', (err as any)?.message);
    }

    // Send cancellation notification if status set to 'cancelled' (best-effort)
    try {
      if (dto.status === 'cancelled' && notifCustomerEmail && rawAdvisorId) {
        await this.notificationsService.sendAppointmentCancellationNotification({
          advisorUserId: String(rawAdvisorId),
          eventTypeId: eventType?.id || (data as any).meeting_id || null,
          customerEmail: notifCustomerEmail,
          customerName: notifCustomerName,
          advisorName: notifAdvisorName,
          date: (data as any).date,
          startTime: (data as any).start_time,
          endTime: (data as any).end_time,
          eventTypeTitle: eventType?.title || 'Termin',
          source: (data as any).source || eventType?.source || null,
        });
      }
    } catch (err) {
      console.warn('[Cancellation] notification error:', (err as any)?.message);
    }

    return data;
  }

  async deleteAppointment(id: string): Promise<void> {
    // Fetch raw appointment fields (no joins — guaranteed plain UUIDs)
    const { data: rawDelAppt } = await this.supabase
      .from('appointments')
      .select('customer_id, created_by, meeting_id, source, date, start_time, end_time')
      .eq('id', id)
      .maybeSingle();

    // Fetch event_type separately if meeting_id exists
    let delEventType: any = null;
    if (rawDelAppt?.meeting_id) {
      const { data: et } = await this.supabase
        .from('event_types')
        .select('id, title')
        .eq('id', rawDelAppt.meeting_id)
        .maybeSingle();
      delEventType = et;
    }

    // Sync Google Calendar before deleting (best-effort)
    try {
      const createdById = rawDelAppt?.created_by;
      if (createdById) {
        await this.googleCalendarService.deleteCalendarEvent(
          String(createdById),
          id,
        );
      }
    } catch {}

    // Send cancellation notification (best-effort)
    try {
      const delRawCustomerId = rawDelAppt?.customer_id as string | null;
      const delRawAdvisorId = rawDelAppt?.created_by as string | null;

      console.log('[Delete Notif] delRawCustomerId:', delRawCustomerId, ' delRawAdvisorId:', delRawAdvisorId);

      const { data: delCustomer } = delRawCustomerId
        ? await this.supabase
            .from('users')
            .select('email, lead_email, first_name, last_name')
            .eq('id', delRawCustomerId)
            .maybeSingle()
        : { data: null };
      const { data: delAdvisor } = delRawAdvisorId
        ? await this.supabase
            .from('users')
            .select('first_name, last_name')
            .eq('id', delRawAdvisorId)
            .maybeSingle()
        : { data: null };

      console.log('[Delete Notif] delCustomer:', delCustomer, ' delAdvisor:', delAdvisor);

      const delEmail = delCustomer?.email || delCustomer?.lead_email;
      const delCustomerName =
        `${delCustomer?.first_name || ''} ${delCustomer?.last_name || ''}`.trim() || delEmail || 'Kunde';
      const delAdvisorName =
        `${delAdvisor?.first_name || ''} ${delAdvisor?.last_name || ''}`.trim();

      if (delEmail && delRawAdvisorId) {
        await this.notificationsService.sendAppointmentCancellationNotification({
          advisorUserId: String(delRawAdvisorId),
          eventTypeId: delEventType?.id || rawDelAppt?.meeting_id || null,
          customerEmail: delEmail,
          customerName: delCustomerName,
          advisorName: delAdvisorName,
          date: rawDelAppt?.date,
          startTime: rawDelAppt?.start_time,
          endTime: rawDelAppt?.end_time,
          eventTypeTitle: delEventType?.title || 'Termin',
          source: rawDelAppt?.source || null,
        });
      }
    } catch (err) {
      console.warn('[Delete cancellation] notification error:', (err as any)?.message);
    }

    // Remove related CRM lead-tracking activity entries for this appointment (best-effort)
    try {
      const customerId = rawDelAppt?.customer_id as string | null;
      let trackingQuery = this.supabase
        .from('lead_tracking')
        .select('id, activity')
        .ilike('activity', `%${id}%`);

      if (customerId) {
        trackingQuery = trackingQuery.eq('user_id', customerId);
      }

      const { data: trackingRows, error: trackingFetchError } = await trackingQuery;

      if (trackingFetchError) {
        console.warn(
          '[Delete lead_tracking] fetch error:',
          trackingFetchError.message,
        );
      } else if (trackingRows?.length) {
        const trackingIdsToDelete = trackingRows
          .filter((row: any) => {
            const activity = String(row?.activity || '');
            return (
              activity.includes(`data-appointment-id=\"${id}\"`) ||
              activity.includes(`Appointment ID: ${id}`)
            );
          })
          .map((row: any) => String(row.id))
          .filter(Boolean);

        if (trackingIdsToDelete.length > 0) {
          const { error: trackingDeleteError } = await this.supabase
            .from('lead_tracking')
            .delete()
            .in('id', trackingIdsToDelete);

          if (trackingDeleteError) {
            console.warn(
              '[Delete lead_tracking] delete error:',
              trackingDeleteError.message,
            );
          }
        }
      }
    } catch (leadTrackingCleanupError) {
      console.warn(
        '[Delete lead_tracking] cleanup error:',
        (leadTrackingCleanupError as any)?.message || leadTrackingCleanupError,
      );
    }

    const { error } = await this.supabase
      .from('appointments')
      .delete() // Use delete instead of update
      .eq('id', id);

    if (error) throw error;
  }

  getDuration(appointment: IAppointment): string {
    if (!appointment.appointment) return '';

    const start = new Date(`${appointment.date}T${appointment.start_time}`);
    const end = new Date(`${appointment.date}T${appointment.end_time}`);
    const duration = end.getTime() - start.getTime();

    const hours = Math.floor(duration / (1000 * 60 * 60));
    const minutes = Math.floor((duration % (1000 * 60 * 60)) / (1000 * 60));

    if (hours > 0) {
      return `${hours} hours ${minutes} minutes`;
    }
    return `${minutes} minutes`;
  }

  private escapeHtml(value: string): string {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  private formatAppointmentDateShort(dateValue: string | Date): string {
    const value = dateValue instanceof Date ? dateValue : new Date(dateValue);
    if (Number.isNaN(value.getTime())) return String(dateValue);
    return value.toLocaleDateString('de-DE', {
      day: '2-digit',
      month: '2-digit',
      year: '2-digit',
    });
  }

  private normalizeTimeForDisplay(timeValue: string): string {
    if (!timeValue) return '';
    const [hours = '00', minutes = '00'] = String(timeValue).split(':');
    return `${hours}:${minutes}`;
  }

  private resolveAppointmentLocationLabel(params: {
    source?: string | null;
    city?: string | null;
    link?: string | null;
  }): string {
    const sourceLabel = String(params.source || '').trim();
    const normalizedSource = sourceLabel.toLowerCase();

    const resolvePlatformFromLink = (linkValue?: string | null): string | null => {
      if (!linkValue) return null;

      const normalizedLink = String(linkValue).trim().toLowerCase();
      if (!normalizedLink) return null;

      if (normalizedLink.includes('zoom.us')) return 'Zoom';
      if (normalizedLink.includes('meet.google.')) return 'Google Meet';
      if (
        normalizedLink.includes('teams.microsoft.') ||
        normalizedLink.includes('teams.live.') ||
        normalizedLink.includes('teams.')
      ) {
        return 'Microsoft Teams';
      }

      return null;
    };

    if (normalizedSource.includes('office')) {
      return params.city || 'Vor Ort';
    }
    if (
      normalizedSource.includes('phone') ||
      normalizedSource.includes('telefon')
    ) {
      return 'Telefon';
    }

    if (normalizedSource.includes('zoom')) return 'Zoom';
    if (normalizedSource.includes('google') && normalizedSource.includes('meet')) {
      return 'Google Meet';
    }
    if (normalizedSource.includes('teams')) return 'Microsoft Teams';

    if (
      sourceLabel &&
      !normalizedSource.includes('online') &&
      !normalizedSource.includes('video')
    ) {
      return sourceLabel;
    }

    const platformFromLink = resolvePlatformFromLink(params.link);
    if (platformFromLink) {
      return platformFromLink;
    }

    if (params.link) {
      return 'Online';
    }
    if (sourceLabel) {
      return sourceLabel;
    }
    if (params.city) {
      return params.city;
    }
    return 'Unbekannt';
  }

  private buildCrmLeadOverviewActivityHtml(params: {
    advisorName: string;
    customerName: string;
    title: string;
    locationLabel: string;
    date: string | Date;
    startTime: string;
    endTime?: string;
    appointmentId: string;
  }): string {
    const dateSource =
      params.date instanceof Date
        ? params.date.toISOString().split('T')[0]
        : String(params.date || '');
    const formattedDate = this.formatAppointmentDateShort(params.date);
    const startTimeLabel = this.normalizeTimeForDisplay(params.startTime);
    const dateTimeLabel = `${formattedDate} - ${startTimeLabel} Uhr`;

    const safeAppointmentId = this.escapeHtml(params.appointmentId || '');
    const safeTitle = this.escapeHtml(params.title || 'Termin');
    const safeCustomerName = this.escapeHtml(params.customerName || 'Kunde');
    const safeAdvisorName = this.escapeHtml(params.advisorName || 'Finanzberater');
    const safeLocation = this.escapeHtml(params.locationLabel || 'Unbekannt');
    const safeDate = this.escapeHtml(dateSource);
    const safeStartTime = this.escapeHtml(params.startTime || '');
    const safeEndTime = this.escapeHtml(params.endTime || '');
    const safeDateTimeLabel = this.escapeHtml(dateTimeLabel);

    return `
<div class="relative mb-6" data-activity-type="appointment-booked" data-appointment-id="${safeAppointmentId}" data-appointment-title="${safeTitle}" data-customer-name="${safeCustomerName}" data-location-label="${safeLocation}" data-appointment-date="${safeDate}" data-start-time="${safeStartTime}" data-end-time="${safeEndTime}" data-date-time-label="${safeDateTimeLabel}">
  <div class="absolute left-4 -ml-2 h-4 w-4 rounded-full bg-green-500 border-4 border-white"></div>
  <div class="ml-12 bg-gray-50 p-4 rounded shadow-sm">
    <div class="flex items-center justify-between mb-2">
      <p class="font-bold mr-2">Appointment booked</p>
      <span class="bg-green-500 text-white px-2 py-0.5 rounded text-xs">CRM Auto Entry</span>
    </div>
    <p class="text-sm text-gray-600"><span class="font-semibold">Meeting title:</span> ${safeTitle}</p>
    <p class="text-sm text-gray-600"><span class="font-semibold">Guest:</span> ${safeCustomerName}</p>
    <p class="text-sm text-gray-600"><span class="font-semibold">Location:</span> ${safeLocation}</p>
    <p class="text-sm text-gray-600"><span class="font-semibold">Date:</span> ${safeDateTimeLabel}</p>
    <p class="text-xs text-gray-500 mt-2">Advisor: ${safeAdvisorName}</p>
    <p class="text-xs text-gray-400 mt-1">Appointment ID: ${safeAppointmentId}</p>
  </div>
</div>`;
  }

  private async createCrmLeadOverviewEntry(params: {
    customerId: string;
    advisorName: string;
    customerName: string;
    title: string;
    locationLabel: string;
    date: string | Date;
    startTime: string;
    endTime?: string;
    appointmentId: string;
  }): Promise<void> {
    const activity = this.buildCrmLeadOverviewActivityHtml(params);

    const { error } = await this.supabase.from('lead_tracking').insert({
      user_id: params.customerId,
      activity,
    });

    if (error) {
      throw error;
    }
  }

async getFutureAppointments(userId: string) {
  try {
    const today = new Date().toISOString().split('T')[0];
    
      const { data, error } = await this.supabase
      .from('appointments')
      .select('*, created_by(*), customer_id(*), event_type:event_types(*), meetings:event_types(*), pipelines(*, stages(*))')
      .or(`created_by.eq.${userId},customer_id.eq.${userId}`)
      .gte('date', today)
      .neq('status', 'cancelled')
      .order('date', { ascending: true })
      .order('start_time', { ascending: true });

    if (error) {
      console.error('Error fetching future appointments:', error);
      throw error;
    }

    return data || [];
  } catch (error) {
    console.error('Error in getFutureAppointments:', error);
    throw error;
  }
}


  async getAppointmentsByAdvisorId(advisorId: string) {
    try {
      console.log('Fetching appointments for advisor:', advisorId);

      const { data, error } = await this.supabase
        .from('appointments')
        .select('*, created_by(*), customer_id(*), event_type:event_types(*), meetings:event_types(*), pipelines(*, stages(*))')
        .eq('created_by', advisorId)
        .neq('status', 'cancelled')
        .order('date', { ascending: true })
        .order('start_time', { ascending: true });

      if (error) {
        console.error('Supabase error:', error);
        throw new Error(`Database error: ${error.message}`);
      }

      console.log(`Found ${data?.length || 0} appointments`);
      return data || [];

    } catch (error) {
      console.error('Error in getAppointmentsByAdvisorId:', error);
    }
  }

async getCompletedAppointments(userId: string, startDate?: string, endDate?: string) {
  try {
    let query = this.supabase
      .from('appointments')
      .select('*, created_by(*), customer_id(*), event_type:event_types(*), meetings:event_types(*), pipelines(*, stages(*))')
      .or(`created_by.eq.${userId},customer_id.eq.${userId}`)
      .eq('status', 'completed');

    if (startDate) {
      query = query.gte('date', startDate);
    }

    if (endDate) {
      query = query.lte('date', endDate);
    }

    const { data, error } = await query
      .order('date', { ascending: false })
      .order('start_time', { ascending: false });

    if (error) {
      console.error('Error fetching completed appointments:', error);
      throw error;
    }

    return data || [];
  } catch (error) {
    console.error('Error in getCompletedAppointments:', error);
    throw error;
  }
}

  private async checkForAppointmentOverlap(
    advisorId: string,
    customerId: string,
    date: Date,
    startTime: string,
    endTime: string,
  ): Promise<boolean> {
    const formattedDate = new Date(date).toISOString().split('T')[0];

    const { data: advisorAppointments } = await this.supabase
      .from('appointments')
      .select('*')
      .eq('date', formattedDate)
      .eq('is_deleted', false)
      .neq('status', 'cancelled')
      .eq('created_by', advisorId);

    const { data: customerAppointments } = await this.supabase
      .from('appointments')
      .select('*')
      .eq('date', formattedDate)
      .eq('is_deleted', false)
      .neq('status', 'cancelled')
      .eq('customer_id', customerId);

    const data = [
      ...(advisorAppointments || []),
      ...(customerAppointments || []),
    ];

    if (!data || data.length === 0) {
      return false;
    }

    const newStartMinutes = this.timeToMinutes(startTime);
    const newEndMinutes = this.timeToMinutes(endTime);

    return data.some((appointment) => {
      const existingStartMinutes = this.timeToMinutes(appointment.start_time);
      const existingEndMinutes = this.timeToMinutes(appointment.end_time);

      return (
        (newStartMinutes >= existingStartMinutes &&
          newStartMinutes < existingEndMinutes) ||
        (newEndMinutes > existingStartMinutes &&
          newEndMinutes <= existingEndMinutes) ||
        (newStartMinutes <= existingStartMinutes &&
          newEndMinutes >= existingEndMinutes)
      );
    });
  }

  private timeToMinutes(timeStr: string): number {
    const [hours, minutes] = timeStr.split(':').map(Number);
    return hours * 60 + minutes;
  }
}