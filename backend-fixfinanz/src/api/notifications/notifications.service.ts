import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseClient, createClient } from '@supabase/supabase-js';
import { EmailService } from '../email/email.service';
import { LeadTrackingService } from '../lead-tracking/lead-tracking.service';
import { randomUUID, randomBytes } from 'crypto';
import {
  NotificationCategory,
  NotificationType,
  NotificationData,
  createNotification,
  AppointmentNotificationData,
} from '@api/types/notification.types';
import { HtmlSanitizer } from 'src/utils/html-sanitizer.util';

interface Template {
  id: string;
  title: string;
  body: string;
  cc_emails: string[];
  signature_id: string | null;
}

interface PipelineTemplateFilters {
  category?: string;
  type?: string;
  is_default?: boolean;
  search?: string;
  hasSignature?: boolean;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  limit?: number;
  offset?: number;
}

@Injectable()
export class NotificationsService {
  private readonly supabase: SupabaseClient;

  constructor(
    private configService: ConfigService,
    private emailService: EmailService,
    private leadTrackingService: LeadTrackingService,
  ) {
    const supabaseUrl = this.configService.getOrThrow<string>('SUPABASE_URL');
    const supabaseServiceKey =
      this.configService.getOrThrow<string>('SUPABASE_SECRET');
    this.supabase = createClient(supabaseUrl, supabaseServiceKey);
  }

  private async getTemplate(
    userId: string,
    category: string,
    type: string,
  ): Promise<Template> {
    // Try to get user's custom template
    const { data: userTemplate } = await this.supabase
      .from('notification_templates')
      .select('*')
      .eq('user_id', userId)
      .eq('category', category)
      .eq('type', type)
      .single();
    console.log('User template:', userTemplate);

    if (userTemplate) return userTemplate;

    // Fallback to default template
    const { data: defaultTemplate, error } = await this.supabase
      .from('notification_templates')
      .select('*')
      .eq('is_default', true)
      .eq('category', category)
      .eq('type', type)
      .single();
    console.log('Default template:', defaultTemplate);

    if (error || !defaultTemplate) {
      throw new NotFoundException(`No template found for ${category}/${type}`);
    }

    return defaultTemplate;
  }

  private async isNotificationEnabled(
    userId: string,
    type: string,
  ): Promise<boolean> {
    const { data } = await this.supabase
      .from('notification_settings')
      .select('is_enabled')
      .eq('user_id', userId)
      .in('category', [
        'video_consultation',
        'telephone_appointments',
        // Allow lead notifications (normal + CEO) to also be controlled by global settings
        'lead_notification',
        'ceo_lead_notification',
      ])
      .eq('type', type)
      .maybeSingle();

    return data?.is_enabled ?? true; // Default to enabled if no setting exists
  }

  private replacePlaceholders(text: string, data: Record<string, any>): string {
    // Extend data with common legacy/snake_case aliases so older templates still work
    const extended: Record<string, any> = { ...data };

    if (data.customerName) {
      extended.customer_name = data.customerName;
    }
    if (data.advisorName) {
      extended.advisor_name = data.advisorName;
    }
    if (data.leadName && !extended.customer_name) {
      extended.customer_name = data.leadName;
    }

    // Lead email placeholders used in the frontend defaults
    if (data.email) {
      extended.customer_email = data.email;
      extended.lead_email = data.email;
    }
    if (data.leadNumber) {
      extended.lead_number = data.leadNumber;
    }

    if (data.date) {
      extended.appointment_date = data.date;
    }
    if (data.time) {
      extended.appointment_time = data.time;
    }
    if (data.duration) {
      extended.duration = data.duration;
    }
    if (data.meetingLink) {
      extended.meeting_link = data.meetingLink;
    }
    if (data.link && !extended.meeting_link) {
      extended.meeting_link = data.link;
    }

    // CEO registration-specific alias: allow callers to provide a dedicated
    // magic registration link which should replace the legacy
    // Magic_Registration_Link/registration_link placeholders. If it is not
    // provided we fall back to the deepLink so older non-CEO templates keep
    // working as before.
    if (data.magicRegistrationLink) {
      extended.magicRegistrationLink = data.magicRegistrationLink;
      extended.Magic_Registration_Link = data.magicRegistrationLink;
      extended.registration_link = data.magicRegistrationLink;
    }

    // Common aliases for deep links to specific leads
    if (data.deepLink) {
      extended.deepLink = data.deepLink;
      extended.lead_link = data.deepLink;
      extended.leadLink = data.deepLink;

      // Only map Magic_Registration_Link/registration_link to the deep link if
      // no explicit magicRegistrationLink was provided. This keeps existing
      // normal lead templates working while allowing CEO templates to point to
      // the public registration URL instead of the internal /admin/pipeline.
      if (!extended.Magic_Registration_Link && !extended.registration_link) {
        extended.Magic_Registration_Link = data.deepLink;
        extended.registration_link = data.deepLink;
      }
    }

    let result = text;

    const replacer = (match: string, key: string) => {
      const value = extended[key];

      // If the key exists but is an empty string, replace with empty output.
      // This prevents emails from showing raw placeholders like [customer_name]
      // when the source data was missing.
      if (value === '') return '';

      // Business rule: never render placeholder names like "unknown" anywhere in emails.
      // We only apply this to placeholder values (not to literal template text).
      if (typeof value === 'string' && this.isPlaceholderName(value)) {
        return '';
      }

      return value !== undefined && value !== null ? String(value) : match;
    };

    // 1) Replace {key} style placeholders, e.g. {customerName}
    result = result.replace(/\{(\w+)\}/g, replacer);

    // 2) Replace (key) or (key} style placeholders, e.g. (customer_name}, (appointment_date)
    result = result.replace(/\((\w+)\}?/g, replacer);

    // 3) Replace [key] style placeholders, e.g. [customer_name]
    result = result.replace(/\[(\w+)\]/g, replacer);

    // If templates already include "Uhr" after a placeholder and the
    // placeholder value also includes it, collapse duplicates.
    result = result.replace(/(\b\d{1,2}:\d{2})\s*Uhr\s+Uhr\b/gi, '$1 Uhr');

    return result;
  }

  private async logToOutbox(
    userId: string,
    templateId: string,
    category: string,
    type: string,
    recipientEmail: string,
    ccEmails: string[],
    title: string,
    body: string,
    error?: string,
    options?: {
      outboxId?: string;
      leadUserId?: string;
      providerMessageId?: string | null;
      status?: string;
    },
  ): Promise<void> {
    const row: any = {
      user_id: userId,
      template_id: templateId,
      category,
      type,
      recipient_email: recipientEmail,
      cc_emails: ccEmails,
      title,
      body,
      status: options?.status || (error ? 'error' : 'sent'),
      error_message: error,
      lead_user_id: options?.leadUserId,
      provider_message_id: options?.providerMessageId || null,
    };

    if (options?.outboxId) {
      row.id = options.outboxId;
    }

    await this.supabase.from('email_outbox').insert([row]);
  }

  private async updateOutbox(
    outboxId: string,
    updates: {
      status?: string;
      error_message?: string | null;
      provider_message_id?: string | null;
      last_event?: string | null;
      last_event_at?: string | null;
    },
  ): Promise<void> {
    const { error } = await this.supabase
      .from('email_outbox')
      .update({
        ...updates,
      })
      .eq('id', outboxId);

    if (error) {
      console.error('Failed to update email_outbox', { outboxId, error });
    }
  }

  async sendVideoConsultationNotification(
    userId: string,
    type: NotificationType,
    appointmentData: {
      appointmentId: string;
      customerName: string;
      advisorName: string;
      dateTime: Date;
      duration: string;
      link?: string;
    },
  ): Promise<void> {
    if (!(await this.isNotificationEnabled(userId, type))) {
      return;
    }

    const template = await this.getTemplate(
      userId,
      NotificationCategory.VIDEO_CONSULTATION,
      type,
    );
    const placeholders = {
      customerName: appointmentData.customerName,
      advisorName: appointmentData.advisorName,
      date: appointmentData.dateTime.toLocaleDateString(),
      time: appointmentData.dateTime.toLocaleTimeString(),
      duration: appointmentData.duration,
      meetingLink: appointmentData.link || '',
      meetingType: 'Video Consultation',
    };

    const title = this.replacePlaceholders(template.title, placeholders);
    const body = this.replacePlaceholders(template.body, placeholders);

    try {
      // TODO: Implement actual email sending logic here
      await this.emailService.sendEmail(
        appointmentData.customerName,
        title,
        body,
      );
      console.log('Sending email:', { title, body, cc: template.cc_emails });

      await this.logToOutbox(
        userId,
        template.id,
        NotificationCategory.VIDEO_CONSULTATION,
        type,
        appointmentData.customerName,
        template.cc_emails,
        title,
        body,
      );
    } catch (error) {
      await this.logToOutbox(
        userId,
        template.id,
        NotificationCategory.VIDEO_CONSULTATION,
        type,
        appointmentData.customerName,
        template.cc_emails,
        title,
        body,
        error.message,
      );
      throw error;
    }
  }

  async sendTelephoneAppointmentNotification(appointmentData: {
    appointmentId: string;
    customerName: string;
    advisorName: string;
    dateTime: Date;
    phoneNumber: string;
  }): Promise<void> {
    const notification = createNotification(
      NotificationCategory.TELEPHONE_APPOINTMENTS,
      NotificationType.APPOINTMENT_CONFIRMATION,
      appointmentData,
    );
    await this.processNotification(notification);
  }

  async sendLeadNotification(
    type: NotificationType,
    leadData: {
      leadId: string;
      customerName: string;
      advisorName?: string;
      email: string;
      phone?: string;
    },
  ): Promise<void> {
    const notification = createNotification(
      NotificationCategory.LEAD_NOTIFICATION,
      type,
      leadData,
    );
    await this.processNotification(notification);
  }

  /**
   * Send lead + advisor email notifications for a new lead entering a specific pipeline.
   * This implements the business rules for meta-pipeline "Lead notification" settings.
   */
  async sendLeadNotificationsForNewLead(params: {
    pipelineId: string;
    leadUserId: string;
    leadEmail: string;
    leadName: string;
    leadPhone?: string;
    advisorUserId: string;
    advisorEmail?: string | null;
    advisorName?: string | null;
    /** If true, skip the customer-facing lead email (used for CEO leads that already receive a dedicated invitation) */
    skipCustomerEmail?: boolean;
  }): Promise<void> {
    const {
      pipelineId,
      leadUserId,
      leadEmail,
      leadName,
      leadPhone,
      advisorUserId,
      advisorEmail,
      advisorName,
      skipCustomerEmail,
    } = params;

    const timestamp = this.formatTimestamp(new Date());
    const frontendUrl = this.configService.get<string>('FRONTEND_URL');
    const safeFrontendUrl = frontendUrl?.replace(/\/$/, '') || '';

    // Advisor deep link (internal pipeline view) – this must NEVER be shown to
    // end-customers, only to advisors in their notification email.
    const advisorDeepLink = `${safeFrontendUrl}/admin/pipeline?id=${pipelineId}&leadId=${leadUserId}`;

    // Base placeholders that are safe for customer-facing templates. We
    // intentionally do NOT include any /admin/pipeline deepLink here; CEO
    // customer emails will receive a magic registration link inside
    // handleLeadEmailNotification, and normal leads simply won't get an
    // internal admin URL.
    const customerPlaceholders = {
      leadName,
      customerName: leadName,
      advisorName: advisorName || '',
      email: leadEmail,
      phone: leadPhone || '',
      advisorUserId,
      // Used by frontend defaults as [lead_number]
      leadNumber: String(leadUserId || '').slice(0, 8),
    };

    // 1) Lead email ("The customer request") – for CEO leads we skip this entirely
    // because they receive a dedicated MitarbeiterPro invitation email with the
    // green "Activate" button instead.
    if (!skipCustomerEmail) {
      await this.handleLeadEmailNotification({
        pipelineId,
        leadUserId,
        leadEmail,
        timestamp,
        placeholders: customerPlaceholders,
      });
    } else {
      console.log(
        `Skipping lead notification email for CEO lead ${leadUserId} (dedicated CEO invitation already sent)`,
      );
    }

    // 2) Advisor email ("Financial advisor") – advisors still get the internal
    // /admin/pipeline deep link so they can jump straight to the lead.
    await this.handleAdvisorEmailNotification({
      pipelineId,
      leadUserId,
      advisorUserId,
      advisorEmail: advisorEmail || undefined,
      timestamp,
      placeholders: {
        ...customerPlaceholders,
        deepLink: advisorDeepLink,
        advisorEmail: advisorEmail || '',
      },
    });
  }

  private async processNotification(
    notification: NotificationData,
  ): Promise<void> {
    // Here you would implement the actual notification sending logic
    // This could include:
    // - Sending emails
    // - Sending push notifications
    // - Storing in database
    // - Triggering webhooks
    // etc.

    console.log('Processing notification:', {
      category: notification.category,
      type: notification.type,
      data: notification.data,
    });
  }

  async getTemplates(userId: string) {
    const { data: templates } = await this.supabase
      .from('notification_templates')
      .select('*')
      .eq('user_id', userId);
    return templates;
  }

  // Update your existing createTemplate method to include is_enabled:
  async createTemplate(
    userId: string,
    template: {
      category: NotificationCategory;
      type: NotificationType;
      title: string;
      body: string;
      cc_emails?: string[];
      signature_id?: string;
      is_enabled?: boolean;
    },
  ) {
    const { data, error } = await this.supabase
      .from('notification_templates')
      .insert([
        {
          user_id: userId,
          category: template.category,
          type: template.type,
          title: template.title,
          body: template.body,
          cc_emails: template.cc_emails || [],
          signature_id: template.signature_id,
          is_enabled: template.is_enabled ?? true, // Default to true if not provided
        },
      ])
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  // Update your existing updateTemplate method:
  async updateTemplate(
    userId: string,
    templateId: string,
    template: {
      title?: string;
      body?: string;
      cc_emails?: string[];
      signature_id?: string;
      is_enabled?: boolean;
    },
  ) {
    try {
      // First check if template exists and belongs to user
      const { data: existingTemplate, error: fetchError } = await this.supabase
        .from('notification_templates')
        .select('*')
        .eq('id', templateId)
        .eq('user_id', userId)
        .single();

      if (fetchError || !existingTemplate) {
        throw new NotFoundException(
          'Template not found or you do not have permission to update it',
        );
      }

      // Validate required fields in template
      if (template.title?.trim() === '') {
        throw new Error('Template title cannot be empty');
      }

      if (template.body?.trim() === '') {
        throw new Error('Template body cannot be empty');
      }

      // Validate cc_emails format if provided
      if (template.cc_emails) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        const invalidEmails = template.cc_emails.filter(
          (email) => !emailRegex.test(email),
        );
        if (invalidEmails.length > 0) {
          throw new Error(
            `Invalid email format for: ${invalidEmails.join(', ')}`,
          );
        }
      }

      // Update the template
      const { data, error } = await this.supabase
        .from('notification_templates')
        .update({
          ...template,
          updated_at: new Date().toISOString(),
        })
        .eq('id', templateId)
        .eq('user_id', userId)
        .select()
        .single();

      if (error) {
        if (error.code === '23505') {
          throw new Error('A template with these settings already exists');
        }
        throw error;
      }

      return data;
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }
      if (error.message.includes('duplicate key value')) {
        throw new Error('A template with these settings already exists');
      }
      throw new Error(`Failed to update template: ${error.message}`);
    }
  }

  async updateNotificationSetting(
    userId: string,
    category: string,
    type: string,
    isEnabled: boolean,
  ) {
    try {
      const { data, error } = await this.supabase
        .from('notification_settings')
        .upsert(
          {
            user_id: userId,
            category,
            type,
            is_enabled: isEnabled,
          },
          {
            onConflict: 'user_id,category,type',
          },
        )
        .select()
        .single();

      if (error) {
        if (error.code === '23505') {
          // PostgreSQL unique violation code
          throw new Error(
            'This notification setting already exists for this user',
          );
        }
        throw error;
      }

      return data;
    } catch (error) {
      if (error.message.includes('duplicate key value')) {
        throw new Error(
          'This notification setting already exists for this user',
        );
      }
      throw error;
    }
  }

  async getOutbox(userId: string) {
    const { data: outbox } = await this.supabase
      .from('email_outbox')
      .select('*')
      .eq('user_id', userId)
      .order('sent_at', { ascending: false });
    return outbox;
  }

  async sendAppointmentNotification(
    userId: string,
    appointmentData: AppointmentNotificationData,
  ): Promise<void> {
    console.log('Starting sendAppointmentNotification with data:', {
      userId,
      appointmentData,
    });

    // Check if notifications are enabled for this user and type
    const isEnabled = await this.isNotificationEnabled(
      userId,
      appointmentData.type,
    );
    console.log('Notifications enabled check:', {
      isEnabled,
      type: appointmentData.type,
    });

    if (!isEnabled) {
      console.log('Notifications are disabled for this type, returning early');
      return;
    }

    // Map appointment type to notification category
    const category =
      appointmentData.type === 'video'
        ? NotificationCategory.VIDEO_CONSULTATION
        : NotificationCategory.TELEPHONE_APPOINTMENTS;
    console.log('Determined notification category:', category);

    const type = NotificationType.APPOINTMENT_CONFIRMATION;

    // Get the template
    try {
      const template = await this.getTemplate(userId, category, type);
      console.log('Found template:', {
        templateId: template.id,
        hasSignature: !!template.signature_id,
      });

      // Prepare placeholders
      const placeholders = {
        customerName: appointmentData.customerName,
        advisorName: appointmentData.advisorName,
        date: appointmentData.date,
        time: appointmentData.startTime,
        duration: appointmentData.duration,
        type: appointmentData.type,
        notes: appointmentData.notes || '',
      };
      console.log('Prepared placeholders:', placeholders);

      // Replace placeholders in template
      const title = this.replacePlaceholders(template.title, placeholders);
      let body = this.replacePlaceholders(template.body, placeholders);
      console.log('Replaced placeholders:', { title, bodyLength: body.length });

      // If template has a signature, append it
      if (template.signature_id) {
        console.log('Attempting to fetch signature:', template.signature_id);
        const { data: signature } = await this.supabase
          .from('email_signatures')
          .select('content')
          .eq('id', template.signature_id)
          .single();

        if (signature?.content) {
          body += '\n\n' + signature.content;
          console.log('Appended signature to body');
        } else {
          console.log('No signature found for ID:', template.signature_id);
        }
      }

      const recipientEmail =
        appointmentData.type === 'video'
          ? appointmentData.customerEmail
          : appointmentData.advisorEmail;
      console.log('Determined recipient:', {
        recipientEmail,
        type: appointmentData.type,
      });

      try {
        // Send the email using the EmailService
        console.log('Attempting to send email to:', recipientEmail);
        await this.emailService.sendEmail(recipientEmail, title, body);
        console.log('Email sent successfully');

        await this.logToOutbox(
          userId,
          template.id,
          category,
          appointmentData.type,
          recipientEmail,
          template.cc_emails || [],
          title,
          body,
        );
        console.log('Successfully logged to outbox');
      } catch (error) {
        console.error('Error sending email:', error);
        await this.logToOutbox(
          userId,
          template.id,
          category,
          appointmentData.type,
          recipientEmail,
          template.cc_emails || [],
          title,
          body,
          error.message,
        );
        throw error;
      }
    } catch (error) {
      if (error instanceof NotFoundException) {
        console.error(`⚠️ No notification template found for ${category}/${type} - skipping notification`);
        return; // Don't throw - continue gracefully
      }
      console.error('Error in template processing:', error);
      return; // Don't throw - continue gracefully
    }
  }

  async sendAdminAppointmentNotification(
    userId: string,
    appointmentData: AppointmentNotificationData,
  ): Promise<void> {
    console.log('Starting sendAppointmentNotification with data:', {
      userId,
      appointmentData,
    });

    // Check if notifications are enabled for this user and type
    const isEnabled = await this.isNotificationEnabled(
      userId,
      appointmentData.type,
    );
    console.log('Notifications enabled check:', {
      isEnabled,
      type: appointmentData.type,
    });

    if (!isEnabled) {
      console.log('Notifications are disabled for this type, returning early');
      return;
    }

    // Map appointment type to notification category
    const category =
      appointmentData.type === 'video'
        ? NotificationCategory.VIDEO_CONSULTATION
        : NotificationCategory.TELEPHONE_APPOINTMENTS;
    console.log('Determined notification category:', category);

    const type = NotificationType.APPOINTMENT_CONFIRMATION;

    // Get the template
    try {
      const template = await this.getTemplate(userId, category, type);
      console.log('Found template:', {
        templateId: template.id,
        hasSignature: !!template.signature_id,
      });

      // Prepare placeholders
      const placeholders = {
        customerName: appointmentData.customerName,
        advisorName: appointmentData.advisorName,
        date: appointmentData.date,
        time: appointmentData.startTime,
        duration: appointmentData.duration,
        type: appointmentData.type,
        notes: appointmentData.notes || '',
      };
      console.log('Prepared placeholders:', placeholders);

      // Replace placeholders in template
      const title = this.replacePlaceholders(template.title, placeholders);
      let body = this.replacePlaceholders(template.body, placeholders);
      console.log('Replaced placeholders:', { title, bodyLength: body.length });

      // If template has a signature, append it
      if (template.signature_id) {
        console.log('Attempting to fetch signature:', template.signature_id);
        const { data: signature } = await this.supabase
          .from('email_signatures')
          .select('content')
          .eq('id', template.signature_id)
          .single();

        if (signature?.content) {
          body += '\n\n' + signature.content;
          console.log('Appended signature to body');
        } else {
          console.log('No signature found for ID:', template.signature_id);
        }
      }

      const recipientEmail =
        appointmentData.type === 'video'
          ? appointmentData.customerEmail
          : appointmentData.advisorEmail;
      console.log('Determined recipient:', {
        recipientEmail,
        type: appointmentData.type,
      });

      try {
        // Send the email using the EmailService
        console.log('Attempting to send email to:', recipientEmail);
        await this.emailService.sendEmail(recipientEmail, title, body);
        console.log('Email sent successfully');

        await this.logToOutbox(
          userId,
          template.id,
          category,
          appointmentData.type,
          recipientEmail,
          template.cc_emails || [],
          title,
          body,
        );
        console.log('Successfully logged to outbox');
      } catch (error) {
        console.error('Error sending email:', error);
        await this.logToOutbox(
          userId,
          template.id,
          category,
          appointmentData.type,
          recipientEmail,
          template.cc_emails || [],
          title,
          body,
          error.message,
        );
        throw error;
      }
    } catch (error) {
      if (error instanceof NotFoundException) {
        console.warn(`⚠️ No notification template found for ${category}/${type} - skipping notification`);
        return; // Don't throw - continue gracefully
      }
      console.error('Error in template processing:', error);
      return; // Don't throw - continue gracefully
    }
  }

  // Update your existing getPipelineTemplates method to include is_enabled:
  async getPipelineTemplates(
    userId: string,
    pipelineId: string,
    filters: PipelineTemplateFilters = {},
  ) {
    try {
      let query = this.supabase.from('notification_templates').select(`
            id,
            category,
            type,
            title,
            body,
            cc_emails,
            signature_id,
            is_default,
            is_enabled,
            pipeline_id,
            created_at,
            updated_at
        `);

      // Filter by pipeline or default templates
      query = query.or(
        `pipeline_id.eq.${pipelineId},and(pipeline_id.is.null,is_default.eq.true)`,
      );

      // Apply filters
      if (filters.category) {
        query = query.eq('category', filters.category);
      }

      if (filters.type) {
        query = query.eq('type', filters.type);
      }

      if (filters.is_default !== undefined) {
        query = query.eq('is_default', filters.is_default);
      }

      if (filters.search) {
        query = query.or(
          `title.ilike.%${filters.search}%,body.ilike.%${filters.search}%`,
        );
      }

      if (filters.hasSignature !== undefined) {
        if (filters.hasSignature) {
          query = query.not('signature_id', 'is', null);
        } else {
          query = query.is('signature_id', null);
        }
      }

      // Apply sorting
      const sortBy = filters.sortBy || 'created_at';
      const sortOrder = filters.sortOrder || 'desc';
      query = query.order(sortBy, { ascending: sortOrder === 'asc' });

      // Apply pagination
      if (filters.limit) {
        query = query.limit(filters.limit);
      }
      if (filters.offset) {
        query = query.range(
          filters.offset,
          filters.offset + (filters.limit || 10) - 1,
        );
      }

      const { data: templates, error, count } = await query;

      if (error) {
        console.error('Error fetching pipeline templates:', error);
        throw new Error(`Failed to fetch pipeline templates: ${error.message}`);
      }

      // Prioritize pipeline-specific templates over default ones
      const pipelineTemplates =
        templates?.filter((t) => t.pipeline_id === pipelineId) || [];
      const defaultTemplates =
        templates?.filter((t) => t.is_default && !t.pipeline_id) || [];

      // Create a map to avoid duplicates (pipeline-specific takes precedence)
      const templateMap = new Map();

      // Add default templates first
      defaultTemplates.forEach((template) => {
        const key = `${template.category}-${template.type}`;
        templateMap.set(key, template);
      });

      // Override with pipeline-specific templates
      pipelineTemplates.forEach((template) => {
        const key = `${template.category}-${template.type}`;
        templateMap.set(key, template);
      });

      const result = Array.from(templateMap.values());

      return {
        data: result,
        count: result.length,
        pipeline_id: pipelineId,
      };
    } catch (error) {
      console.error('Error in getPipelineTemplates:', error);
      throw error;
    }
  }

  // Update your existing createPipelineTemplate method:
  async createPipelineTemplate(
    userId: string,
    pipelineId: string,
    template: {
      category: NotificationCategory;
      type: NotificationType;
      title: string;
      body: string;
      cc_emails?: string[];
      signature_id?: string;
      is_enabled?: boolean;
    },
  ) {
    try {
      // Check if a template with the same category and type already exists for this pipeline
      const { data: existingTemplate } = await this.supabase
        .from('notification_templates')
        .select('id')
        .eq('pipeline_id', pipelineId)
        .eq('category', template.category)
        .eq('type', template.type)
        .single();

      if (existingTemplate) {
        throw new Error(
          'A template with this category and type already exists for this pipeline',
        );
      }

      const { data, error } = await this.supabase
        .from('notification_templates')
        .insert([
          {
            user_id: userId,
            pipeline_id: pipelineId,
            category: template.category,
            type: template.type,
            title: template.title,
            body: template.body,
            cc_emails: template.cc_emails || [],
            signature_id: template.signature_id,
            is_default: false,
            is_enabled: template.is_enabled ?? true, // Default to true if not provided
          },
        ])
        .select()
        .single();

      if (error) {
        if (error.code === '23505') {
          throw new Error(
            'A template with these settings already exists for this pipeline',
          );
        }
        throw error;
      }

      return data;
    } catch (error) {
      console.error('Error creating pipeline template:', error);
      throw error;
    }
  }

  // Update your existing updatePipelineTemplate method:
  async updatePipelineTemplate(
    userId: string,
    pipelineId: string,
    templateId: string,
    template: {
      title?: string;
      body?: string;
      cc_emails?: string[];
      signature_id?: string;
      is_enabled?: boolean;
    },
  ) {
    try {
      // First check if template exists and belongs to user and pipeline
      const { data: existingTemplate, error: fetchError } = await this.supabase
        .from('notification_templates')
        .select('*')
        .eq('id', templateId)
        .eq('user_id', userId)
        .eq('pipeline_id', pipelineId)
        .single();

      if (fetchError || !existingTemplate) {
        throw new NotFoundException(
          'Template not found or you do not have permission to update it',
        );
      }

      // Validate required fields
      if (template.title !== undefined && template.title.trim() === '') {
        throw new Error('Template title cannot be empty');
      }

      if (template.body !== undefined && template.body.trim() === '') {
        throw new Error('Template body cannot be empty');
      }

      // Validate cc_emails format if provided
      if (template.cc_emails) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        const invalidEmails = template.cc_emails.filter(
          (email) => !emailRegex.test(email),
        );
        if (invalidEmails.length > 0) {
          throw new Error(
            `Invalid email format for: ${invalidEmails.join(', ')}`,
          );
        }
      }

      // Update the template
      const { data, error } = await this.supabase
        .from('notification_templates')
        .update({
          ...template,
          updated_at: new Date().toISOString(),
        })
        .eq('id', templateId)
        .eq('user_id', userId)
        .eq('pipeline_id', pipelineId)
        .select()
        .single();

      if (error) {
        if (error.code === '23505') {
          throw new Error('A template with these settings already exists');
        }
        throw error;
      }

      return data;
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }
      console.error('Error updating pipeline template:', error);
      throw new Error(`Failed to update pipeline template: ${error.message}`);
    }
  }

  // Add these new methods for updating template status:

  async updatePipelineTemplateStatus(
    userId: string,
    pipelineId: string,
    templateId: string,
    isEnabled: boolean,
  ): Promise<any> {
    try {
      // First check if template exists and belongs to user and pipeline
      const { data: existingTemplate, error: fetchError } = await this.supabase
        .from('notification_templates')
        .select('*')
        .eq('id', templateId)
        .eq('user_id', userId)
        .eq('pipeline_id', pipelineId)
        .single();

      if (fetchError || !existingTemplate) {
        throw new NotFoundException(
          'Template not found or you do not have permission to update it',
        );
      }

      // Update only the is_enabled field
      const { data, error } = await this.supabase
        .from('notification_templates')
        .update({
          is_enabled: isEnabled,
          updated_at: new Date().toISOString(),
        })
        .eq('id', templateId)
        .eq('user_id', userId)
        .eq('pipeline_id', pipelineId)
        .select()
        .single();

      if (error) {
        throw error;
      }

      return {
        success: true,
        message: `Template ${isEnabled ? 'enabled' : 'disabled'} successfully`,
        data,
      };
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }
      console.error('Error updating pipeline template status:', error);
      throw new Error(`Failed to update template status: ${error.message}`);
    }
  }

  async updatePipelineStatus(
    userId: string,
    pipelineId: string,
    isEnabled: boolean,
  ): Promise<any> {
    try {
      // Update all templates for this pipeline and user
      const { data, error, count } = await this.supabase
        .from('notification_templates')
        .update({
          is_enabled: isEnabled,
          updated_at: new Date().toISOString(),
        })
        .eq('user_id', userId)
        .eq('pipeline_id', pipelineId)
        .select();

      if (error) {
        throw error;
      }

      return {
        success: true,
        message: `${count || 0} templates ${isEnabled ? 'enabled' : 'disabled'} successfully`,
        updated_count: count || 0,
        data,
      };
    } catch (error) {
      console.error('Error updating pipeline status:', error);
      throw new Error(`Failed to update pipeline status: ${error.message}`);
    }
  }

  // ===== Lead notification helpers (email + activity log) =====

  private formatTimestamp(date: Date): string {
    const pad = (n: number) => n.toString().padStart(2, '0');
    const day = pad(date.getDate());
    const month = pad(date.getMonth() + 1);
    const year = date.getFullYear();
    const hours = pad(date.getHours());
    const minutes = pad(date.getMinutes());
    return `${day}.${month}.${year} - ${hours}:${minutes} Uhr`;
  }

  private async getEnabledPipelineTemplate(
    pipelineId: string,
    category: NotificationCategory,
    type: NotificationType,
  ): Promise<Template | null> {
    // 1) Prefer pipeline-specific enabled templates
    const { data: pipelineTemplate, error: pipelineError } = await this.supabase
      .from('notification_templates')
      .select('*')
      .eq('pipeline_id', pipelineId)
      .eq('category', category)
      .eq('type', type)
      .eq('is_enabled', true)
      .maybeSingle();

    if (pipelineError && pipelineError.code !== 'PGRST116') {
      console.error('Error fetching pipeline template for lead notification:', pipelineError);
      throw pipelineError;
    }

    if (pipelineTemplate) {
      return pipelineTemplate as Template;
    }

    // 2) Fallback to a global default template (allows lead emails to work even
    // if a pipeline has not created its own templates yet)
    const { data: defaultTemplate, error: defaultError } = await this.supabase
      .from('notification_templates')
      .select('*')
      .eq('is_default', true)
      .is('pipeline_id', null)
      .eq('category', category)
      .eq('type', type)
      .eq('is_enabled', true)
      .maybeSingle();

    if (defaultError && defaultError.code !== 'PGRST116') {
      console.error('Error fetching default template for lead notification:', defaultError);
      throw defaultError;
    }

    return (defaultTemplate as Template) || null;
  }

  private async logLeadActivity(
    userId: string,
    html: string,
  ): Promise<void> {
    try {
      await this.leadTrackingService.create({
        userId,
        // We intentionally store rich HTML here – the frontend renders it in the timeline.
        // Type is cast to any to bypass enum constraint as this is an internal call.
        activity: html as any,
      } as any);
    } catch (error) {
      console.error('Failed to log lead activity:', error);
    }
  }

  /**
   * Check if a lead notification email was already sent/logged for this lead.
   *
   * We deduplicate on email_outbox so that the 10‑minute Meta sync scheduler or
   * manual re-imports cannot trigger another email for the same lead +
   * notification type.
   */
  private async hasLeadNotificationOutboxEntry(options: {
    leadUserId: string;
    category: NotificationCategory;
    type: NotificationType;
  }): Promise<boolean> {
    try {
      const { data, error } = await this.supabase
        .from('email_outbox')
        .select('id')
        .eq('lead_user_id', options.leadUserId)
        .eq('category', options.category)
        .eq('type', options.type)
        .limit(1)
        .maybeSingle();

      if (error && error.code !== 'PGRST116') {
        console.error(
          'Failed to check email_outbox for existing lead notification',
          error,
        );
      }

      return !!data;
    } catch (e) {
      console.error(
        'Unexpected error while checking existing lead notification in email_outbox',
        e,
      );
      return false;
    }
  }

  private buildActivityHtml(params: {
    status: 'success' | 'error' | 'disabled';
    title: string;
    message: string;
  }): string {
    const { status, title, message } = params;
    const color =
      status === 'success'
        ? 'green-500'
        : status === 'error'
        ? 'red-500'
        : 'yellow-500';

    // Map internal status to human-readable email states shown in the lead
    // timeline. These labels are used by the frontend to distinguish:
    //    Sent (email successfully queued/sent)
    //   Failed (sending error/invalid address)
    //    Disabled (notification/channel turned off)
    const badgeText =
      status === 'success'
        ? '✓ Sent'
        : status === 'error'
        ? '❌ Failed'
        : '⚠️ Disabled';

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

  /**
   * Build a modern, responsive HTML layout for Meta lead emails.
   *
   * The template text itself stays simple (plain text with placeholders) and we
   * wrap it in this layout right before sending so both real + test emails look
   * identical and professional.
   */
  private buildLeadEmailHtml(params: {
    title: string;
    bodyText: string;
    advisorSignatureHtml?: string | null;
  }): string {
    const { title, bodyText } = params;

    // Clean up advisor signature for lead emails (e.g. remove duplicate
    // "Diese E-Mail wird im Auftrag ..." disclaimer which we show globally).
    // Signatures are stored HTML; do NOT escape again, just clean them so they
    // can be safely injected into the email layout without showing raw tags.
    const advisorSignatureHtml = this.cleanSignatureForLeadEmail(
      params.advisorSignatureHtml || null,
    );

    // Keep layout parity with test emails:
    // - preserve explicit line breaks from templates
    // - keep bullet/detail lines on separate rows
    // - if template body is already HTML, render it directly
    let paragraphs = '';
    const looksLikeHtml = /<[a-z][\s\S]*>/i.test(String(bodyText || ''));
    if (looksLikeHtml) {
      paragraphs = `<div style="font-size:14px;line-height:1.6;color:#111827;">${bodyText}</div>`;
    } else {
      const normalizedPlainText = String(bodyText || '')
        .replace(/\r\n/g, '\n')
        .replace(/:\s*-\s+/g, ':\n\n- ')
        .replace(/\s+-\s+/g, '\n\n- ')
        .replace(/\n{3,}/g, '\n\n');

      const rawLines = normalizedPlainText.split(/\r?\n/);
      paragraphs = rawLines
        .map((line) => {
          const text = line.trim();
          if (!text) {
            return '<div style="height:8px;line-height:8px;font-size:0;">&nbsp;</div>';
          }

          return `<p style="margin:0 0 10px 0;font-size:14px;line-height:1.6;color:#111827;">${text}</p>`;
        })
        .join('');
    }

    const signatureBlock = advisorSignatureHtml
      ? `<div style="margin-top:24px;border-top:1px solid #e5e7eb;padding-top:20px;">${advisorSignatureHtml}</div>`
      : '';

    return `<!DOCTYPE html>
<html lang="de">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${title}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#f3f4f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Oxygen,Ubuntu,Cantarell,'Open Sans','Helvetica Neue',sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f3f4f6;padding:24px 0;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:640px;background-color:#ffffff;border-radius:16px;box-shadow:0 10px 30px rgba(15,23,42,0.08);overflow:hidden;">
            <tr>
              <td style="padding:24px 24px 16px 24px;border-bottom:1px solid #e5e7eb;" align="left">
                <div style="display:flex;align-items:center;gap:8px;">
                  <div style="background-color:#002d51;border-radius:9999px;padding:10px 16px;display:inline-block;">
                    <span style="color:#ffffff;font-weight:700;font-size:16px;letter-spacing:0.04em;">FixFinanz</span>
                  </div>
                </div>
              </td>
            </tr>
            <tr>
              <td style="padding:24px 24px 8px 24px;" align="left">
                <h1 style="margin:0 0 12px 0;font-size:20px;line-height:1.3;color:#111827;">${title}</h1>
                ${paragraphs}
              </td>
            </tr>
            <tr>
              <td style="padding:0 24px 24px 24px;" align="left">
                ${signatureBlock}
              </td>
            </tr>
          </table>
          <div style="margin-top:16px;font-size:11px;color:#6b7280;text-align:center;max-width:640px;">
            Diese E-Mail wurde automatisch über die FixFinanz-Plattform versendet.
          </div>
        </td>
      </tr>
    </table>
  </body>
</html>`;
  }

  private escapeHtml(text: string): string {
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  private isPlaceholderName(name: string): boolean {
    const raw = (name || '').trim();
    if (!raw) return true;

    // Normalize common junk formatting coming from providers/templates, e.g.
    // "Unknown.", "unknown,", "Unknown -", etc.
    const normalized = raw
      .toLowerCase()
      .replace(/[\s\u00A0]+/g, ' ')
      .replace(/[\.,;:!\?\-_/]+$/g, '')
      .trim();

    return (
      !normalized ||
      normalized === 'unknown' ||
      normalized === 'unbekannt' ||
      normalized === 'n/a' ||
      normalized === 'na' ||
      normalized === 'null' ||
      normalized === 'undefined'
    );
  }

  private getFirstNameOrEmpty(name: string): string {
    if (this.isPlaceholderName(name)) return '';

    return (name || '').trim().split(/\s+/)[0] || '';
  }

  private getNameOrEmpty(name: string): string {
    if (this.isPlaceholderName(name)) return '';

    return (name || '').trim();
  }

  private buildCeoMagicLeadEmailHtml(params: {
    title: string;
    customerName: string;
    magicLink: string;
  }): string {
    const { title, customerName, magicLink } = params;

    // CEO lead customer emails should feel personal:
    // - use FIRST NAME only (not full name)
    // - if no usable name was transferred, show just "Hallo" (no comma)
    const firstName = this.getFirstNameOrEmpty(customerName);
    const safeFirstName = firstName ? this.escapeHtml(firstName) : '';

    const greetingHtml = safeFirstName
      ? `Hallo <span style="font-weight:600;">${safeFirstName}</span>`
      : 'Hallo';

    return `<!DOCTYPE html>
<html lang="de">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${title}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#f3f4f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Oxygen,Ubuntu,Cantarell,'Open Sans','Helvetica Neue',sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f3f4f6;padding:24px 0;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:640px;background-color:#ffffff;border-radius:16px;box-shadow:0 10px 30px rgba(15,23,42,0.08);overflow:hidden;">
            <tr>
              <td style="padding:24px 24px 16px 24px;border-bottom:1px solid #e5e7eb;" align="left">
                <div style="display:flex;align-items:center;gap:8px;">
                  <div style="background-color:#002d51;border-radius:9999px;padding:10px 16px;display:inline-block;">
                    <span style="color:#ffffff;font-weight:700;font-size:16px;letter-spacing:0.04em;">FixFinanz</span>
                  </div>
                </div>
              </td>
            </tr>
            <tr>
              <td style="padding:24px 24px 8px 24px;" align="left">
                <h1 style="margin:0 0 12px 0;font-size:20px;line-height:1.3;color:#111827;">${title}</h1>
                <p style="margin:0 0 10px 0;font-size:14px;line-height:1.6;color:#111827;">${greetingHtml}</p>
                <p style="margin:0 0 10px 0;font-size:14px;line-height:1.6;color:#111827;">wie versprochen, erhälst du hiermit deinen kostenlosen Zugang zu unserem Tool <strong>MitarbeiterPro</strong>. Messe kostenlos die tatsächliche Stimmung deiner Mitarbeiter.</p>
                <p style="margin:0 0 10px 0;font-size:14px;line-height:1.6;color:#111827;">Klicke jetzt auf den folgenden Button, um direkt zu deinem persönlichen Dashboard zu gelangen und dein Passwort zu vergeben:</p>
                <div style="text-align:center;margin:24px 0;">
                  <a href="${magicLink}" style="display:inline-block;background-color:#10b981;color:#ffffff;padding:12px 28px;border-radius:9999px;font-weight:600;font-size:15px;text-decoration:none;">Jetzt Zugang zu MitarbeiterPro aktivieren</a>
                </div>
                <p style="margin:0 0 10px 0;font-size:14px;line-height:1.6;color:#111827;">Nach dem Login findest du sofort dein erstes fertiges Analyse-Formular, das du direkt mit deinem Team teilen kannst. Ich freue mich darauf, die Ergebnisse gemeinsam mit dir auszuwerten.</p>
                <p style="margin:16px 0 0 0;font-size:14px;line-height:1.6;color:#111827;">Beste Grüße<br/>dein Team Fixfinanz</p>
              </td>
            </tr>
          </table>
          <div style="margin-top:16px;font-size:11px;color:#6b7280;text-align:center;max-width:640px;">
            Dieser Link führt dich auf die Registrierungsseite, auf der du dein Passwort zweimal eingibst, um die Registrierung abzuschließen.
          </div>
        </td>
      </tr>
    </table>
  </body>
</html>`;
  }

  /**
   * Some advisors include a generic FixFinanz disclaimer line directly in their
   * signature ("Diese E-Mail wird im Auftrag von ... über die FixFinanz-Plattform versendet.").
   * For lead notifications we show a global platform footer instead, so we strip
   * this line from the signature to avoid duplication.
   */
  private cleanSignatureForLeadEmail(signatureHtml: string | null): string | null {
    if (!signatureHtml) return null;

    // Remove paragraph that contains the German disclaimer sentence.
    const paragraphRegex =
      /<p[^>]*>[^<]*Diese E-Mail wird im Auftrag von[\s\S]*?FixFinanz-Plattform versendet\.[^<]*<\/p>/i;

    let cleaned = signatureHtml.replace(paragraphRegex, '');

    // Fallback: also remove any raw text occurrence without surrounding <p>.
    cleaned = cleaned.replace(
      /Diese E-Mail wird im Auftrag von[\s\S]*?FixFinanz-Plattform versendet\./i,
      '',
    );

    return cleaned.trim();
  }

  private async handleLeadEmailNotification(params: {
    pipelineId: string;
    leadUserId: string;
    leadEmail: string;
    timestamp: string;
    placeholders: Record<string, any>;
  }): Promise<void> {
    const { pipelineId, leadUserId, leadEmail, timestamp } = params;
    // Work on a shallow copy so that any CEO-specific adjustments (like
    // overriding deepLink with a magic registration URL) do not leak into the
    // advisor email placeholders which still need the internal /admin link.
    const placeholders = { ...(params.placeholders || {}) };

    // Decide whether this lead belongs to a CEO-leads campaign or a normal campaign.
    // We derive this from customers.lead_type which is set by the Meta lead ingestion
    // pipeline (see migrations add_lead_type_to_customers.sql).
    let categoryForLead: NotificationCategory = NotificationCategory.LEAD_NOTIFICATION;
    let magicRegistrationLink: string | null = null;
    try {
      const { data: customer, error } = await this.supabase
        .from('customers')
        .select('lead_type, invitation_token, invitation_expires_at')
        .eq('user_id', leadUserId)
        .maybeSingle();

      if (!error && customer && (customer as any).lead_type) {
        const leadType = String((customer as any).lead_type).toLowerCase();
        if (leadType === 'ceo') {
          categoryForLead = NotificationCategory.CEO_LEAD_NOTIFICATION;

          // For CEO leads we try to resolve the invitation token that was
          // generated via autoInviteCeoLeadByUserId/createInvitationForCustomer
          // so we can expose the public registration URL directly in the
          // template instead of the internal /admin/pipeline deep link.
          let token: string | null = (customer as any).invitation_token || null;
          const expiresRaw: string | null =
            (customer as any).invitation_expires_at || null;

          let tokenIsValid = false;
          if (token) {
            if (expiresRaw) {
              const expiresAt = new Date(expiresRaw);
              tokenIsValid = new Date() < expiresAt;
            } else {
              tokenIsValid = true;
            }
          }

          // If there is no usable token yet (old CEO leads created before the
          // invitation flow, or an expired token), generate and persist a fresh
          // one so that the [Magic_Registration_Link] placeholder in the CEO
          // customer template can always be resolved to a working
          // registration URL.
          if (!tokenIsValid) {
            try {
              const newToken = randomBytes(32).toString('hex');
              const expiresAt = new Date();
              expiresAt.setDate(expiresAt.getDate() + 7);

              const { error: updateError } = await this.supabase
                .from('customers')
                .update({
                  invitation_token: newToken,
                  invitation_sent_at: new Date().toISOString(),
                  invitation_expires_at: expiresAt.toISOString(),
                  updated_at: new Date().toISOString(),
                })
                .eq('user_id', leadUserId);

              if (!updateError) {
                token = newToken;
                tokenIsValid = true;
              } else {
                console.warn(
                  'handleLeadEmailNotification: failed to store fresh invitation token for CEO lead',
                  updateError.message || updateError,
                );
              }
            } catch (genErr: any) {
              console.warn(
                'handleLeadEmailNotification: error while generating invitation token for CEO lead',
                genErr?.message || genErr,
              );
            }
          }

          if (tokenIsValid && token) {
            const frontendUrl =
              this.configService.get<string>('FRONTEND_URL') ||
              'http://localhost:3002';
            const safeFrontendUrl = frontendUrl.replace(/\/$/, '');
            // Match frontend registration router: type must be "User" (capital U)
            // so that the invitation token is handled by CompleteRegistrationForm.
            magicRegistrationLink = `${safeFrontendUrl}/registration?type=User&token=${token}`;

            // Expose the magicRegistrationLink placeholder so
            // replacePlaceholders can fill (Magic_Registration_Link) or
            // (registration_link) in the CEO customer templates. We also
            // override deepLink for the customer email so any generic
            // "Zu Ihrem Anfrageprofil wechseln" text points to the
            // registration page instead of the admin pipeline.
            placeholders.magicRegistrationLink = magicRegistrationLink;
            placeholders.deepLink = magicRegistrationLink;
          }
        }
      }
    } catch (e) {
      // If we cannot determine the lead type we gracefully fall back to normal
      // lead_notification behaviour so existing flows keep working.
      console.warn(
        'handleLeadEmailNotification: failed to resolve lead_type, falling back to normal lead_notification category',
        e instanceof Error ? e.message : e,
      );
    }

    // Before doing any heavy work, check if we already sent a customer-facing
    // notification for this lead. This prevents the 10‑minute Meta sync scheduler
    // and manual re-imports from spamming the same person.
    const alreadySent = await this.hasLeadNotificationOutboxEntry({
      leadUserId,
      category: categoryForLead,
      type: NotificationType.FOR_CUSTOMER,
    });

    if (alreadySent) {
      const html = this.buildActivityHtml({
        status: 'disabled',
        title: 'Lead email notification',
        message:
          'E-Mail nicht erneut versendet: Für diesen Lead wurde bereits eine Benachrichtigung verschickt.',
      });
      await this.logLeadActivity(leadUserId, html);
      return;
    }

    // Try to load a pipeline-specific template for the resolved category. For CEO
    // leads this allows a completely separate email text and on/off switch.
    let template = await this.getEnabledPipelineTemplate(
      pipelineId,
      categoryForLead,
      NotificationType.FOR_CUSTOMER,
    );

    // Backwards compatibility: if this is a CEO lead but there is no dedicated
    // CEO template yet, fall back to the regular lead notification template so
    // that emails continue to be sent as before.
    if (!template && categoryForLead === NotificationCategory.CEO_LEAD_NOTIFICATION) {
      template = await this.getEnabledPipelineTemplate(
        pipelineId,
        NotificationCategory.LEAD_NOTIFICATION,
        NotificationType.FOR_CUSTOMER,
      );
    }

    if (!template) {
      const html = this.buildActivityHtml({
        status: 'disabled',
        title: 'Lead email notification',
        message:
          '⚠️ Warning: Email not delivered because the email notification system is deactivated.',
      });
      await this.logLeadActivity(leadUserId, html);
      return;
    }

    // Basic email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!leadEmail || !emailRegex.test(leadEmail)) {
      const html = this.buildActivityHtml({
        status: 'error',
        title: 'Lead email notification',
        message: `⚠️ Warning: Email delivery failed to ${leadEmail || 'N/A'}. Reason: Invalid email address.`,
      });
      await this.logLeadActivity(leadUserId, html);
      return;
    }

    // For CEO lead customer notifications we always want a personal greeting.
    // Ensure templates that use [customer_name] or similar placeholders get the
    // FIRST NAME (never "unknown" etc.). If the name was not present in the
    // incoming placeholders (common for custom Meta lead forms), fall back to
    // the persisted user record.
    if (categoryForLead === NotificationCategory.CEO_LEAD_NOTIFICATION) {
      const rawProvidedName =
        placeholders.customerName ||
        placeholders.customer_name ||
        placeholders.leadName ||
        placeholders.lead_name ||
        '';

      let firstName = this.getFirstNameOrEmpty(rawProvidedName);

      if (!firstName) {
        try {
          const { data: userRow, error } = await this.supabase
            .from('users')
            .select('first_name, last_name')
            .eq('id', leadUserId)
            .maybeSingle();

          if (!error && userRow) {
            const dbName = [
              (userRow as any).first_name,
              (userRow as any).last_name,
            ]
              .filter((v) => v && String(v).trim().length > 0)
              .join(' ')
              .trim();

            firstName = this.getFirstNameOrEmpty(dbName);
          }
        } catch (e) {
          // Ignore DB lookup errors and keep empty firstName fallback.
        }
      }

      placeholders.customerName = firstName;
      placeholders.customer_name = firstName;
      placeholders.leadName = firstName;
      placeholders.lead_name = firstName;
    }

    const title = this.replacePlaceholders(template.title, placeholders);
    let bodyText = this.replacePlaceholders(template.body, placeholders);

    // Append link explicitly to ensure it is always present for the customer.
    // For CEO leads the magic registration URL is already prominently shown in
    // the MitarbeiterPro template/button, so we avoid adding an extra raw link
    // line to keep the design identical to the preview.
    if (
      placeholders.deepLink &&
      categoryForLead !== NotificationCategory.CEO_LEAD_NOTIFICATION
    ) {
      bodyText += `\n\nZu Ihrem Anfrageprofil wechseln: ${placeholders.deepLink}`;
    }

    // Load advisor signature HTML if configured
    let advisorSignatureHtml: string | null = null;
    if (template.signature_id) {
      const { data: signature } = await this.supabase
        .from('email_signatures')
        .select('signature')
        .eq('id', template.signature_id)
        .single();

      const storedSignature = (signature as any)?.signature || null;
      const decodedSignature = storedSignature
        ? HtmlSanitizer.decode(storedSignature)
        : null;

      advisorSignatureHtml = this.cleanSignatureForLeadEmail(decodedSignature);
    }

    let htmlBody: string;

    if (
      categoryForLead === NotificationCategory.CEO_LEAD_NOTIFICATION &&
      magicRegistrationLink
    ) {
      const customerNameForCeo =
        placeholders.customerName ||
        placeholders.customer_name ||
        placeholders.leadName ||
        placeholders.lead_name ||
        '';

      htmlBody = this.buildCeoMagicLeadEmailHtml({
        title,
        customerName: customerNameForCeo,
        magicLink: magicRegistrationLink,
      });
    } else {
      htmlBody = this.buildLeadEmailHtml({
        title,
        bodyText,
        advisorSignatureHtml,
      });
    }

    const outboxId = randomUUID();

    // Create outbox entry first so SendGrid event webhooks can correlate delivery/bounce.
    try {
      await this.logToOutbox(
        placeholders.advisorUserId || leadUserId,
        template.id,
        categoryForLead,
        NotificationType.FOR_CUSTOMER,
        leadEmail,
        template.cc_emails || [],
        title,
        htmlBody,
        undefined,
        {
          outboxId,
          leadUserId,
          status: 'queued',
        },
      );
    } catch (e) {
      // Don't block sending if outbox logging fails.
      console.error('Failed to create email_outbox entry for lead email', e);
    }

    try {
      const providerMessageId = await this.emailService.sendEmail(leadEmail, title, htmlBody, {
        cc: template.cc_emails || [],
        customArgs: {
          fixfinanz_outbox_id: outboxId,
          fixfinanz_lead_user_id: leadUserId,
        },
      });

      await this.updateOutbox(outboxId, {
        status: 'sent',
        provider_message_id: providerMessageId,
        last_event: 'sent',
        last_event_at: new Date().toISOString(),
        error_message: null,
      });

      const html = this.buildActivityHtml({
        status: 'success',
        title: 'Lead email notification',
        message: `Email notification sent successfully to ${leadEmail} on ${timestamp}.`,
      });
      await this.logLeadActivity(leadUserId, html);
    } catch (error) {
      await this.updateOutbox(outboxId, {
        status: 'error',
        error_message: (error as any)?.message || 'Unknown error',
        last_event: 'error',
        last_event_at: new Date().toISOString(),
      });

      const html = this.buildActivityHtml({
        status: 'error',
        title: 'Lead email notification',
        message: `⚠️ Warning: Email delivery failed to ${leadEmail}. Reason: ${(error as any)?.message || 'Unknown error'}.`,
      });
      await this.logLeadActivity(leadUserId, html);
    }
  }

  private async handleAdvisorEmailNotification(params: {
    pipelineId: string;
    leadUserId: string;
    advisorUserId: string;
    advisorEmail?: string;
    timestamp: string;
    placeholders: Record<string, any>;
  }): Promise<void> {
    const {
      pipelineId,
      leadUserId,
      advisorUserId,
      advisorEmail,
      timestamp,
      placeholders,
    } = params;

    // Prevent duplicate advisor notifications for the same lead. This uses the
    // email_outbox table as a single source of truth so both webhook and
    // scheduled lead imports behave consistently.
    const alreadySent = await this.hasLeadNotificationOutboxEntry({
      leadUserId,
      category: NotificationCategory.LEAD_NOTIFICATION,
      type: NotificationType.FOR_ADVISOR,
    });

    if (alreadySent) {
      const html = this.buildActivityHtml({
        status: 'disabled',
        title: 'Advisor email notification',
        message:
          'E-Mail nicht erneut versendet: Der Berater wurde für diesen Lead bereits informiert.',
      });
      await this.logLeadActivity(leadUserId, html);
      return;
    }

    const template = await this.getEnabledPipelineTemplate(
      pipelineId,
      NotificationCategory.LEAD_NOTIFICATION,
      NotificationType.FOR_ADVISOR,
    );

    if (!template) {
      const html = this.buildActivityHtml({
        status: 'disabled',
        title: 'Advisor email notification',
        message:
          '⚠️ Warning: Email not delivered because the advisor email notification system is deactivated.',
      });
      await this.logLeadActivity(leadUserId, html);
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!advisorEmail || !emailRegex.test(advisorEmail)) {
      const html = this.buildActivityHtml({
        status: 'error',
        title: 'Advisor email notification',
        message: `⚠️ Warning: Email delivery failed to ${advisorEmail || 'N/A'}. Reason: Invalid advisor email address.`,
      });
      await this.logLeadActivity(leadUserId, html);
      return;
    }

    // Advisor emails should never display placeholder names like "unknown".
    // If no usable name exists, we will show a generic intro sentence.
    const rawProvidedName =
      placeholders.customerName ||
      placeholders.customer_name ||
      placeholders.leadName ||
      placeholders.lead_name ||
      '';

    let leadNameForAdvisor = this.getNameOrEmpty(rawProvidedName);

    // Fallback: if the name was not included in placeholders (common for custom
    // Meta lead forms), resolve it from the persisted user record.
    if (!leadNameForAdvisor) {
      try {
        const { data: userRow, error } = await this.supabase
          .from('users')
          .select('first_name, last_name')
          .eq('id', leadUserId)
          .maybeSingle();

        if (!error && userRow) {
          const dbName = [
            (userRow as any).first_name,
            (userRow as any).last_name,
          ]
            .filter((v) => v && String(v).trim().length > 0)
            .join(' ')
            .trim();

          leadNameForAdvisor = this.getNameOrEmpty(dbName);
        }
      } catch (e) {
        // Ignore DB lookup errors and keep empty leadNameForAdvisor fallback.
      }
    }

    placeholders.customerName = leadNameForAdvisor;
    placeholders.customer_name = leadNameForAdvisor;
    placeholders.leadName = leadNameForAdvisor;
    placeholders.lead_name = leadNameForAdvisor;

    const title = this.replacePlaceholders(template.title, placeholders);
    let bodyText = this.replacePlaceholders(template.body, placeholders);

    // Clean up advisor intro lines:
    // - If we HAVE a lead name: keep the more personal "von <name>" line and drop
    //   the generic duplicate if it exists.
    // - If we DON'T have a lead name: drop any "von ..." line (it would read
    //   "von erhalten") and ensure we show exactly one generic sentence.
    {
      const genericLine = 'Du hast eine neue Kundenanfrage erhalten.';
      const genericRegex = /^du hast eine neue kundenanfrage erhalten\.?$/i;
      const personalRegex = /^du hast eine neue kundenanfrage von\b/i;
      const personalMissingNameRegex = /\bvon\s+erhalten\.?$/i;

      const rawLines = bodyText.split(/\r?\n/);

      const hasPersonalLineWithName = rawLines.some((l) => {
        const t = (l || '').trim();
        if (!t) return false;
        if (!personalRegex.test(t)) return false;
        return !personalMissingNameRegex.test(t);
      });

      const seen = new Set<string>();
      const cleaned: string[] = [];

      for (const line of rawLines) {
        const trimmed = (line || '').trim();

        if (!trimmed) {
          cleaned.push('');
          continue;
        }

        // Remove personalized line when name is missing
        if (!leadNameForAdvisor && personalRegex.test(trimmed)) {
          continue;
        }

        // If we have a real personalized line, drop the generic duplicate.
        if (leadNameForAdvisor && hasPersonalLineWithName && genericRegex.test(trimmed)) {
          continue;
        }

        const key = trimmed.toLowerCase();
        if (seen.has(key)) {
          continue;
        }
        seen.add(key);

        cleaned.push(line);
      }

      // Ensure exactly one generic intro line when we have no name.
      if (!leadNameForAdvisor) {
        const hasGeneric = cleaned.some((l) => genericRegex.test((l || '').trim()));
        if (!hasGeneric) {
          const firstNonEmptyIdx = cleaned.findIndex((l) => (l || '').trim().length > 0);
          if (firstNonEmptyIdx >= 0) {
            cleaned.splice(firstNonEmptyIdx, 0, genericLine);
          } else {
            cleaned.push(genericLine);
          }
        }
      }

      bodyText = cleaned.join('\n');
    }

    // Always include deep link for advisors
    if (placeholders.deepLink) {
      bodyText += `\n\nDiesen Lead im FixFinanz-Pipeline öffnen: ${placeholders.deepLink}`;
    }

    // Load advisor signature HTML if configured
    let advisorSignatureHtml: string | null = null;
    if (template.signature_id) {
      const { data: signature } = await this.supabase
        .from('email_signatures')
        .select('signature')
        .eq('id', template.signature_id)
        .single();

      const storedSignature = (signature as any)?.signature || null;
      const decodedSignature = storedSignature
        ? HtmlSanitizer.decode(storedSignature)
        : null;

      advisorSignatureHtml = this.cleanSignatureForLeadEmail(decodedSignature);
    }

    const htmlBody = this.buildLeadEmailHtml({
      title,
      bodyText,
      advisorSignatureHtml,
    });

    const outboxId = randomUUID();

    try {
      await this.logToOutbox(
        advisorUserId,
        template.id,
        NotificationCategory.LEAD_NOTIFICATION,
        NotificationType.FOR_ADVISOR,
        advisorEmail,
        template.cc_emails || [],
        title,
        htmlBody,
        undefined,
        {
          outboxId,
          leadUserId,
          status: 'queued',
        },
      );
    } catch (e) {
      console.error('Failed to create email_outbox entry for advisor email', e);
    }

    try {
      const providerMessageId = await this.emailService.sendEmail(advisorEmail, title, htmlBody, {
        cc: template.cc_emails || [],
        customArgs: {
          fixfinanz_outbox_id: outboxId,
          fixfinanz_lead_user_id: leadUserId,
        },
      });

      await this.updateOutbox(outboxId, {
        status: 'sent',
        provider_message_id: providerMessageId,
        last_event: 'sent',
        last_event_at: new Date().toISOString(),
        error_message: null,
      });

      const html = this.buildActivityHtml({
        status: 'success',
        title: 'Advisor email notification',
        message: `Email notification sent successfully to ${advisorEmail} on ${timestamp}.`,
      });
      await this.logLeadActivity(leadUserId, html);
    } catch (error) {
      await this.updateOutbox(outboxId, {
        status: 'error',
        error_message: (error as any)?.message || 'Unknown error',
        last_event: 'error',
        last_event_at: new Date().toISOString(),
      });

      const html = this.buildActivityHtml({
        status: 'error',
        title: 'Advisor email notification',
        message: `⚠️ Warning: Email delivery failed to ${advisorEmail}. Reason: ${(error as any)?.message || 'Unknown error'}.`,
      });
      await this.logLeadActivity(leadUserId, html);
    }
  }

  // ─── Event-Type Notification Templates ───────────────────────────────────────

  /**
   * Get all notification templates for a given event type.
   */
  async getEventTypeTemplates(userId: string, eventTypeId: string) {
    const { data: templates, error } = await this.supabase
      .from('notification_templates')
      .select('id, category, type, title, body, cc_emails, signature_id, is_default, is_enabled, event_type_id, created_at, updated_at')
      .eq('event_type_id', eventTypeId)
      .eq('user_id', userId);

    if (error) throw new Error(`Failed to fetch event-type templates: ${error.message}`);
    return templates || [];
  }

  /**
   * Create a notification template for a specific event type.
   */
  async createEventTypeTemplate(
    userId: string,
    eventTypeId: string,
    template: {
      type: string;
      title: string;
      body: string;
      cc_emails?: string[];
      signature_id?: string;
      is_enabled?: boolean;
    },
  ) {
    // Check if a template for this type already exists for this event type
    const { data: existing } = await this.supabase
      .from('notification_templates')
      .select('id')
      .eq('event_type_id', eventTypeId)
      .eq('user_id', userId)
      .eq('type', template.type)
      .maybeSingle();

    if (existing) {
      throw new Error('A template for this notification type already exists for this event type');
    }

    const { data, error } = await this.supabase
      .from('notification_templates')
      .insert([{
        user_id: userId,
        event_type_id: eventTypeId,
        category: NotificationCategory.EVENT_TYPE,
        type: template.type,
        title: template.title,
        body: template.body,
        cc_emails: template.cc_emails || [],
        signature_id: template.signature_id || null,
        is_default: false,
        is_enabled: template.is_enabled ?? true,
      }])
      .select()
      .single();

    if (error) throw new Error(`Failed to create event-type template: ${error.message}`);
    return data;
  }

  /**
   * Update a notification template for a specific event type.
   */
  async updateEventTypeTemplate(
    userId: string,
    eventTypeId: string,
    templateId: string,
    template: {
      title?: string;
      body?: string;
      cc_emails?: string[];
      signature_id?: string | null;
      is_enabled?: boolean;
    },
  ) {
    const { data: existing, error: fetchError } = await this.supabase
      .from('notification_templates')
      .select('*')
      .eq('id', templateId)
      .eq('user_id', userId)
      .eq('event_type_id', eventTypeId)
      .single();

    if (fetchError || !existing) {
      throw new NotFoundException('Template not found or you do not have permission to update it');
    }

    const { data, error } = await this.supabase
      .from('notification_templates')
      .update({ ...template, updated_at: new Date().toISOString() })
      .eq('id', templateId)
      .eq('user_id', userId)
      .eq('event_type_id', eventTypeId)
      .select()
      .single();

    if (error) throw new Error(`Failed to update event-type template: ${error.message}`);
    return data;
  }

  /**
   * Update is_enabled status for a specific event-type template.
   */
  async updateEventTypeTemplateStatus(
    userId: string,
    eventTypeId: string,
    templateId: string,
    isEnabled: boolean,
  ) {
    const { data: existing, error: fetchError } = await this.supabase
      .from('notification_templates')
      .select('id')
      .eq('id', templateId)
      .eq('user_id', userId)
      .eq('event_type_id', eventTypeId)
      .single();

    if (fetchError || !existing) {
      throw new NotFoundException('Template not found or you do not have permission to update it');
    }

    const { data, error } = await this.supabase
      .from('notification_templates')
      .update({ is_enabled: isEnabled, updated_at: new Date().toISOString() })
      .eq('id', templateId)
      .eq('user_id', userId)
      .eq('event_type_id', eventTypeId)
      .select()
      .single();

    if (error) throw new Error(`Failed to update template status: ${error.message}`);
    return { success: true, data };
  }

  // ─── Event-Type Notification Settings ────────────────────────────────────────

  /**
   * Get the enabled/disabled state of all notification types for a given event type.
   * Types: confirmation | reminder | cancellation | followup
   * Stored in notification_settings with category='event_type' and type='{notificationType}_{eventTypeId}'
   */
  async getEventTypeNotificationSettings(
    advisorUserId: string,
    eventTypeId: string,
  ): Promise<Record<string, boolean>> {
    const types = ['confirmation', 'reminder', 'cancellation', 'followup', 'update'];
    const { data } = await this.supabase
      .from('notification_settings')
      .select('type, is_enabled')
      .eq('user_id', advisorUserId)
      .eq('category', 'event_type')
      .in('type', types.map((t) => `${t}_${eventTypeId}`));

    const result: Record<string, boolean> = {};
    // Default: all enabled
    for (const t of types) result[t] = true;

    if (Array.isArray(data)) {
      for (const row of data) {
        // Extract notification type from composite key (e.g. 'confirmation_abc123' -> 'confirmation')
        const notifType = row.type.replace(`_${eventTypeId}`, '');
        result[notifType] = row.is_enabled;
      }
    }

    return result;
  }

  /**
   * Enable or disable a single notification type for a given event type.
   */
  async setEventTypeNotificationSetting(
    advisorUserId: string,
    eventTypeId: string,
    notifType: string,
    isEnabled: boolean,
  ): Promise<void> {
    const compositeType = `${notifType}_${eventTypeId}`;
    const { error } = await this.supabase
      .from('notification_settings')
      .upsert(
        {
          user_id: advisorUserId,
          category: 'event_type',
          type: compositeType,
          is_enabled: isEnabled,
        },
        { onConflict: 'user_id,category,type' },
      );

    if (error && error.code !== '23505') {
      throw new Error(`Failed to update event-type notification setting: ${error.message}`);
    }
  }

  private mapSourceToLegacyTemplateCategory(source?: string | null): NotificationCategory {
    if (source === 'Phone') {
      return NotificationCategory.TELEPHONE_APPOINTMENTS;
    }
    return NotificationCategory.VIDEO_CONSULTATION;
  }

  private parseTimeToMinutes(timeValue: string): number | null {
    if (!timeValue) return null;
    const normalized = String(timeValue).split('.').shift()?.trim() || '';
    const parts = normalized.split(':').map((p) => Number(p));
    if (parts.length < 2 || parts.some((n) => !Number.isFinite(n))) return null;
    const [h, m] = parts;
    return h * 60 + m;
  }

  private formatDurationLabel(startTime: string, endTime: string): string {
    const startMinutes = this.parseTimeToMinutes(startTime);
    const endMinutes = this.parseTimeToMinutes(endTime);
    if (startMinutes === null || endMinutes === null || endMinutes <= startMinutes) {
      return '';
    }

    const total = endMinutes - startMinutes;
    return `${total} Minuten`;
  }

  private formatMeetingTypeLabel(source?: string | null): string {
    if (!source) return '';
    if (source === 'Phone') return 'Telefon';
    if (source === 'Office Location') return 'Vor Ort';
    return source;
  }

  private formatNotificationDate(dateValue: string): string {
    const raw = String(dateValue || '').trim();
    if (!raw) return '';

    const dmyMatch = raw.match(/^(\d{1,2})\.(\d{1,2})\.(\d{2}|\d{4})$/);
    if (dmyMatch) {
      const dd = dmyMatch[1].padStart(2, '0');
      const mm = dmyMatch[2].padStart(2, '0');
      const yyyy =
        dmyMatch[3].length === 2 ? `20${dmyMatch[3]}` : dmyMatch[3];
      return `${dd}.${mm}.${yyyy}`;
    }

    const isoMatch = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (isoMatch) {
      const yyyy = isoMatch[1];
      const mm = isoMatch[2].padStart(2, '0');
      const dd = isoMatch[3].padStart(2, '0');
      return `${dd}.${mm}.${yyyy}`;
    }

    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) return raw;

    const dd = String(parsed.getDate()).padStart(2, '0');
    const mm = String(parsed.getMonth() + 1).padStart(2, '0');
    const yyyy = String(parsed.getFullYear());
    return `${dd}.${mm}.${yyyy}`;
  }

  private formatNotificationTime(timeValue: string): string {
    const raw = String(timeValue || '').trim();
    if (!raw) return '';

    const stripped = raw.replace(/\s*uhr$/i, '').trim();
    const match = stripped.match(/(\d{1,2}):(\d{2})/);
    if (!match) return stripped;

    const hh = String(Number(match[1])).padStart(2, '0');
    const mm = match[2];
    return `${hh}:${mm}`;
  }

  private async getEventTypeEmailTemplate(options: {
    advisorUserId: string;
    eventTypeId: string | null;
    notificationType:
      | 'appointment_confirmation'
      | 'date_change'
      | 'appointment_reminder'
      | 'appointment_cancellation';
    source?: string | null;
  }): Promise<any | null> {
    const { advisorUserId, eventTypeId, notificationType, source } = options;
    const selectFields =
      'id, title, body, cc_emails, signature_id, is_enabled, category, type, updated_at, event_type_id';
    // 1) For event-type bookings, only use exact event_type_id templates.
    // If none exists, return null so caller falls back to the same default text
    // used by the test-email experience.
    // 1) Preferred: exact event-type template
    if (eventTypeId) {
      const { data: rows, error } = await this.supabase
        .from('notification_templates')
        .select(selectFields)
        .eq('user_id', advisorUserId)
        .eq('category', NotificationCategory.EVENT_TYPE)
        .eq('event_type_id', eventTypeId)
        .eq('type', notificationType)
        .order('updated_at', { ascending: false })
        .limit(1);

      if (error) {
        console.warn(
          `[Notifications] event-type template lookup failed (${notificationType}): ${error.message}`,
        );
      } else if (Array.isArray(rows) && rows.length > 0) {
        return rows[0];
      }

      return null;
    }

    // 2) Compatibility fallback: generic event_type template without event_type_id
    const { data: genericRows, error: genericError } = await this.supabase
      .from('notification_templates')
      .select(selectFields)
      .eq('user_id', advisorUserId)
      .eq('category', NotificationCategory.EVENT_TYPE)
      .is('event_type_id', null)
      .eq('type', notificationType)
      .order('updated_at', { ascending: false })
      .limit(1);

    if (genericError) {
      console.warn(
        `[Notifications] generic event_type template lookup failed (${notificationType}): ${genericError.message}`,
      );
    } else if (Array.isArray(genericRows) && genericRows.length > 0) {
      return genericRows[0];
    }

    // 3) Cross-event-type fallback: take latest event_type template for this type
    // (needed for older data models/constraints where per-event-type rows were not consistently persisted)
    const { data: anyEventTypeRows, error: anyEventTypeError } = await this.supabase
      .from('notification_templates')
      .select(selectFields)
      .eq('user_id', advisorUserId)
      .eq('category', NotificationCategory.EVENT_TYPE)
      .eq('type', notificationType)
      .order('updated_at', { ascending: false })
      .limit(1);

    if (anyEventTypeError) {
      console.warn(
        `[Notifications] any-event_type template lookup failed (${notificationType}): ${anyEventTypeError.message}`,
      );
    } else if (Array.isArray(anyEventTypeRows) && anyEventTypeRows.length > 0) {
      return anyEventTypeRows[0];
    }

    // 4) Legacy fallback: classic appointment templates by source category
    const legacyCategory = this.mapSourceToLegacyTemplateCategory(source);
    const { data: legacyRows, error: legacyError } = await this.supabase
      .from('notification_templates')
      .select(selectFields)
      .eq('user_id', advisorUserId)
      .eq('category', legacyCategory)
      .eq('type', notificationType)
      .order('updated_at', { ascending: false })
      .limit(1);

    if (legacyError) {
      console.warn(
        `[Notifications] legacy template lookup failed (${notificationType}/${legacyCategory}): ${legacyError.message}`,
      );
      return null;
    }

    return Array.isArray(legacyRows) && legacyRows.length > 0 ? legacyRows[0] : null;
  }

  /**
   * Send a booking confirmation email for a public booking (via event-type link).
   * Only sends if 'confirmation' notification is enabled for this event type.
   * Falls back to a simple hardcoded template if no custom one exists.
   */
  /**
   * Notify the advisor when someone books via their public event-type link.
   * Sends to advisor's email; uses 'appointment_confirmation' template (advisor copy)
   * if one exists, otherwise a hardcoded default.
   */
  async sendPublicBookingAdvisorNotification(params: {
    advisorUserId: string;
    advisorEmail: string;
    advisorName: string;
    eventTypeId: string;
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    date: string;
    startTime: string;
    endTime: string;
    eventTypeTitle: string;
    source?: string | null;
  }): Promise<void> {
    const { advisorEmail, advisorName, eventTypeId, advisorUserId,
      customerName, customerEmail, customerPhone, date, startTime, eventTypeTitle } = params;
    const formattedDate = this.formatNotificationDate(date);
    const formattedStartTime = this.formatNotificationTime(startTime);

    // Check if confirmation notification is enabled for this event type
    const settings = await this.getEventTypeNotificationSettings(advisorUserId, eventTypeId);
    if (!settings['confirmation']) return;

    // Build default body (no custom advisor-copy template yet)
    const subject = `Neue Buchung: ${eventTypeTitle} mit ${customerName}`;
    const bodyText = [
      `Hallo ${advisorName},`,
      '',
      `Ein neuer Termin wurde über Ihren Buchungslink gebucht.`,
      '',
      `Termin-Typ: ${eventTypeTitle}`,
      `Datum: ${formattedDate}`,
      `Uhrzeit: ${formattedStartTime}`,
      '',
      `Kunde: ${customerName}`,
      `E-Mail: ${customerEmail}`,
      `Telefon: ${customerPhone || '–'}`,
      '',
      'Mit freundlichen Grüßen,',
      'Das FixFinanz-Team',
    ].join('\n');

    const htmlBody = this.buildLeadEmailHtml({ title: subject, bodyText });

    try {
      await this.emailService.sendEmail(advisorEmail, subject, htmlBody);
    } catch (err) {
      console.warn(`sendPublicBookingAdvisorNotification failed: ${err?.message}`);
    }
  }

  async sendPublicBookingConfirmation(params: {
    advisorUserId: string;
    eventTypeId: string;
    customerEmail: string;
    customerName: string;
    advisorName: string;
    date: string;
    startTime: string;
    endTime: string;
    eventTypeTitle: string;
    source?: string | null;
  }): Promise<void> {
    const { advisorUserId, eventTypeId, customerEmail, customerName, advisorName, date, startTime, endTime, eventTypeTitle, source } = params;
    const duration = this.formatDurationLabel(startTime, endTime);
    const meetingType = this.formatMeetingTypeLabel(source);
    const formattedDate = this.formatNotificationDate(date);
    const formattedStartTime = this.formatNotificationTime(startTime);
    const formattedEndTime = this.formatNotificationTime(endTime);
    const appointmentTime = `${formattedStartTime} – ${formattedEndTime}`;

    // 1. Check if confirmation notification is enabled for this event type
    const settings = await this.getEventTypeNotificationSettings(advisorUserId, eventTypeId);
    if (!settings['confirmation']) {
      return; // Disabled — skip
    }

    const template = await this.getEventTypeEmailTemplate({
      advisorUserId,
      eventTypeId,
      notificationType: 'appointment_confirmation',
      source,
    });

    // If a template exists but has been explicitly disabled, skip
    if (template && template.is_enabled === false) {
      return;
    }

    // 3. Build placeholders
    const placeholders = {
      customerName,
      customer_name: customerName,
      advisorName,
      advisor_name: advisorName,
      date: formattedDate,
      appointment_date: formattedDate,
      time: appointmentTime,
      appointment_time: appointmentTime,
      startTime: formattedStartTime,
      endTime: formattedEndTime,
      eventTypeTitle,
      duration,
      meeting_type: meetingType,
      meetingType,
      type: meetingType,
    };

    // 4. Resolve subject + body from custom template or fallback
    let subject: string;
    let bodyText: string;

    if (template) {
      subject = this.replacePlaceholders(template.title, placeholders);
      bodyText = this.replacePlaceholders(template.body, placeholders);
    } else {
      // Default fallback template (aligned with frontend default)
      subject = `Terminbestätigung`;
      bodyText = [
        `Hallo ${customerName},`,
        '',
        `Ihr Termin wurde erfolgreich bestätigt.`,
        '',
        `Details:`,
        `- Datum: ${formattedDate}`,
        `- Uhrzeit: ${appointmentTime}`,
        `- Dauer: ${duration}`,
        `- Art des Gesprächs: ${meetingType}`,
        '',
        `Bei Fragen oder falls Sie den Termin verschieben müssen, kontaktieren Sie uns bitte.`,
        '',
        'Beste Grüße',
        'dein Team Fixfinanz',
      ].join('\n');
    }

    // 5. Fetch and append signature if configured
    let signatureHtml: string | null = null;
    if (template?.signature_id) {
      const { data: sig } = await this.supabase
        .from('email_signatures')
        .select('content')
        .eq('id', template.signature_id)
        .single();
      if (sig?.content) signatureHtml = sig.content;
    }

    // 6. Wrap body in proper responsive HTML layout
    const htmlBody = this.buildLeadEmailHtml({
      title: subject,
      bodyText,
      advisorSignatureHtml: signatureHtml,
    });

    // 7. Send — never block booking success on email failure
    try {
      await this.emailService.sendEmail(customerEmail, subject, htmlBody, {
        cc: template?.cc_emails || [],
      });
    } catch (err) {
      console.warn(`sendPublicBookingConfirmation email failed: ${err?.message}`);
    }
  }

  /**
   * Notify the customer when an appointment date/time is changed by the advisor.
   */
  async sendAppointmentDateChangeNotification(params: {
    advisorUserId: string;
    eventTypeId: string | null;
    customerEmail: string;
    customerName: string;
    advisorName: string;
    oldDate: string;
    oldStartTime: string;
    newDate: string;
    startTime: string;
    endTime: string;
    eventTypeTitle: string;
    source?: string | null;
  }): Promise<void> {
    const { advisorUserId, eventTypeId, customerEmail, customerName, advisorName,
      oldDate, oldStartTime, newDate, startTime, endTime, eventTypeTitle, source } = params;
    const duration = this.formatDurationLabel(startTime, endTime);
    const meetingType = this.formatMeetingTypeLabel(source);
    const formattedOldDate = this.formatNotificationDate(oldDate);
    const formattedOldStartTime = this.formatNotificationTime(oldStartTime);
    const formattedNewDate = this.formatNotificationDate(newDate);
    const formattedStartTime = this.formatNotificationTime(startTime);
    const formattedEndTime = this.formatNotificationTime(endTime);
    const appointmentTime = `${formattedStartTime} – ${formattedEndTime}`;

    if (eventTypeId) {
      const settings = await this.getEventTypeNotificationSettings(advisorUserId, eventTypeId);
      if (!settings['update']) return;
    }

    const template = await this.getEventTypeEmailTemplate({
      advisorUserId,
      eventTypeId,
      notificationType: 'date_change',
      source,
    });

    if (template && template.is_enabled === false) return;

    let subject: string;
    let bodyText: string;
    let signatureHtml: string | null = null;

    if (template) {
      const placeholders = {
        customerName, customer_name: customerName,
        advisorName, advisor_name: advisorName,
        oldDate: formattedOldDate,
        old_date: formattedOldDate,
        oldTime: formattedOldStartTime,
        old_time: formattedOldStartTime,
        oldStartTime: formattedOldStartTime,
        date: formattedNewDate,
        appointment_date: formattedNewDate,
        time: appointmentTime,
        appointment_time: appointmentTime,
        startTime: formattedStartTime,
        endTime: formattedEndTime,
        eventTypeTitle,
        duration,
        meeting_type: meetingType,
        meetingType,
        type: meetingType,
      };
      subject = this.replacePlaceholders(template.title, placeholders);
      bodyText = this.replacePlaceholders(template.body, placeholders);
      if (template.signature_id) {
        const { data: sig } = await this.supabase
          .from('email_signatures').select('content').eq('id', template.signature_id).single();
        if (sig?.content) signatureHtml = sig.content;
      }
    } else {
      subject = `Termin\u00e4nderung`;
      bodyText = [
        `Hallo ${customerName},`,
        '',
        `Ihr Termin wurde auf einen neuen Zeitpunkt verlegt.`,
        '',
        `Neue Details:`,
        `- Datum: ${formattedNewDate}`,
        `- Uhrzeit: ${appointmentTime}`,
        `- Dauer: ${duration}`,
        `- Art des Gespr\u00e4chs: ${meetingType}`,
        '',
        `Bitte notieren Sie sich den neuen Termin. Sollten Sie Fragen haben, stehen wir Ihnen gerne zur Verf\u00fcgung.`,
        '',
        'Beste Gr\u00fc\u00dfe',
        'dein Team Fixfinanz',
      ].join('\n');
    }

    const htmlBody = this.buildLeadEmailHtml({ title: subject, bodyText, advisorSignatureHtml: signatureHtml });
    try {
      await this.emailService.sendEmail(customerEmail, subject, htmlBody);
    } catch (err) {
      console.warn(`sendAppointmentDateChangeNotification failed: ${err?.message}`);
    }
  }

  /**
   * Send a reminder email to the customer ~24 h before their appointment.
   * Called by the scheduler cron job.
   */
  async sendAppointmentReminderNotification(params: {
    advisorUserId: string;
    eventTypeId: string | null;
    customerEmail: string;
    customerName: string;
    advisorName: string;
    date: string;
    startTime: string;
    endTime: string;
    eventTypeTitle: string;
    source?: string | null;
  }): Promise<{ status: 'sent' | 'skipped' | 'failed' }> {
    const { advisorUserId, eventTypeId, customerEmail, customerName, advisorName,
      date, startTime, endTime, eventTypeTitle, source } = params;
    const duration = this.formatDurationLabel(startTime, endTime);
    const meetingType = this.formatMeetingTypeLabel(source);
    const formattedDate = this.formatNotificationDate(date);
    const formattedStartTime = this.formatNotificationTime(startTime);
    const formattedEndTime = this.formatNotificationTime(endTime);
    const appointmentTime = `${formattedStartTime} – ${formattedEndTime}`;

    if (eventTypeId) {
      const settings = await this.getEventTypeNotificationSettings(advisorUserId, eventTypeId);
      if (!settings['reminder']) return { status: 'skipped' };
    }

    const template = await this.getEventTypeEmailTemplate({
      advisorUserId,
      eventTypeId,
      notificationType: 'appointment_reminder',
      source,
    });

    if (template && template.is_enabled === false) return { status: 'skipped' };

    let subject: string;
    let bodyText: string;
    let signatureHtml: string | null = null;

    if (template) {
      const placeholders = {
        customerName, customer_name: customerName,
        advisorName, advisor_name: advisorName,
        date: formattedDate,
        appointment_date: formattedDate,
        time: appointmentTime,
        appointment_time: appointmentTime,
        startTime: formattedStartTime,
        endTime: formattedEndTime,
        eventTypeTitle,
        duration,
        meeting_type: meetingType,
        meetingType,
        type: meetingType,
      };
      subject = this.replacePlaceholders(template.title, placeholders);
      bodyText = this.replacePlaceholders(template.body, placeholders);
      if (template.signature_id) {
        const { data: sig } = await this.supabase
          .from('email_signatures').select('content').eq('id', template.signature_id).single();
        if (sig?.content) signatureHtml = sig.content;
      }
    } else {
      subject = `Terminerinnerung`;
      bodyText = [
        `Hallo ${customerName},`,
        '',
        `Dies ist eine Erinnerung an Ihren bevorstehenden Termin.`,
        '',
        `Details:`,
        `- Datum: ${formattedDate}`,
        `- Uhrzeit: ${appointmentTime}`,
        `- Dauer: ${duration}`,
        `- Art des Gespr\u00e4chs: ${meetingType}`,
        '',
        `Bitte erscheinen Sie p\u00fcnktlich. Falls Sie den Termin nicht wahrnehmen k\u00f6nnen, benachrichtigen Sie uns bitte rechtzeitig.`,
        '',
        'Beste Gr\u00fc\u00dfe',
        'dein Team Fixfinanz',
      ].join('\n');
    }

    const htmlBody = this.buildLeadEmailHtml({ title: subject, bodyText, advisorSignatureHtml: signatureHtml });
    try {
      await this.emailService.sendEmail(customerEmail, subject, htmlBody);
      return { status: 'sent' };
    } catch (err) {
      console.warn(`sendAppointmentReminderNotification failed: ${err?.message}`);
      return { status: 'failed' };
    }
  }

  /**
   * Notify the customer when their appointment is cancelled.
   */
  async sendAppointmentCancellationNotification(params: {
    advisorUserId: string;
    eventTypeId: string | null;
    customerEmail: string;
    customerName: string;
    advisorName: string;
    date: string;
    startTime: string;
    endTime: string;
    eventTypeTitle: string;
    source?: string | null;
  }): Promise<void> {
    const { advisorUserId, eventTypeId, customerEmail, customerName, advisorName,
      date, startTime, endTime, eventTypeTitle, source } = params;
    const duration = this.formatDurationLabel(startTime, endTime);
    const meetingType = this.formatMeetingTypeLabel(source);
    const formattedDate = this.formatNotificationDate(date);
    const formattedStartTime = this.formatNotificationTime(startTime);
    const formattedEndTime = this.formatNotificationTime(endTime);
    const appointmentTime = `${formattedStartTime} – ${formattedEndTime}`;

    if (eventTypeId) {
      const settings = await this.getEventTypeNotificationSettings(advisorUserId, eventTypeId);
      if (!settings['cancellation']) return;
    }

    const template = await this.getEventTypeEmailTemplate({
      advisorUserId,
      eventTypeId,
      notificationType: 'appointment_cancellation',
      source,
    });

    if (template && template.is_enabled === false) return;

    let subject: string;
    let bodyText: string;
    let signatureHtml: string | null = null;

    if (template) {
      const placeholders = {
        customerName, customer_name: customerName,
        advisorName, advisor_name: advisorName,
        date: formattedDate,
        appointment_date: formattedDate,
        time: appointmentTime,
        appointment_time: appointmentTime,
        startTime: formattedStartTime,
        endTime: formattedEndTime,
        eventTypeTitle,
        duration,
        meeting_type: meetingType,
        meetingType,
        type: meetingType,
      };
      subject = this.replacePlaceholders(template.title, placeholders);
      bodyText = this.replacePlaceholders(template.body, placeholders);
      if (template.signature_id) {
        const { data: sig } = await this.supabase
          .from('email_signatures').select('content').eq('id', template.signature_id).single();
        if (sig?.content) signatureHtml = sig.content;
      }
    } else {
      subject = `Terminabsage`;
      bodyText = [
        `Hallo ${customerName},`,
        '',
        `leider müssen wir Ihren Termin absagen.`,
        '',
        `Termin: ${formattedDate} ${appointmentTime}`,
        '',
        `Wir entschuldigen uns für die entstandenen Unannehmlichkeiten.`,
        `Bitte kontaktieren Sie uns, damit wir einen neuen Termin vereinbaren können.`,
        '',
        `Vielen Dank für Ihr Verständnis.`,
        '',
        'Beste Grüße',
        'Dein Team Fixfinanz',
      ].join('\n');
    }

    const htmlBody = this.buildLeadEmailHtml({ title: subject, bodyText, advisorSignatureHtml: signatureHtml });
    try {
      await this.emailService.sendEmail(customerEmail, subject, htmlBody);
    } catch (err) {
      console.warn(`sendAppointmentCancellationNotification failed: ${err?.message}`);
    }
  }
}
