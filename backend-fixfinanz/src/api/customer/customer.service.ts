import {
  Injectable,
  Logger,
  NotFoundException,
  ConflictException,
  InternalServerErrorException,
  BadRequestException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseClient, createClient } from '@supabase/supabase-js';
import { EmailService } from '../email/email.service';
import { ICustomer } from '@api/types/customer.types';
import { randomUUID } from 'crypto';
import { UpdateCustomerDto } from './dto/update-customer.dto';
import { UpdateCustomerComprehensiveDto } from './dto/update-customer-comprehensive.dto';
import { CustomerResponseDto } from './dto/customer-response.dto';
import { CustomerComprehensiveResponseDto } from './dto/customer-comprehensive-response.dto';
import {
  TransferCustomersToAgencyStageDto,
  TransferCustomersResponseDto,
} from './dto/transfer-customers-to-agency-stage.dto';
import { CreateCustomerDto } from './dto/create-customer.dto';
import { SetReminderDto } from './dto/set-reminder.dto';
import { isFinancialAdvisorRole } from '@api/types/role-helpers';

@Injectable()
export class CustomerService {
  private readonly logger = new Logger(CustomerService.name);
  private readonly supabase: SupabaseClient;

  constructor(
    private configService: ConfigService,
    private emailService: EmailService,
  ) {
    const supabaseUrl = this.configService.getOrThrow<string>('SUPABASE_URL');
    const supabaseServiceKey =
      this.configService.getOrThrow<string>('SUPABASE_SECRET');

    this.supabase = createClient(supabaseUrl, supabaseServiceKey);
  }

  /**
   * Internal helper to generate + persist an invitation token for a given
   * customer row and send the actual invitation email.
   */
  private async createInvitationForCustomer(
    customer: any,
    leadUserIdOverride?: string,
  ): Promise<{ message: string; token: string }> {
    if (!customer?.users?.lead_email) {
      this.logger.warn(
        `Skipping invitation – missing lead_email for customer ${customer?.id}`,
      );
      throw new BadRequestException('Lead email not found for invitation');
    }

    const crypto = await import('crypto');
    const invitationToken = crypto.randomBytes(32).toString('hex');

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    const nowIso = new Date().toISOString();
    const updatePayload = {
      invitation_token: invitationToken,
      invitation_sent_at: nowIso,
      invitation_expires_at: expiresAt.toISOString(),
      // Do NOT touch customers.invitation_status here; different deployments use
      // different enum values, and the presence of a valid token + timestamps is
      // enough for the UI to know an invitation was sent.
      updated_at: nowIso,
    };

    // First try updating by customers.id (normal path)
    let { error: updateError } = await this.supabase
      .from('customers')
      .update(updatePayload)
      .eq('id', customer.id);

    // If that fails (e.g. mismatched id in older data), fall back to user_id
    if (updateError) {
      this.logger.warn(
        `createInvitationForCustomer: failed to update by id=${customer.id} (code=${(updateError as any)?.code}), falling back to user_id=${customer?.user_id}`,
      );

      const fallback = await this.supabase
        .from('customers')
        .update(updatePayload)
        .eq('user_id', customer?.user_id)
        .select('id')
        .maybeSingle();

      updateError = fallback.error as any;
      if (!updateError && fallback.data) {
        // Align the in-memory customer id with the row we actually updated.
        customer.id = (fallback.data as any).id;
      }
    }

    if (updateError) {
      const code = (updateError as any)?.code || 'unknown';
      const msg = (updateError as any)?.message || String(updateError);
      this.logger.error(
        `Error storing invitation token for customer identifier=${customer.id} (code=${code}): ${msg}`,
      );
      throw new InternalServerErrorException(
        `Failed to store invitation token (code=${code}, message=${msg})`,
      );
    }

    const frontendUrl =
      this.configService.get<string>('FRONTEND_URL') || 'http://localhost:3002';
    const safeFrontendUrl = frontendUrl.replace(/\/$/, '');
    // Use type=User so the public registration flow on the frontend routes
    // into the invitation completion screen (CompleteRegistrationForm).
    const invitationUrl = `${safeFrontendUrl}/registration?type=User&token=${invitationToken}`;

    // Resolve lead user id (the unregistered lead user) so we can attach
    // tracking information and activity logs to the correct pipeline lead.
    const leadUserId: string | null =
      leadUserIdOverride || customer?.user_id || null;

    // Determine pipeline_id from the related user (if available). CEO campaigns
    // are always attached to a specific advisor pipeline, and that pipeline can
    // have its own "CEO leads" customer template whose subject we want to reuse
    // for the magic registration email.
    const rawUser = customer?.users;
    const userRow = Array.isArray(rawUser) ? rawUser[0] : rawUser;
    const pipelineId: string | undefined = userRow?.pipeline_id || undefined;
    const leadEmail: string = userRow?.lead_email || customer.users.lead_email;
    const firstName: string | undefined = userRow?.first_name;
    const lastName: string | undefined = userRow?.last_name;
    const customerName: string | undefined =
      [firstName, lastName]
        .filter((v) => v && String(v).trim().length > 0)
        .join(' ')
        .trim() || undefined;

    const normalizedName = customerName?.trim().toLowerCase();
    const defaultCustomerName =
      normalizedName && normalizedName !== 'unknown' ? customerName : 'Kunde';

    const resolveCeoSubjectPlaceholders = (
      template: string | undefined,
    ): string | undefined => {
      if (!template) return undefined;

      // Always provide a concrete string to String.replace so TypeScript picks
      // the (searchValue, replaceValue) overload instead of the callback
      // overload. When no usable name exists we just replace with an empty
      // string so the subject stays readable.
      const name: string = defaultCustomerName || '';

      return template
        .replace(/\[customer_name\]/gi, name)
        .replace(/\{customerName\}/g, name)
        .replace(/\[lead_name\]/gi, name)
        .replace(/\{leadName\}/g, name);
    };

    // Try to load a CEO leads customer template to get an editable subject.
    // 1) Prefer a pipeline-specific template (what you edit in the pipeline
    //    notification settings UI).
    // 2) If none exists, fall back to a global default CEO template
    //    (pipeline_id IS NULL).
    let ceoSubject: string | undefined;

    // Helper to safely extract a title from a notification_templates row
    const extractTitle = (row: any | null | undefined): string | undefined => {
      if (!row) return undefined;
      const t = row.title;
      return t && String(t).trim().length > 0 ? String(t) : undefined;
    };

    if (pipelineId) {
      const { data: ceoTemplate, error: ceoError } = await this.supabase
        .from('notification_templates')
        .select('title, pipeline_id, is_enabled, is_default')
        .eq('pipeline_id', pipelineId)
        .eq('category', 'ceo_lead_notification')
        .eq('type', 'for_customer')
        .maybeSingle();

      if (!ceoError) {
        ceoSubject = extractTitle(ceoTemplate);
      }
    }

    // Fallback: use a global default CEO template if no pipeline-specific title
    // was found. This allows you to control the subject even if the pipeline
    // has no dedicated CEO template.
    if (!ceoSubject) {
      const { data: defaultCeoTemplate } = await this.supabase
        .from('notification_templates')
        .select('title, pipeline_id, is_enabled, is_default')
        .is('pipeline_id', null)
        .eq('category', 'ceo_lead_notification')
        .eq('type', 'for_customer')
        .eq('is_default', true)
        .maybeSingle();

      ceoSubject = extractTitle(defaultCeoTemplate);
    }

    // Apply simple placeholder resolution for the CEO subject so tokens like
    // [customer_name] are replaced with the actual CEO name.
    ceoSubject = resolveCeoSubjectPlaceholders(ceoSubject);

    // For CEO leads we send a dedicated MitarbeiterPro invitation email. The
    // same invitationUrl is used as the magic registration link that brings
    // the user to the password setup/confirmation screen.
    const leadType = customer?.lead_type;
    if (typeof leadType === 'string' && leadType.toLowerCase() === 'ceo') {
      // --- CEO Registrierungseinladung mit vollwertigem Tracking (email_outbox + SendGrid) ---
      const subjectForEmail =
        ceoSubject && ceoSubject.trim().length > 0
          ? ceoSubject.trim()
          : 'Dein kostenloser Mitarbeiter-Check - MitarbeiterPro';

      // Create email_outbox entry so we can track delivered/opened/clicked via
      // SendGrid webhooks, just like regular lead notifications.
      const outboxId = randomUUID();
      try {
        await this.supabase.from('email_outbox').insert([
          {
            id: outboxId,
            user_id: leadUserId, // owner is the lead user; advisors see activity via lead_tracking
            template_id: null,
            category: 'ceo_lead_notification',
            type: 'for_customer',
            recipient_email: leadEmail,
            cc_emails: [],
            title: subjectForEmail,
            body: 'CEO Registrierungseinladung (MitarbeiterPro)',
            status: 'queued',
            error_message: null,
            lead_user_id: leadUserId,
          },
        ]);
      } catch (e) {
        this.logger.warn(
          `Failed to create email_outbox entry for CEO invitation of customer ${customer.id}: ${e instanceof Error ? e.message : String(e)}`,
        );
      }

      // Actually send the CEO invitation email with magic registration link.
      try {
        await this.emailService.sendCeoMagicRegistrationEmail(
          leadEmail,
          invitationUrl,
          subjectForEmail,
          outboxId && leadUserId
            ? {
                outboxId,
                leadUserId,
              }
            : undefined,
          customerName,
        );

        // Mark as sent in email_outbox and log a visible activity entry for the
        // pipeline lead so the advisor can see the registration email went out.
        if (outboxId) {
          const sentAtIso = new Date().toISOString();
          await this.supabase
            .from('email_outbox')
            .update({
              status: 'sent',
              last_event: 'sent',
              last_event_at: sentAtIso,
              error_message: null,
            })
            .eq('id', outboxId);

          if (leadUserId) {
            const activityHtml = this.buildLeadEmailActivityHtml({
              title: 'Registrierungs-E-Mail an CEO',
              message: `Registrierungs-E-Mail (MitarbeiterPro) wurde erfolgreich an ${leadEmail} gesendet.`,
            });

            await this.supabase.from('lead_tracking').insert([
              {
                user_id: leadUserId,
                activity: activityHtml,
              },
            ]);
          }
        }
      } catch (error: any) {
        this.logger.error(
          `Failed to send CEO invitation email for customer ${customer.id}: ${error?.message || error}`,
        );

        if (outboxId) {
          await this.supabase
            .from('email_outbox')
            .update({
              status: 'error',
              last_event: 'error',
              last_event_at: new Date().toISOString(),
              error_message: error?.message || 'Unknown error',
            })
            .eq('id', outboxId);
        }

        // Surface a clear error so the API caller knows the email failed
        throw new InternalServerErrorException(
          error?.message || 'Failed to send CEO invitation email',
        );
      }
    } else {
      // Legacy/default invitation for non-CEO leads
      await this.emailService.sendInvitationEmail(
        customer.users.lead_email,
        invitationUrl,
      );
    }

    this.logger.log(`Invitation sent to customer ${customer.id}`);

    return {
      message: 'Invitation sent successfully',
      token: invitationToken,
    };
  }

  async createCustomer(
    createCustomerDto: CreateCustomerDto,
  ): Promise<CustomerResponseDto> {
    try {
      // Check if customer already exists for this user
      const { data: existingCustomer, error: fetchError } = await this.supabase
        .from('customers')
        .select('*')
        .eq('user_id', createCustomerDto.user_id)
        .maybeSingle();

      if (existingCustomer) {
        throw new ConflictException(
          `Customer already exists for user: ${createCustomerDto.user_id}`,
        );
      }

      // Get user data to generate deal_name
      const { data: userData, error: userError } = await this.supabase
        .from('users')
        .select('first_name, last_name')
        .eq('id', createCustomerDto.user_id)
        .single();

      if (userError || !userData) {
        throw new NotFoundException(
          `User not found: ${createCustomerDto.user_id}`,
        );
      }

      const now = new Date().toISOString();

      // Auto-generate deal_name from user's first and last name
      let dealName = '';
      if (userData.first_name && userData.last_name) {
        dealName = `${userData.first_name} ${userData.last_name} - Deal`;
      } else if (userData.first_name) {
        dealName = `${userData.first_name} - Deal`;
      } else if (userData.last_name) {
        dealName = `${userData.last_name} - Deal`;
      }

      this.logger.debug(`lead platfrom: ${createCustomerDto.platform}`);

      // Create new customer
      const { data, error } = await this.supabase
        .from('customers')
        .insert({
          ...createCustomerDto,
          deal_name: dealName, // Auto-generated deal name
          status: 'Terminiert',
          invitation_status: createCustomerDto.invitation_status || null,
          news:
            createCustomerDto.news !== undefined ? createCustomerDto.news : '',
          manual:
            createCustomerDto.manual !== undefined
              ? createCustomerDto.manual
              : false,
          platform: createCustomerDto.platform,
          reminder_sent:
            createCustomerDto.reminder_sent !== undefined
              ? createCustomerDto.reminder_sent
              : false,
          transferred:
            createCustomerDto.transferred !== undefined
              ? createCustomerDto.transferred
              : false,
          created_at: now,
          updated_at: now,
        })
        .select()
        .single();

      if (error) {
        this.logger.error(`Error creating customer: ${error.message}`);
        if (error.code === '23505') {
          throw new ConflictException(
            'A customer with this information already exists',
          );
        }
        throw new InternalServerErrorException('Failed to create customer');
      }

      this.logger.debug(
        `Customer created successfully with auto-generated deal_name: ${dealName}`,
      );
      return data;
    } catch (error) {
      if (
        error instanceof ConflictException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }
      this.logger.error(`Unexpected error creating customer: ${error.message}`);
      throw new InternalServerErrorException('Failed to create customer');
    }
  }

  async getCustomer(userId: string): Promise<CustomerResponseDto> {
    this.logger.log(`getCustomer – start userId=${userId}`);
    try {
      const { data, error } = await this.supabase
        .from('customers')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();

      if (error) {
        this.logger.error(
          `getCustomer – Supabase error userId=${userId} code=${error.code} message=${error.message} details=${(error as any)?.details} hint=${(error as any)?.hint}`,
        );
        throw new NotFoundException(`Customer not found for user: ${userId}`);
      }

      if (!data) {
        this.logger.warn(`getCustomer – no customer row found userId=${userId}`);
      } else {
        this.logger.log(`getCustomer – success userId=${userId} customerId=${data.id}`);
      }

      return data;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(
        `getCustomer – unexpected error userId=${userId} error=${(error as Error)?.message}`,
        (error as Error)?.stack,
      );
      throw new NotFoundException(`Customer not found for user: ${userId}`);
    }
  }

  async updateCustomer(
    userId: string,
    updateCustomerDto: UpdateCustomerDto,
  ): Promise<CustomerResponseDto> {
    this.logger.log(
      `updateCustomer – start userId=${userId} payload=${JSON.stringify(updateCustomerDto)}`,
    );
    try {
      // Ensure a customer row exists for this user. In some environments (e.g. live)
      // the row might not have been created yet, while local dev has seed data.
      const { data: existingCustomer, error: fetchError } = await this.supabase
        .from('customers')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();

      if (fetchError && fetchError.code !== 'PGRST116') {
        // PGRST116 = "Results contain 0 rows" for maybeSingle; treat others as real errors
        this.logger.error(
          `updateCustomer – fetch failed userId=${userId} code=${fetchError.code} message=${fetchError.message} details=${(fetchError as any)?.details} hint=${(fetchError as any)?.hint}`,
        );
        throw new InternalServerErrorException(
          'Failed to load customer profile',
        );
      }

      // If no customer exists yet, create one on-the-fly using the provided data
      if (!existingCustomer) {
        this.logger.warn(`updateCustomer – no customer row found, auto-creating userId=${userId}`);
        const now = new Date().toISOString();
        const { data: created, error: createError } = await this.supabase
          .from('customers')
          .insert({
            user_id: userId,
            ...updateCustomerDto,
            created_at: now,
            updated_at: now,
          })
          .select()
          .single();

        if (createError) {
          this.logger.error(
            `updateCustomer – auto-create failed userId=${userId} code=${createError.code} message=${createError.message} details=${(createError as any)?.details} hint=${(createError as any)?.hint} payload=${JSON.stringify(updateCustomerDto)}`,
          );
          if (createError.code === '23505') {
            throw new ConflictException(
              'A customer with this information already exists',
            );
          }
          throw new InternalServerErrorException(
            'Failed to create customer profile',
          );
        }

        this.logger.log(`updateCustomer – auto-created customer for userId=${userId} customerId=${(created as any)?.id}`);
        return created;
      }

      // Update existing customer
      this.logger.log(
        `updateCustomer – updating existing customer userId=${userId} customerId=${existingCustomer.id} payload=${JSON.stringify(updateCustomerDto)}`,
      );

      const { data, error } = await this.supabase
        .from('customers')
        .update({
          ...updateCustomerDto,
          updated_at: new Date().toISOString(),
        })
        .eq('user_id', userId)
        .select()
        .single();

      if (error) {
        this.logger.error(
          `updateCustomer – Supabase update failed userId=${userId} customerId=${existingCustomer.id} code=${error.code} message=${error.message} details=${(error as any)?.details} hint=${(error as any)?.hint} payload=${JSON.stringify(updateCustomerDto)}`,
        );
        if (error.code === '23505') {
          throw new ConflictException(
            'A customer with this information already exists',
          );
        }
        throw new InternalServerErrorException('Failed to update customer');
      }

      this.logger.log(`updateCustomer – success userId=${userId} customerId=${(data as any)?.id}`);
      return data;
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof ConflictException ||
        error instanceof InternalServerErrorException
      ) {
        throw error;
      }
      this.logger.error(
        `updateCustomer – unexpected error userId=${userId} error=${(error as Error)?.message}`,
        (error as Error)?.stack,
      );
      throw new InternalServerErrorException('Failed to update customer');
    }
  }

  async getAllCustomers(
    consultantId?: string,
    status?: string,
    limit: number = 10,
    offset: number = 0,
  ): Promise<{ customers: ICustomer[]; total: number }> {
    try {
      let query = this.supabase
        .from('customers')
        .select('*', { count: 'exact' });

      if (consultantId) {
        query = query.eq('consultant_id', consultantId);
      }

      if (status) {
        query = query.eq('status', status);
      }

      const { data, error, count } = await query
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);

      if (error) {
        this.logger.error(`Error fetching customers: ${error.message}`);
        throw new InternalServerErrorException('Failed to fetch customers');
      }

      return {
        customers: data,
        total: count || 0,
      };
    } catch (error) {
      this.logger.error(
        `Unexpected error fetching customers: ${error.message}`,
      );
      throw new InternalServerErrorException('Failed to fetch customers');
    }
  }

  async getCustomerById(id: string): Promise<CustomerResponseDto> {
    try {
      const { data, error } = await this.supabase
        .from('customers')
        .select('*')
        .eq('id', id)
        .single();

      if (error) {
        this.logger.error(`Error fetching customer by ID: ${error.message}`);
        throw new NotFoundException(`Customer not found with ID: ${id}`);
      }

      return data;
    } catch (error) {
      this.logger.error(
        `Unexpected error fetching customer by ID: ${error.message}`,
      );
      throw new NotFoundException(`Customer not found with ID: ${id}`);
    }
  }

  async assignConsultant(
    customerId: string,
    consultantId: string,
  ): Promise<CustomerResponseDto> {
    try {
      const { data, error } = await this.supabase
        .from('customers')
        .update({
          consultant_id: consultantId,
          updated_at: new Date().toISOString(),
        })
        .eq('id', customerId)
        .select()
        .single();

      if (error) {
        this.logger.error(`Error assigning consultant: ${error.message}`);
        throw new InternalServerErrorException('Failed to assign consultant');
      }

      return data;
    } catch (error) {
      this.logger.error(
        `Unexpected error assigning consultant: ${error.message}`,
      );
      throw new InternalServerErrorException('Failed to assign consultant');
    }
  }

  async setConsultantForUser(
    userId: string,
    consultantId: string,
  ): Promise<CustomerResponseDto> {
    // Validate advisor exists and has a financial-advisor role
    const { data: advisor, error: advisorError } = await this.supabase
      .from('users')
      .select('id, role')
      .eq('id', consultantId)
      .maybeSingle();

    if (advisorError || !advisor) {
      throw new BadRequestException('Financial advisor not found');
    }

    if (!isFinancialAdvisorRole(advisor.role)) {
      throw new BadRequestException('Selected user is not a financial advisor');
    }

    // Ensure customer row exists
    const { data: existingCustomer, error: existingCustomerError } =
      await this.supabase
        .from('customers')
        .select('id')
        .eq('user_id', userId)
        .maybeSingle();

    if (existingCustomerError && existingCustomerError.code !== 'PGRST116') {
      throw new InternalServerErrorException(
        'Failed to validate customer profile',
      );
    }

    if (!existingCustomer) {
      const { error: createError } = await this.supabase
        .from('customers')
        .insert({ user_id: userId, consultant_id: consultantId });

      if (createError) {
        this.logger.error(
          `Error creating customer for user ${userId}: ${createError.message}`,
        );
        throw new InternalServerErrorException(
          'Failed to create customer profile',
        );
      }
    }

    const { data, error } = await this.supabase
      .from('customers')
      .update({
        consultant_id: consultantId,
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', userId)
      .select()
      .single();

    if (error) {
      this.logger.error(
        `Error updating consultant for user ${userId}: ${error.message}`,
      );
      throw new InternalServerErrorException(
        'Failed to update assigned financial advisor',
      );
    }

    return data;
  }

  async updateInvitationStatus(
    customerId: string,
    status: string,
  ): Promise<CustomerResponseDto> {
    try {
      const now = new Date().toISOString();

      // First try updating by primary key (customers.id)
      let { data, error } = await this.supabase
        .from('customers')
        .update({
          invitation_status: status,
          updated_at: now,
        })
        .eq('id', customerId)
        .select()
        .maybeSingle();

      // If no row was updated via id (or PGRST116 = no rows), fall back to
      // treating the identifier as users.id (user_id foreign key) for
      // robustness with older callers.
      const isNoRowError = error && (error as any).code === 'PGRST116';
      if ((!data && !error) || isNoRowError) {
        this.logger.warn(
          `updateInvitationStatus: no customer found for id=${customerId}, falling back to user_id`,
        );

        const fallback = await this.supabase
          .from('customers')
          .update({
            invitation_status: status,
            updated_at: now,
          })
          .eq('user_id', customerId)
          .select()
          .maybeSingle();

        data = fallback.data;
        error = fallback.error as any;
      }

      if (error || !data) {
        this.logger.error(
          `Error updating invitation status for customerId=${customerId}: ${error?.message}`,
        );
        throw new InternalServerErrorException(
          'Failed to update invitation status',
        );
      }

      return data;
    } catch (error: any) {
      this.logger.error(
        `Unexpected error updating invitation status for customerId=${customerId}: ${error?.message || error}`,
      );
      throw new InternalServerErrorException(
        'Failed to update invitation status',
      );
    }
  }

  async setReminder(
    setReminderDto: SetReminderDto,
  ): Promise<CustomerResponseDto> {
    try {
      const now = new Date();
      const reminderDateTime = new Date(now);

      if (setReminderDto.duration_type === 'hours') {
        reminderDateTime.setHours(now.getHours() + setReminderDto.duration);
      } else {
        reminderDateTime.setMinutes(now.getMinutes() + setReminderDto.duration);
      }

      const { data, error } = await this.supabase
        .from('customers')
        .update({
          reminder_datetime: reminderDateTime.toISOString(),
          reminder_sent: false,
          updated_at: now.toISOString(),
        })
        .eq('user_id', setReminderDto.user_id)
        .select()
        .single();

      if (error) {
        this.logger.error(`Error setting reminder: ${error.message}`);
        throw new InternalServerErrorException('Failed to set reminder');
      }

      return data;
    } catch (error) {
      this.logger.error(`Unexpected error setting reminder: ${error.message}`);
      throw new InternalServerErrorException('Failed to set reminder');
    }
  }

  async updateCustomerComprehensive(
    userId: string,
    updateDto: UpdateCustomerComprehensiveDto,
  ): Promise<CustomerComprehensiveResponseDto> {
    try {
      this.logger.debug(
        `Starting comprehensive customer update for user: ${userId}`,
      );

      // First, check if the user exists
      const { data: userExists, error: userCheckError } = await this.supabase
        .from('users')
        .select('*')
        .eq('id', userId)
        .single();

      if (userCheckError || !userExists) {
        this.logger.error(`User not found: ${userId}`);
        throw new NotFoundException(
          'Benutzer nicht gefunden. Bitte überprüfen Sie die Benutzer-ID.',
        );
      }

      // Then check if customer exists for this user
      const { data: existingCustomer, error: fetchError } = await this.supabase
        .from('customers')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();

      if (fetchError) {
        this.logger.error(`Error fetching customer: ${fetchError.message}`);
        throw new InternalServerErrorException(
          'Fehler beim Abrufen der Kundendaten.',
        );
      }

      if (!existingCustomer) {
        this.logger.error(`No customer found for user: ${userId}`);
        throw new NotFoundException(
          'Kein Kunde für diesen Benutzer gefunden. Möglicherweise wurde noch kein Kundenprofil erstellt.',
        );
      }

      const now = new Date().toISOString();
      const userUpdateData: any = {};
      const customerUpdateData: any = {};
      let stageUpdateNeeded = false;

      // Prepare user table updates
      if (updateDto.first_name !== undefined)
        userUpdateData.first_name = updateDto.first_name;
      if (updateDto.last_name !== undefined)
        userUpdateData.last_name = updateDto.last_name;
      if (updateDto.lead_email !== undefined)
        userUpdateData.lead_email = updateDto.lead_email;
      if (updateDto.lead_phone !== undefined)
        userUpdateData.lead_phone = updateDto.lead_phone;

      // Prepare customer table updates
      if (updateDto.company_name !== undefined)
        customerUpdateData.company_name = updateDto.company_name;
      // Allow updating platform/source when provided
      if (updateDto.platform !== undefined)
        customerUpdateData.platform = updateDto.platform;
      // Allow updating status when provided
      if (updateDto.status !== undefined)
        customerUpdateData.status = updateDto.status;

      // Auto-generate deal_name if first_name or last_name is being updated
      if (
        updateDto.first_name !== undefined ||
        updateDto.last_name !== undefined
      ) {
        const currentFirstName = userExists.first_name;
        const currentLastName = userExists.last_name;

        const newFirstName =
          updateDto.first_name !== undefined
            ? updateDto.first_name
            : currentFirstName;
        const newLastName =
          updateDto.last_name !== undefined
            ? updateDto.last_name
            : currentLastName;

        // Generate deal_name if we have at least one name
        if (newFirstName && newLastName) {
          customerUpdateData.deal_name = `${newFirstName} ${newLastName} - Deal`;
        } else if (newFirstName) {
          customerUpdateData.deal_name = `${newFirstName} - Deal`;
        } else if (newLastName) {
          customerUpdateData.deal_name = `${newLastName} - Deal`;
        }
      }

      // Validate pipeline_id if provided
      if (updateDto.pipeline_id) {
        const { data: pipelineData, error: pipelineError } = await this.supabase
          .from('pipelines')
          .select('id, name')
          .eq('id', updateDto.pipeline_id)
          .eq('is_deleted', false)
          .single();

        if (pipelineError || !pipelineData) {
          this.logger.error(`Pipeline not found: ${updateDto.pipeline_id}`);
          throw new NotFoundException(
            'Die angegebene Pipeline wurde nicht gefunden oder ist nicht verfügbar.',
          );
        }
      }

      // Validate stage_id if provided
      if (updateDto.stage_id) {
        let stageQuery = this.supabase
          .from('stages')
          .select('id, name, pipeline_id')
          .eq('id', updateDto.stage_id)
          .eq('is_deleted', false);

        // If pipeline_id is also being updated, validate that stage belongs to the new pipeline
        if (updateDto.pipeline_id) {
          stageQuery = stageQuery.eq('pipeline_id', updateDto.pipeline_id);
        }

        const { data: stageData, error: stageError } =
          await stageQuery.single();

        if (stageError || !stageData) {
          this.logger.error(`Stage not found: ${updateDto.stage_id}`);
          throw new NotFoundException(
            'Die angegebene Stufe wurde nicht gefunden, ist nicht verfügbar oder gehört nicht zur ausgewählten Pipeline.',
          );
        }
        stageUpdateNeeded = true;
      }

      // Update users table if there are user fields to update
      if (Object.keys(userUpdateData).length > 0) {
        userUpdateData.updated_at = now;

        const { error: userError } = await this.supabase
          .from('users')
          .update(userUpdateData)
          .eq('id', userId);

        if (userError) {
          this.logger.error(`Error updating user data: ${userError.message}`);
          throw new InternalServerErrorException(
            'Fehler beim Aktualisieren der Benutzerdaten.',
          );
        }
      }

      // Update customers table if there are customer fields to update
      if (Object.keys(customerUpdateData).length > 0) {
        customerUpdateData.updated_at = now;

        const { error: customerError } = await this.supabase
          .from('customers')
          .update(customerUpdateData)
          .eq('user_id', userId);

        if (customerError) {
          this.logger.error(
            `Error updating customer data: ${customerError.message}`,
          );
          throw new InternalServerErrorException(
            `Fehler beim Aktualisieren der Kundendaten: ${customerError.message}`,
          );
        }
      }

      // Update customer stage if stage_id is provided
      if (stageUpdateNeeded) {
        // Check if customer already has a stage assignment
        const { data: existingStage, error: checkStageError } =
          await this.supabase
            .from('customer_stage')
            .select('id')
            .eq('customer_id', userId)
            .maybeSingle();

        if (checkStageError) {
          this.logger.error(
            `Error checking existing stage: ${checkStageError.message}`,
          );
          throw new InternalServerErrorException(
            'Fehler beim Überprüfen der aktuellen Kundenstufe.',
          );
        }

        if (existingStage) {
          // Update existing stage assignment
          const { error: updateStageError } = await this.supabase
            .from('customer_stage')
            .update({
              stage_id: updateDto.stage_id,
              updated_at: now,
            })
            .eq('customer_id', userId);

          if (updateStageError) {
            this.logger.error(
              `Error updating existing stage: ${updateStageError.message}`,
            );
            throw new InternalServerErrorException(
              'Fehler beim Aktualisieren der Kundenstufe.',
            );
          }
        } else {
          // Create new stage assignment only if none exists
          const { error: insertStageError } = await this.supabase
            .from('customer_stage')
            .insert({
              customer_id: userId,
              stage_id: updateDto.stage_id,
              created_at: now,
              updated_at: now,
            });

          if (insertStageError) {
            this.logger.error(
              `Error creating new stage assignment: ${insertStageError.message}`,
            );
            throw new InternalServerErrorException(
              'Fehler beim Zuweisen der neuen Kundenstufe.',
            );
          }
        }
      }

      // Fetch and return the updated customer data
      const { data: updatedData, error: fetchUpdatedError } =
        await this.supabase
          .from('customers')
          .select(
            `
        *,
        users(
          first_name,
          last_name,
          lead_email,
          lead_phone,
          customer_stage(
            stage_id,
            stages(
              id,
              name,
              pipeline_id,
              pipelines(
                id,
                name
              )
            )
          )
        )
      `,
          )
          .eq('user_id', userId)
          .single();

      if (fetchUpdatedError || !updatedData) {
        this.logger.error(
          `Error fetching updated customer data: ${fetchUpdatedError?.message}`,
        );
        throw new InternalServerErrorException(
          'Kunde wurde aktualisiert, aber beim Abrufen der aktualisierten Daten ist ein Fehler aufgetreten.',
        );
      }

      // Format the response
      const response: CustomerComprehensiveResponseDto = {
        id: updatedData.id,
        user_id: updatedData.user_id,
        first_name: updatedData.users?.first_name,
        last_name: updatedData.users?.last_name,
        lead_email: updatedData.users?.lead_email,
        lead_phone: updatedData.users?.lead_phone,
        website: updatedData.users?.website,
        company_name: updatedData.company_name,
        deal_name: updatedData.deal_name,
        consultant_id: updatedData.consultant_id,
        deal_id: updatedData.deal_id,
        stage_id: updatedData.users?.customer_stage?.[0]?.stage_id,
        stage_name: updatedData.users?.customer_stage?.[0]?.stages?.name,
        pipeline_id:
          updatedData.users?.customer_stage?.[0]?.stages?.pipeline_id,
        pipeline_name:
          updatedData.users?.customer_stage?.[0]?.stages?.pipelines?.name,
        created_at: updatedData.created_at,
        updated_at: updatedData.updated_at,
      };

      this.logger.debug(
        `Successfully updated comprehensive customer data for user: ${userId}`,
      );
      return response;
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof ConflictException ||
        error instanceof InternalServerErrorException
      ) {
        throw error;
      }

      this.logger.error(
        `Unexpected error updating customer comprehensively: ${error.message}`,
      );
      throw new InternalServerErrorException(
        'Ein unerwarteter Fehler ist beim Aktualisieren der Kundendaten aufgetreten.',
      );
    }
  }
  async transferCustomersToAgencyStage(
    transferDto: TransferCustomersToAgencyStageDto,
  ): Promise<TransferCustomersResponseDto> {
    try {
      this.logger.debug(
        `Starting transfer of ${transferDto.customer_ids.length} customers to agency stage`,
      );

      // Validate that the agency pipeline exists and is of type 'agency'
      const { data: pipelineData, error: pipelineError } = await this.supabase
        .from('pipelines')
        .select('id, name, type')
        .eq('id', transferDto.agency_pipeline_id)
        .eq('type', 'agency')
        .eq('is_deleted', false)
        .single();

      if (pipelineError || !pipelineData) {
        throw new NotFoundException(
          'Agency pipeline not found or is not of type "agency"',
        );
      }

      // Validate that the target stage exists and belongs to the agency pipeline
      const { data: stageData, error: stageError } = await this.supabase
        .from('stages')
        .select('id, name, pipeline_id')
        .eq('id', transferDto.target_stage_id)
        .eq('pipeline_id', transferDto.agency_pipeline_id)
        .eq('is_deleted', false)
        .single();

      if (stageError || !stageData) {
        throw new NotFoundException(
          'Target stage not found or does not belong to the specified agency pipeline',
        );
      }

      // Validate that all customer IDs exist
      const { data: existingCustomers, error: customersError } =
        await this.supabase
          .from('customers')
          .select('id, user_id')
          .in('user_id', transferDto.customer_ids);

      if (customersError) {
        this.logger.error(
          `Error fetching customers: ${customersError.message}`,
        );
        throw new InternalServerErrorException(
          'Failed to validate customer existence',
        );
      }

      const existingCustomerIds = existingCustomers.map((c) => c.user_id);
      const nonExistentCustomers = transferDto.customer_ids.filter(
        (id) => !existingCustomerIds.includes(id),
      );

      if (nonExistentCustomers.length > 0) {
        throw new NotFoundException(
          `The following customer IDs were not found: ${nonExistentCustomers.join(', ')}`,
        );
      }

      const now = new Date().toISOString();
      const transferredCustomers: string[] = [];
      const failedTransfers: string[] = [];

      // Process each customer transfer
      for (const customerId of transferDto.customer_ids) {
        try {
          // Remove existing stage assignments for this customer
          const { error: deleteError } = await this.supabase
            .from('customer_stage')
            .delete()
            .eq('customer_id', customerId);

          if (deleteError) {
            this.logger.error(
              `Error removing existing stage for customer ${customerId}: ${deleteError.message}`,
            );
            failedTransfers.push(customerId);
            continue;
          }

          // Create new stage assignment in the agency pipeline
          const { error: insertError } = await this.supabase
            .from('customer_stage')
            .insert({
              customer_id: customerId,
              stage_id: transferDto.target_stage_id,
              created_at: now,
              updated_at: now,
            });

          if (insertError) {
            this.logger.error(
              `Error assigning new stage for customer ${customerId}: ${insertError.message}`,
            );
            failedTransfers.push(customerId);
            continue;
          }

          // Update customer record to mark as transferred
          const { error: updateError } = await this.supabase
            .from('customers')
            .update({
              transferred: true,
              updated_at: now,
            })
            .eq('user_id', customerId);

          if (updateError) {
            this.logger.error(
              `Error updating customer transfer status ${customerId}: ${updateError.message}`,
            );
            // Don't add to failed transfers since stage assignment succeeded
          }

          transferredCustomers.push(customerId);
        } catch (error) {
          this.logger.error(
            `Unexpected error transferring customer ${customerId}: ${error.message}`,
          );
          failedTransfers.push(customerId);
        }
      }

      const response: TransferCustomersResponseDto = {
        transferred_count: transferredCustomers.length,
        transferred_customers: transferredCustomers,
        failed_transfers: failedTransfers,
        message: `Successfully transferred ${transferredCustomers.length} customers to agency stage "${stageData.name}" in pipeline "${pipelineData.name}"`,
      };

      this.logger.debug(
        `Transfer completed. Success: ${transferredCustomers.length}, Failed: ${failedTransfers.length}`,
      );

      if (failedTransfers.length > 0) {
        this.logger.warn(
          `Some transfers failed for customers: ${failedTransfers.join(', ')}`,
        );
      }

      return response;
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof InternalServerErrorException
      ) {
        throw error;
      }

      this.logger.error(
        `Unexpected error during customer transfer: ${error.message}`,
      );
      throw new InternalServerErrorException(
        'An unexpected error occurred during customer transfer',
      );
    }
  }

  async updateStatus(id: string, status: string): Promise<void> {
    const { data, error } = await this.supabase
      .from('customers')
      .update({ status })
      .eq('id', id);

    if (error) {
      throw new Error(`Failed to update customer status: ${error.message}`);
    }
  }

  async removeFromPipeline(customerId: string): Promise<void> {
    try {
      // customerId here is customers.id; fetch the related user_id for customer_stage
      const { data: customer, error: fetchErr } = await this.supabase
        .from('customers')
        .select('user_id')
        .eq('id', customerId)
        .single();

      if (fetchErr || !customer) {
        this.logger.error(
          `Customer not found for id ${customerId}: ${fetchErr?.message}`,
        );
        throw new NotFoundException('Customer not found');
      }

      const userId = customer.user_id as string;

      const { error } = await this.supabase
        .from('customer_stage')
        .delete()
        .eq('customer_id', userId);

      if (error) {
        this.logger.error(
          `Error removing user ${userId} from pipeline: ${error.message}`,
        );
        throw new InternalServerErrorException(
          'Failed to remove from pipeline',
        );
      }
    } catch (e) {
      if (
        e instanceof NotFoundException ||
        e instanceof InternalServerErrorException
      )
        throw e;
      this.logger.error(
        `Unexpected error removing from pipeline: ${e instanceof Error ? e.message : String(e)}`,
      );
      throw new InternalServerErrorException('Failed to remove from pipeline');
    }
  }

  async getCustomerCount(
    consultantId?: string,
    status?: string,
  ): Promise<{ count: number; consultantId?: string }> {
    try {
      let query = this.supabase
        .from('customers')
        .select('*', { count: 'exact', head: true }); // head: true means we only get count, no data

      if (consultantId) {
        query = query.eq('consultant_id', consultantId);
      }

      if (status) {
        query = query.eq('status', status);
      }

      const { count, error } = await query;

      if (error) {
        this.logger.error(`Error fetching customer count: ${error.message}`);
        throw new InternalServerErrorException(
          'Failed to fetch customer count',
        );
      }

      return {
        count: count || 0,
        consultantId,
      };
    } catch (error) {
      this.logger.error(
        `Unexpected error fetching customer count: ${error.message}`,
      );
      throw new InternalServerErrorException('Failed to fetch customer count');
    }
  }

  // Add these methods to customer.service.ts

  /**
   * Update customer's additional data
   * @param customerId - Customer ID
   * @param additionalData - JSON data to store
   * @returns Updated customer
   */
  async updateCustomerAdditionalData(
    customerId: string,
    additionalData: Record<string, any>,
  ): Promise<CustomerResponseDto> {
    try {
      const { data, error } = await this.supabase
        .from('customers')
        .update({
          additional_data: additionalData,
          updated_at: new Date().toISOString(),
        })
        .eq('id', customerId)
        .select()
        .single();

      if (error) {
        this.logger.error(
          `Error updating customer additional data: ${error.message}`,
        );
        throw new InternalServerErrorException(
          'Failed to update customer additional data',
        );
      }

      return data;
    } catch (error) {
      this.logger.error(
        `Unexpected error updating customer additional data: ${error.message}`,
      );
      throw new InternalServerErrorException(
        'Failed to update customer additional data',
      );
    }
  }

  /**
   * Get customers with specific additional data fields
   * @param consultantId - Consultant ID
   * @param stageId - Stage ID (optional)
   * @param additionalDataFields - Array of field names to filter by (optional)
   * @returns List of customers with additional data
   */
  async getCustomersWithAdditionalData(
    consultantId: string,
    stageId?: string,
    additionalDataFields?: string[],
  ): Promise<any[]> {
    try {
      let query;

      // Build query based on whether stageId is provided
      if (stageId) {
        // Query with stage filtering - join with customer_stage table
        query = this.supabase
          .from('customers')
          .select(
            `
            *,
            additional_data,
            users!inner(
              id,
              first_name,
              last_name,
              lead_email,
              lead_phone,
              avatar_url,
              role,
              is_active,
              email_verified,
              is_approved,
              created_at,
              updated_at,
              customer_stage!inner(
                id,
                stage_id,
                customer_id,
                created_at,
                updated_at,
                stages(
                  id,
                  name,
                  color,
                  position
                )
              )
            )
          `,
          )
          .eq('consultant_id', consultantId)
          .eq('users.customer_stage.stage_id', stageId);
      } else {
        // Query without stage filtering – include customer_stage and stages → pipelines
        query = this.supabase
          .from('customers')
          .select(
            `
            *,
            additional_data,
            users!inner(
              id,
              first_name,
              last_name,
              lead_email,
              lead_phone,
              avatar_url,
              role,
              is_active,
              email_verified,
              is_approved,
              created_at,
              updated_at,
              customer_stage(
                id,
                stage_id,
                stages(
                  id,
                  name,
                  pipelines(
                    id,
                    name
                  )
                )
              )
            )
          `,
          )
          .eq('consultant_id', consultantId);
      }

      const { data, error } = await query.order('created_at', {
        ascending: false,
      });

      if (error) {
        this.logger.error(
          `Error fetching customers with additional data: ${error.message}`,
        );
        throw new InternalServerErrorException(
          'Failed to fetch customers with additional data',
        );
      }

      // Filter by additional data fields if specified
      let filteredData = data || [];
      if (additionalDataFields && additionalDataFields.length > 0) {
        filteredData =
          data?.filter((customer) => {
            if (!customer.additional_data) return false;

            const parsedData =
              typeof customer.additional_data === 'string'
                ? JSON.parse(customer.additional_data)
                : customer.additional_data;

            return additionalDataFields.some((field) =>
              parsedData.hasOwnProperty(field),
            );
          }) || [];
      }

      return filteredData;
    } catch (error) {
      this.logger.error(
        `Unexpected error fetching customers with additional data: ${error.message}`,
      );
      throw new InternalServerErrorException(
        'Failed to fetch customers with additional data',
      );
    }
  }

  async sendInvitationToLead(
    customerId: string,
  ): Promise<{ message: string; token: string }> {
    try {
      // Get customer data including user info. Historically some callers have
      // passed either customers.id or users.id here, so we support both for
      // robustness.
      // Note: some deployments do not have a pipeline_id column on users, so we
      // must NOT select it here to avoid 42703 (column does not exist) errors.
      const baseSelect =
        '*, users!inner(id, lead_email, lead_phone, first_name, last_name)';

      // First try treating the incoming identifier as customers.id
      let { data: customer, error: fetchError } = await this.supabase
        .from('customers')
        .select(baseSelect)
        .eq('id', customerId)
        .single();

      if (fetchError || !customer) {
        this.logger.warn(
          `sendInvitationToLead: no customer found for id=${customerId} via customers.id, attempting user_id fallback`,
        );

        // Fallback: treat the identifier as users.id (user_id foreign key)
        const fallback = await this.supabase
          .from('customers')
          .select(baseSelect)
          .eq('user_id', customerId)
          .single();

        customer = fallback.data;
        fetchError = fallback.error ?? fetchError;
      }

      if (fetchError || !customer) {
        // At this point there is no customers row matching either id or user_id.
        // As a last resort, attempt to auto-create a minimal customer profile
        // for an existing user so that invitations can still be sent for
        // legacy leads that never got a customers row.
        this.logger.warn(
          `sendInvitationToLead: no customer row found for identifier=${customerId}, attempting auto-create from users table`,
        );

        const { data: user, error: userError } = await this.supabase
          .from('users')
          .select('id, first_name, last_name, lead_email, lead_phone')
          .eq('id', customerId)
          .single();

        if (userError || !user) {
          this.logger.error(
            `sendInvitationToLead: no user found for identifier=${customerId}: ${userError?.message}`,
          );
          throw new NotFoundException('Customer not found');
        }

        const now = new Date().toISOString();

        // Try to create a minimal-but-valid customer row for this user, using
        // the same defaults as createCustomer so NOT NULL constraints (e.g.
        // deal_name, status, flags) are satisfied.
        let dealName = '';
        if (user.first_name && user.last_name) {
          dealName = `${user.first_name} ${user.last_name} - Deal`;
        } else if (user.first_name) {
          dealName = `${user.first_name} - Deal`;
        } else if (user.last_name) {
          dealName = `${user.last_name} - Deal`;
        }

        const { data: created, error: createError } = await this.supabase
          .from('customers')
          .insert({
            user_id: user.id,
            deal_name: dealName || null,
            status: 'Terminiert',
            invitation_status: null,
            news: '',
            manual: false,
            platform: null,
            reminder_sent: false,
            transferred: false,
            created_at: now,
            updated_at: now,
          })
          .select(baseSelect)
          .single();

        if (createError || !created) {
          this.logger.error(
            `sendInvitationToLead: failed to auto-create customer for user ${user.id}: ${createError?.message}`,
          );

          // Regardless of the specific error code, there may already be a valid
          // customers row for this user (created concurrently or via another
          // flow). As a last resort, try to read it again by user_id and, if
          // found, continue with invitation logic instead of failing hard.
          const { data: existingForUser, error: refetchError } =
            await this.supabase
              .from('customers')
              .select(baseSelect)
              .eq('user_id', user.id)
              .single();

          if (!refetchError && existingForUser) {
            this.logger.warn(
              `sendInvitationToLead: using pre-existing customer row for user ${user.id} after auto-create error`,
            );
            customer = existingForUser;
          } else {
            const refetchCode = (refetchError as any)?.code || 'unknown';
            const refetchMsg = (refetchError as any)?.message || 'unknown';
            const createCode = (createError as any)?.code || 'unknown';
            const createMsg = (createError as any)?.message || 'unknown';

            this.logger.error(
              `sendInvitationToLead: could not recover existing customer after auto-create error for user ${user.id}: createError(code=${createCode}, msg=${createMsg}), refetchError(code=${refetchCode}, msg=${refetchMsg})`,
            );
            throw new InternalServerErrorException(
              `Failed to create customer profile for invitation (createCode=${createCode}, createMsg=${createMsg}, refetchCode=${refetchCode}, refetchMsg=${refetchMsg})`,
            );
          }
        } else {
          customer = created;
        }
      }

      return await this.createInvitationForCustomer(
        customer,
        customer?.user_id || undefined,
      );
    } catch (error: any) {
      this.logger.error(`Error sending invitation: ${error.message}`);
      throw error;
    }
  }

  /**
   * Auto-invite a CEO lead based on the lead's user_id. This is used by
   * Meta lead ingestion (webhook + scheduler) to automatically send
   * registration links for CEO campaigns.
   *
   * - Only acts on leads where customers.lead_type = 'ceo'.
   * - Skips already converted customers.
   * - If an active, non-expired invitation already exists, it is reused
   *   and no additional email is sent.
   */
  async autoInviteCeoLeadByUserId(
    leadUserId: string,
  ): Promise<{ message: string; token?: string } | null> {
    const { data: customer, error } = await this.supabase
      .from('customers')
      .select(
        'id, lead_type, is_converted, invitation_token, invitation_sent_at, invitation_expires_at, users!inner(lead_email, lead_phone, pipeline_id, first_name, last_name)',
      )
      .eq('user_id', leadUserId)
      .maybeSingle();

    if (error) {
      this.logger.warn(
        `autoInviteCeoLeadByUserId: failed to load customer for user ${leadUserId}: ${error.message}`,
      );
      return null;
    }

    if (!customer) {
      this.logger.warn(
        `autoInviteCeoLeadByUserId: no customer row found for user ${leadUserId}`,
      );
      return null;
    }

    const leadType = (customer as any).lead_type;
    if (!leadType || String(leadType).toLowerCase() !== 'ceo') {
      // Not a CEO lead; do nothing.
      return null;
    }

    if ((customer as any).is_converted === true) {
      // Already a registered user; no invitation needed.
      return { message: 'Lead already converted; no invitation sent' };
    }

    // If there is a still-valid invitation token, avoid spamming the user and
    // simply reuse the existing token.
    if (customer.invitation_token && customer.invitation_expires_at) {
      const expiresAt = new Date(customer.invitation_expires_at as string);
      if (new Date() < expiresAt) {
        this.logger.log(
          `autoInviteCeoLeadByUserId: existing active invitation for customer ${customer.id}, skipping resend`,
        );
        return {
          message: 'Existing active invitation reused',
          token: customer.invitation_token,
        };
      }
    }

    // Otherwise, generate a fresh invitation + send email.
    return await this.createInvitationForCustomer(customer, leadUserId);
  }

  private buildLeadEmailActivityHtml(params: {
    title: string;
    message: string;
  }): string {
    const { title, message } = params;
    const color = 'green-500';
    const badgeText = '✓ Sent';

    return `
<div class="relative mb-6">
  <div class="absolute left-4 -ml-2 h-4 w-4 rounded-full bg-${color} border-4 border-white"></div>
  <div class="ml-12 bg-gray-50 p-4 rounded shadow-sm">
    <div class="flex items-center mb-2">
      <p class="font-bold mr-2">${title}</p>
      <span class="bg-${color} text-white px-2 py-0.5 rounded text-xs">${badgeText}</span>
    </div>
    <p class="text-sm text-gray-600">${message}</p>
  </div>
</div>`;
  }

  async getCustomerStatus(customerId: string): Promise<{
    is_converted: boolean;
    invitation_sent_at: string | null;
    is_registered: boolean;
  }> {
    try {
      const { data, error } = await this.supabase
        .from('customers')
        .select(
          'invitation_token, invitation_sent_at, is_converted, users(id, email)',
        )
        .eq('id', customerId)
        .single();

      if (error || !data) {
        throw new NotFoundException('Customer not found');
      }

      // Handle users as array or single object
      const usersData = Array.isArray(data.users) ? data.users[0] : data.users;

      return {
        is_converted: data.is_converted || false,
        invitation_sent_at: data.invitation_sent_at,
        is_registered: !!usersData?.email,
      };
    } catch (error) {
      this.logger.error(`Error getting customer status: ${error.message}`);
      throw error;
    }
  }
}
