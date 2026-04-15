import {
  Injectable,
  InternalServerErrorException,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as sgMail from '@sendgrid/mail';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  constructor(private configService: ConfigService) {
    const sendgridApiKey =
      this.configService.getOrThrow<string>('SENDGRID_API_KEY');
    sgMail.setApiKey(sendgridApiKey);
  }

  // SendGrid does not require connection verification like SMTP
  async verifyEmailConnection(): Promise<boolean> {
    try {
      // Try to send a test email to self (or just check API key presence)
      return !!this.configService.get<string>('SENDGRID_API_KEY');
    } catch (error) {
      return false;
    }
  }

  async sendTestEmail(to: string): Promise<void> {
    const subject = 'Test Email from FixFinanz';
    const html = `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #ffffff; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
                <div style="text-align: center; margin-bottom: 30px;">
                    <h1 style="color: #002d51; margin: 0;">Email Test Successful</h1>
                </div>
                
                <div style="background-color: #f8f9fa; padding: 20px; border-radius: 6px; margin-bottom: 20px;">
                    <h2 style="color: #002d51; margin-top: 0;">Configuration Verified</h2>
                    <p>This is a test email from the FixFinanz platform.</p>
                    <p>If you're receiving this email, it means your email configuration is working correctly!</p>
                </div>

                <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee;">
                    <p style="color: #666; font-size: 14px; margin: 0;">
                        This is an automated message from Fixfinanz. Please do not reply to this email.
                    </p>
                </div>
            </div>
        `;

    await this.sendEmail(to, subject, html);
  }

  async sendVerificationEmail(
    to: string,
    verificationToken: string,
  ): Promise<void> {
    const subject = 'Verifiziere deine E-Mail-Adresse';
    const verificationUrl = `${this.configService.getOrThrow<string>('FRONTEND_URL')}/verify-email?token=${verificationToken}`;
    const html = `
      <h2>Email Verifizierung</h2>
      <p>Danke für deine Registrierung auf Fixfinanz! Bitte verifiziere deine E-Mail-Adresse, indem du auf den folgenden Link klickst:</p>
      <p><a href="${verificationUrl}">${verificationUrl}</a></p>
      <p>Wenn du kein Konto erstellt hast, ignoriere bitte diese E-Mail.</p>
      <p>Dieser Link läuft in 24 Stunden ab.</p>
      <p>Mit freundlichen Grüßen,<br>Dein Fixfinanz Team</p>
    `;
    await this.sendEmail(to, subject, html);
  }

  async sendEmail(
    to: string,
    subject: string,
    html: string,
    options?: {
      /**
       * Optional CC recipients. When provided, all addresses will receive the
       * same email via SendGrid's native CC handling.
       */
      cc?: string[];
      /**
       * SendGrid custom arguments that will be echoed back in Event Webhook callbacks.
       * Use this to correlate delivery/bounce events back to internal entities.
       */
      customArgs?: Record<string, any>;
    },
  ): Promise<string | null> {
    try {
      // Always use kontakt@fixfinanz.de as sender
      const from = 'kontakt@fixfinanz.de';
      const msg: any = {
        to,
        from,
        subject,
        html,
      };

      if (options?.cc && options.cc.length > 0) {
        msg.cc = options.cc;
      }

      if (options?.customArgs) {
        msg.customArgs = options.customArgs;
      }

      const response = await sgMail.send(msg);
      const first = Array.isArray(response) ? response[0] : (response as any);
      const headers = (first as any)?.headers || {};
      const providerMessageId =
        headers['x-message-id'] ||
        headers['X-Message-Id'] ||
        headers['x-messageId'] ||
        null;

      return providerMessageId ? String(providerMessageId) : null;
    } catch (error: any) {
      this.logger.error('Error sending email via SendGrid', {
        error: error?.message || error,
        response: error?.response?.body,
      });

      const statusCode = error?.code || error?.response?.statusCode;
      const message = error?.message || 'Failed to send email';

      // If SendGrid rejects our credentials, surface a clear, user-friendly message.
      if (statusCode === 401 || message === 'Unauthorized') {
        throw new ServiceUnavailableException(
          'Email service is not authorized. Please contact support to check the email configuration.',
        );
      }

      // For all other cases, hide low-level provider details from the client.
      throw new InternalServerErrorException(
        'Failed to send email. Please try again later.',
      );
    }
  }

  async sendAppointmentReminder(
    to: string,
    appointmentDetails: any,
  ): Promise<void> {
    const subject = 'Appointment Reminder';
    const html = `
            <h2>Appointment Reminder</h2>
            <p>Dear ${appointmentDetails.customer_name},</p>
            <p>This is a reminder for your upcoming appointment:</p>
            <ul>
                <li>Date: ${appointmentDetails.date}</li>
                <li>Time: ${appointmentDetails.start_time}</li>
                <li>Duration: ${appointmentDetails.duration}</li>
            </ul>
            <p>Please make sure to be available at the scheduled time.</p>
            <p>Best regards,<br>Your Team</p>
        `;

    await this.sendEmail(to, subject, html);
  }

  async sendAppointmentConfirmation(
    to: string,
    appointmentDetails: any,
  ): Promise<void> {
    const subject = 'Appointment Confirmation';
    const html = `
            <h2>Appointment Confirmation</h2>
            <p>Dear ${appointmentDetails.customer_name},</p>
            <p>Your appointment has been confirmed:</p>
            <ul>
                <li>Date: ${appointmentDetails.date}</li>
                <li>Time: ${appointmentDetails.start_time}</li>
                <li>Duration: ${appointmentDetails.duration}</li>
            </ul>
            <p>We look forward to meeting you!</p>
            <p>Best regards,<br>Your Team</p>
        `;

    await this.sendEmail(to, subject, html);
  }

  async sendContractConfirmation(
    to: string,
    contractDetails: any,
  ): Promise<void> {
    const subject = 'Contract Confirmation';
    const html = `
            <h2>Contract Confirmation</h2>
            <p>Dear ${contractDetails.customer_name},</p>
            <p>Your contract has been confirmed:</p>
            <ul>
                <li>Contract Number: ${contractDetails.number}</li>
                <li>Start Date: ${contractDetails.start_date}</li>
                <li>End Date: ${contractDetails.end_date}</li>
                <li>Amount: ${contractDetails.amount}</li>
            </ul>
            <p>Thank you for choosing our services!</p>
            <p>Best regards,<br>Your Team</p>
        `;

    await this.sendEmail(to, subject, html);
  }

  async sendPasswordReset(to: string, resetToken: string): Promise<void> {
    const subject = 'Password Reset Request';
    const resetUrl = `${this.configService.getOrThrow<string>('FRONTEND_URL')}/reset-password?token=${resetToken}`;

    const html = `
            <h2>Password Reset Request</h2>
            <p>You have requested to reset your password. Click the link below to proceed:</p>
            <p><a href="${resetUrl}">Reset Password</a></p>
            <p>If you didn't request this, please ignore this email.</p>
            <p>This link will expire in 1 hour.</p>
            <p>Best regards,<br>Your Team</p>
        `;

    await this.sendEmail(to, subject, html);
  }

  async sendCeoMagicRegistrationEmail(
    to: string,
    magicLink: string,
    subjectOverride?: string,
    tracking?: { outboxId?: string; leadUserId?: string },
    customerName?: string,
  ): Promise<string | null> {
    const subject =
      (subjectOverride && subjectOverride.trim()) ||
      'Dein kostenloser Mitarbeiter-Check - MitarbeiterPro';

    const rawName = (customerName || '').trim();
    const normalized = rawName
      .toLowerCase()
      .replace(/[\s\u00A0]+/g, ' ')
      .replace(/[\.,;:!\?\-_/]+$/g, '')
      .trim();

    const isPlaceholder =
      !normalized ||
      normalized === 'unknown' ||
      normalized === 'unbekannt' ||
      normalized === 'n/a' ||
      normalized === 'na' ||
      normalized === 'null' ||
      normalized === 'undefined';

    const firstName = !isPlaceholder ? rawName.split(/\s+/)[0] : '';

    const greetingHtml = firstName
      ? `Hallo <span style="font-weight: 600;">${firstName}</span>`
      : 'Hallo';

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 640px; margin: 0 auto; padding: 24px; background-color: #f3f4f6;">
        <div style="background-color: #ffffff; border-radius: 16px; box-shadow: 0 10px 30px rgba(15,23,42,0.08); overflow: hidden;">
          <div style="padding: 24px 24px 16px 24px; border-bottom: 1px solid #e5e7eb;">
            <div style="display: inline-block; background-color: #002d51; color: #ffffff; padding: 10px 16px; border-radius: 9999px; font-weight: 700; letter-spacing: 0.08em; font-size: 14px; text-transform: uppercase;">
              FixFinanz
            </div>
          </div>

          <div style="padding: 24px 24px 8px 24px;">
            <p style="margin: 0 0 16px 0; font-size: 16px; line-height: 1.6; color: #111827;">
              ${greetingHtml}
            </p>

            <p style="margin: 0 0 12px 0; font-size: 15px; line-height: 1.7; color: #111827;">
              wie versprochen, erhälst du hiermit deinen kostenlosen Zugang zu unserem Tool
              <strong>MitarbeiterPro</strong>. Messe kostenlos die tatsächliche Stimmung deiner Mitarbeiter.
            </p>

            <p style="margin: 0 0 20px 0; font-size: 15px; line-height: 1.7; color: #111827;">
              Klicke jetzt auf den folgenden Button, um direkt zu deinem persönlichen Dashboard zu gelangen
              und dein Passwort zu vergeben:
            </p>

            <div style="text-align: center; margin: 24px 0;">
              <a href="${magicLink}"
                 style="display: inline-block; background-color: #10b981; color: #ffffff; padding: 12px 28px; border-radius: 9999px; font-weight: 600; font-size: 15px; text-decoration: none;">
                Jetzt Zugang zu MitarbeiterPro aktivieren
              </a>
            </div>

            <p style="margin: 0 0 12px 0; font-size: 15px; line-height: 1.7; color: #111827;">
              Nach dem Login findest du sofort dein erstes fertiges Analyse-Formular, das du direkt mit deinem
              Team teilen kannst. Ich freue mich darauf, die Ergebnisse gemeinsam mit dir auszuwerten.
            </p>

            <p style="margin: 16px 0 0 0; font-size: 15px; line-height: 1.7; color: #111827;">
              Beste Grüße<br/>
              dein Team Fixfinanz
            </p>
          </div>

          <div style="padding: 16px 24px 20px 24px; border-top: 1px solid #e5e7eb; background-color: #f9fafb;">
            <p style="margin: 0; font-size: 12px; color: #6b7280;">
              Dieser Link führt dich auf die Registrierungsseite, auf der du dein Passwort zweimal eingibst, um
              die Registrierung abzuschließen. Aus Sicherheitsgründen ist der Link zeitlich begrenzt gültig.
            </p>
          </div>
        </div>
      </div>
    `;

    const customArgs =
      tracking?.outboxId || tracking?.leadUserId
        ? {
            fixfinanz_outbox_id: tracking?.outboxId,
            fixfinanz_lead_user_id: tracking?.leadUserId,
          }
        : undefined;

    return await this.sendEmail(to, subject, html, {
      customArgs,
    });
  }

  async sendAppointmentInvitationHost(
    to: string,
    appointmentDetails: any,
  ): Promise<void> {
    const subject = 'New Appointment Scheduled';
    const html = `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #ffffff; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
                <div style="text-align: center; margin-bottom: 30px;">
                    <h1 style="color: #002d51; margin: 0;">New Appointment Scheduled</h1>
                </div>
                
                <div style="background-color: #f8f9fa; padding: 20px; border-radius: 6px; margin-bottom: 20px;">
                    <h2 style="color: #002d51; margin-top: 0;">Appointment Details</h2>
                    <p style="margin: 10px 0;"><strong>Guest:</strong> ${appointmentDetails.customer_name}</p>
                    <p style="margin: 10px 0;"><strong>Date:</strong> ${appointmentDetails.date}</p>
                    <p style="margin: 10px 0;"><strong>Time:</strong> ${appointmentDetails.start_time}</p>
                    <p style="margin: 10px 0;"><strong>Duration:</strong> ${appointmentDetails.duration}</p>
                    <p style="margin: 10px 0;"><strong>Type:</strong> ${appointmentDetails.type}</p>
                    ${appointmentDetails.notes ? `<p style="margin: 10px 0;"><strong>Notes:</strong> ${appointmentDetails.notes}</p>` : ''}
                </div>

                <div style="text-align: center; margin-top: 30px;">
                    <a href="${this.configService.getOrThrow<string>('FRONTEND_URL')}/appointments/${appointmentDetails.id}" 
                       style="background-color: #002d51; color: white; padding: 12px 24px; text-decoration: none; border-radius: 4px; display: inline-block;">
                        View Appointment Details
                    </a>
                </div>

                <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee;">
                    <p style="color: #666; font-size: 14px; margin: 0;">
                        This is an automated message from Fixfinanz. Please do not reply to this email.
                    </p>
                </div>
            </div>
        `;

    await this.sendEmail(to, subject, html);
  }

  async sendAppointmentInvitationGuest(
    to: string,
    appointmentDetails: any,
  ): Promise<void> {
    const subject = 'Your Appointment with Fixfinanz';
    const html = `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #ffffff; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
                <div style="text-align: center; margin-bottom: 30px;">
                    <h1 style="color: #002d51; margin: 0;">Appointment Confirmation</h1>
                </div>
                
                <div style="background-color: #f8f9fa; padding: 20px; border-radius: 6px; margin-bottom: 20px;">
                    <h2 style="color: #002d51; margin-top: 0;">Your Appointment Details</h2>
                    <p style="margin: 10px 0;"><strong>Advisor:</strong> ${appointmentDetails.advisor_name}</p>
                    <p style="margin: 10px 0;"><strong>Date:</strong> ${appointmentDetails.date}</p>
                    <p style="margin: 10px 0;"><strong>Time:</strong> ${appointmentDetails.start_time}</p>
                    <p style="margin: 10px 0;"><strong>Duration:</strong> ${appointmentDetails.duration}</p>
                    <p style="margin: 10px 0;"><strong>Type:</strong> ${appointmentDetails.type}</p>
                    ${appointmentDetails.notes ? `<p style="margin: 10px 0;"><strong>Notes:</strong> ${appointmentDetails.notes}</p>` : ''}
                </div>

                <div style="background-color: #e8f4f8; padding: 15px; border-radius: 6px; margin: 20px 0;">
                    <h3 style="color: #002d51; margin-top: 0;">Important Information</h3>
                    <ul style="margin: 10px 0; padding-left: 20px;">
                        <li>Please arrive 5 minutes before your scheduled appointment time</li>
                        <li>If you need to reschedule, please contact us at least 24 hours in advance</li>
                        <li>Make sure you have all necessary documents ready for the meeting</li>
                    </ul>
                </div>

                <div style="text-align: center; margin-top: 30px;">
                    <a href="${this.configService.getOrThrow<string>('FRONTEND_URL')}/appointments/${appointmentDetails.id}" 
                       style="background-color: #002d51; color: white; padding: 12px 24px; text-decoration: none; border-radius: 4px; display: inline-block;">
                        View Appointment Details
                    </a>
                </div>

                <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee;">
                    <p style="color: #666; font-size: 14px; margin: 0;">
                        This is an automated message from Fixfinanz. Please do not reply to this email.
                    </p>
                </div>
            </div>
        `;

    await this.sendEmail(to, subject, html);
  }

  async sendWelcomeEmail(to: string): Promise<void> {
    const subject = 'Welcome to Fixfinanz';
    const html = `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #ffffff; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
                <div style="text-align: center; margin-bottom: 30px;">
                    <h1 style="color: #002d51; margin: 0;">Welcome to Fixfinanz</h1>
                </div>
                
                <div style="background-color: #f8f9fa; padding: 20px; border-radius: 6px; margin-bottom: 20px;">
                    <h2 style="color: #002d51; margin-top: 0;">Thank You for Joining Us</h2>
                    <p>We're excited to have you as a new member of our community!</p>
                    <p>Your account has been created and you can now access our services.</p>
                </div>

                <div style="background-color: #e8f4f8; padding: 15px; border-radius: 6px; margin: 20px 0;">
                    <h3 style="color: #002d51; margin-top: 0;">Next Steps</h3>
                    <ul style="margin: 10px 0; padding-left: 20px;">
                        <li>Complete your profile information</li>
                        <li>Browse our available services</li>
                        <li>Schedule your first appointment</li>
                    </ul>
                </div>

                <div style="text-align: center; margin-top: 30px;">
                    <a href="${this.configService.getOrThrow<string>('FRONTEND_URL')}/login" 
                       style="background-color: #002d51; color: white; padding: 12px 24px; text-decoration: none; border-radius: 4px; display: inline-block;">
                        Get Started
                    </a>
                </div>

                <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee;">
                    <p style="color: #666; font-size: 14px; margin: 0;">
                        This is an automated message from Fixfinanz. Please do not reply to this email.
                    </p>
                </div>
            </div>
        `;

    await this.sendEmail(to, subject, html);
  }

  // Add this method to your EmailService class

  async sendPasswordResetEmail(
    email: string,
    resetToken: string,
    firstName: string = 'User',
  ): Promise<void> {
    const resetUrl = `${this.configService.get('FRONTEND_URL')}/set-new-password?token=${resetToken}`;

    const subject = 'Password Reset Request';

    const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Password Reset</title>
      <style>
        body { 
          font-family: Arial, sans-serif; 
          line-height: 1.6; 
          color: #333; 
          max-width: 600px; 
          margin: 0 auto; 
          padding: 20px; 
        }
        .container { 
          background: #f9f9f9; 
          padding: 30px; 
          border-radius: 10px; 
          border: 1px solid #ddd; 
        }
        .header { 
          text-align: center; 
          margin-bottom: 30px; 
        }
        .button { 
          display: inline-block; 
          background: #007bff; 
          color: white; 
          padding: 12px 30px; 
          text-decoration: none; 
          border-radius: 5px; 
          margin: 20px 0; 
        }
        .footer { 
          margin-top: 30px; 
          font-size: 12px; 
          color: #666; 
          text-align: center; 
        }
        .warning {
          background: #fff3cd;
          border: 1px solid #ffeaa7;
          border-radius: 5px;
          padding: 15px;
          margin: 20px 0;
          color: #856404;
        }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>Password Reset Request</h1>
        </div>
        
        <p>Hello ${firstName},</p>
        
        <p>You have requested to reset your password. Click the button below to reset your password:</p>
        
        <div style="text-align: center;">
          <a href="${resetUrl}" class="button">Reset Password</a>
        </div>
        
        <div class="warning">
          <strong>Security Notice:</strong>
          <ul>
            <li>This link will expire in 24 hours</li>
            <li>If you didn't request this password reset, please ignore this email</li>
            <li>Never share this link with anyone</li>
          </ul>
        </div>
        
        <div class="footer">
          <p>This is an automated email. Please do not reply to this message.</p>
          <p>If you're having trouble clicking the button, copy and paste the URL above into your web browser.</p>
        </div>
      </div>
    </body>
    </html>
  `;

    const textContent = `
    Password Reset Request

    Hello ${firstName},

    You have requested to reset your password. Please visit the following link to reset your password:

    ${resetUrl}

    Security Notice:
    - This link will expire in 24 hours
    - If you didn't request this password reset, please ignore this email
    - Never share this link with anyone

    This is an automated email. Please do not reply to this message.
  `;

    try {
      await this.sendEmail(email, subject, htmlContent);
      // this.logger.log(`Password reset email sent successfully to: ${email}`);
    } catch (error) {
      // this.logger.error(`Failed to send password reset email to ${email}: ${error.message}`);
      throw new Error('Failed to send password reset email');
    }
  }

  async sendInvitationEmail(to: string, invitationUrl: string): Promise<void> {
    const subject = 'Complete Your FixFinanz Registration';
    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Complete Your Registration</title>
      </head>
      <body style="margin: 0; padding: 0; font-family: Arial, sans-serif; background-color: #f4f4f4;">
        <table role="presentation" style="width: 100%; border-collapse: collapse;">
          <tr>
            <td style="padding: 20px 0; text-align: center;">
              <table role="presentation" style="width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
                <tr>
                  <td style="padding: 40px 20px; text-align: center;">
                    <h1 style="color: #002d51; margin: 0 0 20px 0;">Welcome to FixFinanz!</h1>
                    <p style="color: #666; font-size: 16px; line-height: 24px; margin: 0 0 30px 0;">
                      You've been invited to complete your registration. Click the button below to set your password and get started.
                    </p>
                    <table role="presentation" style="margin: 30px 0;">
                      <tr>
                        <td style="background-color: #002d51; border-radius: 6px;">
                          <a href="${invitationUrl}" style="display: inline-block; padding: 14px 30px; color: #ffffff; text-decoration: none; font-size: 16px; font-weight: bold;">
                            Complete Registration
                          </a>
                        </td>
                      </tr>
                    </table>
                    <p style="color: #999; font-size: 14px; margin-top: 30px;">
                      This link will expire in 7 days.
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </body>
      </html>
    `;

    await this.sendEmail(to, subject, html);
  }
}
