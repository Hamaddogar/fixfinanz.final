import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ConfigService } from '@nestjs/config';
import { SupabaseClient, createClient } from '@supabase/supabase-js';
import { NotificationTemplateService } from '@api/notifications/notification-template.service';
import { EmailService } from '@api/email/email.service';
import { NotificationsService } from '@api/notifications/notifications.service';
import dayjs = require('dayjs');
import utc = require('dayjs/plugin/utc');
import timezone = require('dayjs/plugin/timezone');

dayjs.extend(utc);
dayjs.extend(timezone);

@Injectable()
export class ReminderScheduler {
  private readonly logger = new Logger(ReminderScheduler.name);
  private readonly supabase: SupabaseClient;
  private readonly DEFAULT_REMINDER_MINUTES = 30;
  private readonly MAX_REMINDER_MINUTES = 1440;

  constructor(
    private configService: ConfigService,
    private notificationTemplateService: NotificationTemplateService,
    private emailService: EmailService,
    private notificationsService: NotificationsService,
  ) {
    const supabaseUrl = this.configService.getOrThrow<string>('SUPABASE_URL');
    const supabaseServiceKey =
      this.configService.getOrThrow<string>('SUPABASE_SECRET');

    this.supabase = createClient(supabaseUrl, supabaseServiceKey);
  }

  @Cron(CronExpression.EVERY_MINUTE)
  async handleInvitationReminders() {
    try {
      // Get the template first
      const template = await this.notificationTemplateService.getTemplate(
        'customer',
        'invitation',
      );
      if (!template) {
        this.logger.error('Invitation template not found');
        return;
      }

      // Get all customers with passed reminder datetime and reminder not sent
      const { data: customers, error } = await this.supabase
        .from('customers')
        .select(
          `
          *,
          users (
            first_name,
            last_name,
            lead_email
          )
        `,
        )
        .eq('reminder_sent', false)
        .lte('reminder_datetime', new Date().toISOString());

      if (error) {
        this.logger.error(
          `Error fetching customers for reminders: ${error.message}`,
        );
        return;
      }

      if (!customers || customers.length === 0) {
        return;
      }

      const baseUrl = this.configService.get<string>('FRONTEND_URL');

      // Process each customer
      for (const customer of customers) {
        try {
          const verificationLink = `${baseUrl}/auth/user-invite?userId=${customer.user_id}`;
          const customerName = `${customer?.users?.first_name} ${customer?.users?.last_name}`;
          console.log('customerName', verificationLink);
          // Get all customers with passed reminder datetime and reminder not sent
          const { data: advisor, error: advisorError } = await this.supabase
            .from('users')
            .select(`*`)
            .eq('id', customer.consultant_id)
            .maybeSingle();

          if (advisorError) {
            this.logger.error(
              `Error fetching advisor: ${advisorError.message}`,
            );
            return;
          }
          const advisorName = advisor
            ? `${advisor.first_name} ${advisor.last_name}`
            : 'Your Advisor';

          // Replace placeholders in template
          let emailContent = template.body
            .replace(/\r\n/g, '<br>') // Replace \r\n with HTML line breaks
            .replace(/\n/g, '<br>') // Replace \n with HTML line breaks
            .replace('[customer_name]', customerName)
            .replace('[advisor_name]', advisorName)
            .replace('[verification_link]', `${verificationLink}`);

          const emailSubject = template.title
            .replace('[customer_name]', customerName)
            .replace('[advisor_name]', advisorName);

          // Wrap content in proper HTML structure
          emailContent = `
            <html>
              <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
                <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
                  ${emailContent}
                </div>
              </body>
            </html>
          `;

          // Send email
          await this.emailService.sendEmail(
            customer?.users?.lead_email,
            emailSubject,
            emailContent,
          );

          // Update reminder_sent status
          await this.supabase
            .from('customers')
            .update({
              reminder_sent: true,
              updated_at: new Date().toISOString(),
            })
            .eq('id', customer.id);
        } catch (error) {
          this.logger.error(
            `Error processing reminder for customer ${customer.id}: ${error.message}`,
          );
          continue;
        }
      }
    } catch (error) {
      this.logger.error(
        `Error in invitation reminder scheduler: ${error.message}`,
      );
    }
  }

  @Cron(CronExpression.EVERY_MINUTE)
  async handleAppointmentReminders() {
    try {
      const now = new Date();
      const lookAhead = new Date(now.getTime() + 48 * 60 * 60 * 1000);
      const todayStr = now.toISOString().split('T')[0];
      const lookAheadStr = lookAhead.toISOString().split('T')[0];

      const { data: appointments, error } = await this.supabase
        .from('appointments')
        .select('*, created_by(*), customer_id(*), event_type:event_types(*)')
        .gte('date', todayStr)
        .lte('date', lookAheadStr)
        .neq('status', 'cancelled')
        .neq('is_deleted', true)
        .or('sent_remainder_email.eq.false,sent_remainder_email.is.null');

      if (error) {
        this.logger.error(`Error fetching appointments for reminders: ${error.message}`);
        return;
      }
      if (!appointments?.length) return;
      const advisorIds = Array.from(
        new Set(
          appointments
            .map((appt: any) => {
              const advisorRef = appt?.created_by;
              return typeof advisorRef === 'string' ? advisorRef : advisorRef?.id;
            })
            .filter((id: any) => typeof id === 'string' && id.length > 0),
        ),
      );

      const reminderConfigByAdvisor = new Map<
        string,
        { reminderMinutes: number; timezone: string }
      >();

      if (advisorIds.length > 0) {
        const { data: calendarSettings, error: settingsError } = await this.supabase
          .from('calendar_settings')
          .select('user_id, reminder_email_minutes, timezone')
          .in('user_id', advisorIds)
          .eq('is_deleted', false);

        if (settingsError) {
          this.logger.warn(`Failed to load reminder settings: ${settingsError.message}`);
        } else if (Array.isArray(calendarSettings)) {
          for (const setting of calendarSettings) {
            reminderConfigByAdvisor.set(String(setting.user_id), {
              reminderMinutes: this.normalizeReminderMinutes(setting.reminder_email_minutes),
              timezone: String(setting.timezone || 'Europe/Berlin'),
            });
          }
        }
      }

      for (const appt of appointments) {
        try {
          const advisorRef = (appt as any).created_by;
          const advisorId =
            typeof advisorRef === 'string'
              ? advisorRef
              : String(advisorRef?.id || appt.created_by || '');
          if (!advisorId) continue;

          const reminderConfig = reminderConfigByAdvisor.get(advisorId) || {
            reminderMinutes: this.DEFAULT_REMINDER_MINUTES,
            timezone: 'Europe/Berlin',
          };

          const apptDateTime =
            this.parseAppointmentDateTime(appt.date, appt.start_time, reminderConfig.timezone) ??
            this.parseAppointmentDateTime(appt.date, appt.start_time);
          if (!apptDateTime) {
            this.logger.warn(`Skipping reminder for appointment ${appt.id}: invalid date/time`);
            continue;
          }

          const reminderAt = new Date(
            apptDateTime.getTime() - reminderConfig.reminderMinutes * 60 * 1000,
          );

          // Send once when reminder window has started and appointment hasn't started yet.
          if (now < reminderAt || apptDateTime <= now) continue;

          const customer = (appt as any).customer_id;
          const advisorUser =
            typeof advisorRef === 'object' && advisorRef !== null ? advisorRef : null;
          const eventType = (appt as any).event_type;
          const customerEmail = customer?.email || customer?.lead_email;
          if (!customerEmail) continue;

          const customerName =
            `${customer?.first_name || ''} ${customer?.last_name || ''}`.trim() || customerEmail;
          const advisorName =
            `${advisorUser?.first_name || ''} ${advisorUser?.last_name || ''}`.trim();

          const reminderResult =
            await this.notificationsService.sendAppointmentReminderNotification({
            advisorUserId: advisorId,
            eventTypeId: eventType?.id || (appt as any).meeting_id || null,
            customerEmail,
            customerName,
            advisorName,
            date: appt.date,
            startTime: appt.start_time,
            endTime: appt.end_time,
            eventTypeTitle: eventType?.title || 'Termin',
            source: (appt as any).source || eventType?.source || null,
          });

          if (reminderResult.status === 'failed') {
            this.logger.warn(
              `Reminder send failed for appointment ${appt.id}; will retry on next cron run.`,
            );
            continue;
          }

          // Mark reminder as sent
          const { error: updateError } = await this.supabase
            .from('appointments')
            .update({
              sent_remainder_email: true,
              updated_at: new Date().toISOString(),
            })
            .eq('id', appt.id);

          if (updateError) {
            this.logger.warn(
              `Reminder email sent but flag update failed for ${appt.id}: ${updateError.message}`,
            );
          }
        } catch (err) {
          this.logger.warn(`Reminder failed for appointment ${appt.id}: ${err?.message}`);
        }
      }
    } catch (err) {
      this.logger.error(`Error in appointment reminder scheduler: ${err?.message}`);
    }
  }

  private normalizeReminderMinutes(value: unknown): number {
    const minutes = Number(value);
    if (!Number.isFinite(minutes)) return this.DEFAULT_REMINDER_MINUTES;
    return Math.max(0, Math.min(this.MAX_REMINDER_MINUTES, Math.floor(minutes)));
  }

  private parseAppointmentDateTime(
    date: string,
    time: string,
    timezoneName?: string,
  ): Date | null {
    const normalizedTime = String(time || '')
      .split('.')
      .shift()
      ?.trim();

    if (!date || !normalizedTime) return null;

    const parts = normalizedTime.split(':');
    if (parts.length < 2) return null;

    const safeTime =
      parts.length >= 3
        ? `${parts[0].padStart(2, '0')}:${parts[1].padStart(2, '0')}:${parts[2].padStart(2, '0')}`
        : `${parts[0].padStart(2, '0')}:${parts[1].padStart(2, '0')}`;

    const format = safeTime.length > 5 ? 'YYYY-MM-DD HH:mm:ss' : 'YYYY-MM-DD HH:mm';
    const dateTimeText = `${date} ${safeTime}`;
    const parsed = timezoneName
      ? dayjs.tz(dateTimeText, format, timezoneName)
      : dayjs(dateTimeText, format);

    return parsed.isValid() ? parsed.toDate() : null;
  }
}
