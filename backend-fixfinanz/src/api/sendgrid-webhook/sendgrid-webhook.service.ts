import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import * as crypto from 'crypto';
import { createPublicKey, KeyObject } from 'crypto';
import { LeadTrackingService } from '@api/lead-tracking/lead-tracking.service';

type SendgridEvent = {
  event?: string;
  /** Some SendGrid configurations/documentation use `type` instead of `event`. */
  type?: string;
  timestamp?: number;
  sg_message_id?: string;
  smtp_id?: string;
  email?: string;
  reason?: string;
  response?: string;
  status?: string;
  custom_args?: Record<string, any>;
  unique_args?: Record<string, any>;
  [key: string]: any;
};

type SendgridEventKind =
  | 'delivered'
  | 'rejected'
  | 'deferred'
  | 'opened'
  | 'clicked'
  | 'ignored';

@Injectable()
export class SendgridWebhookService {
  private readonly logger = new Logger(SendgridWebhookService.name);
  private readonly supabase: SupabaseClient;

  constructor(
    private readonly configService: ConfigService,
    private readonly leadTrackingService: LeadTrackingService,
  ) {
    const supabaseUrl = this.configService.getOrThrow<string>('SUPABASE_URL');
    const supabaseServiceKey =
      this.configService.getOrThrow<string>('SUPABASE_SECRET');
    this.supabase = createClient(supabaseUrl, supabaseServiceKey);
  }

  async processEvents(params: {
    rawBody: Buffer;
    body: any;
    signature?: string;
    timestamp?: string;
  }): Promise<number> {
    const { rawBody, body, signature, timestamp } = params;

    // If public key is configured, verify the webhook signature.
    // SendGrid gives either:
    // - PEM string (-----BEGIN PUBLIC KEY----- ...)
    // - or base64 DER (single line) depending on UI/copy method
    const publicKeyRaw = this.configService.get<string>(
      'SENDGRID_EVENT_WEBHOOK_PUBLIC_KEY',
    );

    if (publicKeyRaw) {
      if (!signature || !timestamp) {
        throw new Error('Missing SendGrid signature/timestamp headers');
      }

      const publicKey = this.parseSendgridPublicKey(publicKeyRaw);
      const payload = Buffer.from(String(timestamp) + rawBody.toString('utf8'));
      const signatureBuf = Buffer.from(String(signature), 'base64');

      const ok = crypto.verify('sha256', payload, publicKey, signatureBuf);
      if (!ok) {
        throw new Error('Invalid SendGrid webhook signature');
      }
    }

    const events: SendgridEvent[] = Array.isArray(body) ? body : [body];
    let processed = 0;

    for (const evt of events) {
      const eventType = this.normalizeEventType(evt);
      const kind = this.classifyEvent(eventType);

      if (kind === 'ignored') {
        continue;
      }

      const customArgs = evt?.custom_args || evt?.unique_args || {};

      const explicitOutboxId =
        customArgs.fixfinanz_outbox_id ||
        customArgs.outbox_id ||
        customArgs.email_outbox_id;

      const providerMessageIdBase = this.getProviderMessageIdBase(evt);

      // 1) Prefer the explicit fixfinanz_outbox_id (best correlation).
      // 2) Fallback: correlate by provider message id when events were sent without custom_args.
      const resolvedOutboxId = explicitOutboxId
        ? String(explicitOutboxId)
        : await this.resolveOutboxIdByProviderMessageId(providerMessageIdBase);

      if (!resolvedOutboxId) {
        this.logger.warn(
          `SendGrid event ${eventType} could not be correlated (missing fixfinanz_outbox_id and no provider_message_id match).`,
        );
        continue;
      }

      const eventAt = evt?.timestamp
        ? new Date(evt.timestamp * 1000).toISOString()
        : new Date().toISOString();

      const errorMessage =
        kind === 'rejected' || kind === 'deferred'
          ? [eventType, evt?.reason, evt?.response, evt?.status]
              .filter(Boolean)
              .map(String)
              .join(' | ')
          : null;

      const outboxStatus: string = (() => {
        // Keep status values conservative to avoid impacting any other code that
        // might rely on known strings.
        switch (kind) {
          case 'delivered':
            return 'delivered';
          case 'opened':
            return 'opened';
          case 'clicked':
            return 'clicked';
          case 'deferred':
            return 'deferred';
          case 'rejected':
            return 'rejected';
          default:
            return 'sent';
        }
      })();

      // Update email_outbox first.
      const { data: updated, error: updateError } = await this.supabase
        .from('email_outbox')
        .update({
          status: outboxStatus,
          last_event: eventType,
          last_event_at: eventAt,
          provider_message_id: providerMessageIdBase || null,
          error_message: errorMessage,
        })
        .eq('id', resolvedOutboxId)
        .select('id, lead_user_id, recipient_email')
        .maybeSingle();

      if (updateError) {
        this.logger.warn(
          `Failed to update email_outbox ${resolvedOutboxId} for event=${eventType}: ${updateError.message}`,
        );
        continue;
      }

      const leadUserId =
        customArgs.fixfinanz_lead_user_id || updated?.lead_user_id;

      if (leadUserId) {
        const recipient = updated?.recipient_email || evt?.email || '';
        const formattedAt = this.formatTimestamp(new Date(eventAt));

        const { badgeText, colorClass, activityStatus, message } =
          this.buildDeliveryActivity({
            kind,
            eventType,
            recipient,
            formattedAt,
            errorMessage,
          });

        const html = this.buildActivityHtml({
          status: activityStatus,
          badgeText,
          colorClass,
          title: 'Email delivery status',
          message,
        });

        try {
          await this.leadTrackingService.create({
            userId: leadUserId,
            activity: html as any,
          } as any);
        } catch (e: any) {
          this.logger.warn(
            `Failed to write lead_tracking for lead ${leadUserId} outbox=${resolvedOutboxId}: ${e?.message}`,
          );
        }
      }

      processed++;
    }

    return processed;
  }

  private normalizeEventType(evt: SendgridEvent): string {
    const raw = evt?.event || evt?.type || '';
    const normalized = String(raw).trim().toLowerCase();

    // Normalize common variants observed in dashboards and some integrations.
    if (normalized === 'opened') return 'open';
    if (normalized === 'clicked') return 'click';
    if (normalized === 'bounced') return 'bounce';
    if (normalized === 'spam_report') return 'spamreport';

    return normalized;
  }

  private classifyEvent(eventType: string): SendgridEventKind {
    // We only persist the event types that influence delivery visibility in the UI.
    switch (eventType) {
      case 'delivered':
        return 'delivered';
      case 'open':
        return 'opened';
      case 'click':
        return 'clicked';

      // Hard failures (SendGrid will not retry)
      case 'bounce':
      case 'blocked':
      case 'dropped':
      case 'spamreport':
        return 'rejected';

      // Soft failure / temporary issue (SendGrid may retry depending on reason)
      case 'deferred':
        return 'deferred';

      default:
        return 'ignored';
    }
  }

  private getProviderMessageIdBase(evt: SendgridEvent): string | null {
    const raw = evt?.sg_message_id;
    if (!raw) return null;

    // SendGrid sends `sg_message_id` like: <base64>.filterXXX
    // We store/compare only the stable base component.
    return String(raw).split('.')[0] || null;
  }

  private async resolveOutboxIdByProviderMessageId(
    providerMessageIdBase: string | null,
  ): Promise<string | null> {
    if (!providerMessageIdBase) return null;

    try {
      const { data, error } = await this.supabase
        .from('email_outbox')
        .select('id')
        .ilike('provider_message_id', `${providerMessageIdBase}%`)
        .order('sent_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) {
        this.logger.warn(
          `Failed to resolve email_outbox by provider_message_id=${providerMessageIdBase}: ${error.message}`,
        );
        return null;
      }

      return data?.id ? String(data.id) : null;
    } catch (e: any) {
      this.logger.warn(
        `Unexpected error while resolving email_outbox by provider_message_id=${providerMessageIdBase}: ${e?.message || e}`,
      );
      return null;
    }
  }

  private buildDeliveryActivity(params: {
    kind: SendgridEventKind;
    eventType: string;
    recipient: string;
    formattedAt: string;
    errorMessage: string | null;
  }): {
    activityStatus: 'success' | 'error' | 'disabled';
    colorClass: string;
    badgeText: string;
    message: string;
  } {
    const { kind, eventType, recipient, formattedAt, errorMessage } = params;

    switch (kind) {
      case 'delivered':
        return {
          activityStatus: 'success',
          colorClass: 'green-500',
          badgeText: '✓ Delivered',
          message: `Lead received email (Delivered) to ${recipient} on ${formattedAt}.`,
        };

      case 'opened':
        return {
          activityStatus: 'success',
          colorClass: 'blue-500',
          badgeText: '✓ Opened',
          message: `Email was opened by recipient ${recipient} on ${formattedAt}.`,
        };

      case 'clicked':
        return {
          activityStatus: 'success',
          colorClass: 'blue-500',
          badgeText: '✓ Clicked',
          message: `A link in the email was clicked by recipient ${recipient} on ${formattedAt}.`,
        };

      case 'deferred':
        return {
          activityStatus: 'error',
          colorClass: 'yellow-500',
          badgeText: '⚠️ Deferred',
          message: `Email delivery delayed (Deferred) for ${recipient} on ${formattedAt}. ${errorMessage ? `Reason: ${errorMessage}.` : ''}`.trim(),
        };

      case 'rejected': {
        const label = (() => {
          switch (eventType) {
            case 'bounce':
              return 'Bounced';
            case 'blocked':
              return 'Blocked';
            case 'dropped':
              return 'Dropped';
            case 'spamreport':
              return 'Spam Report';
            default:
              return 'Rejected';
          }
        })();

        return {
          activityStatus: 'error',
          colorClass: 'red-500',
          badgeText: `❌ ${label}`,
          message: `Email not delivered (${label}) for ${recipient} on ${formattedAt}. ${errorMessage ? `Reason: ${errorMessage}.` : ''}`.trim(),
        };
      }

      default:
        return {
          activityStatus: 'disabled',
          colorClass: 'yellow-500',
          badgeText: '⚠️ Unknown',
          message: `Email event received but not mapped: ${eventType}.`,
        };
    }
  }

  private parseSendgridPublicKey(raw: string): KeyObject {
    const trimmed = String(raw).trim();

    // PEM provided
    if (trimmed.includes('BEGIN PUBLIC KEY')) {
      return createPublicKey(trimmed);
    }

    // Base64 DER (spki) provided
    // Example starts with: MFkwEwYHKoZIzj0C...
    const der = Buffer.from(trimmed, 'base64');
    return createPublicKey({
      key: der,
      format: 'der',
      type: 'spki',
    });
  }

  private formatTimestamp(date: Date): string {
    const pad = (n: number) => n.toString().padStart(2, '0');
    const day = pad(date.getDate());
    const month = pad(date.getMonth() + 1);
    const year = date.getFullYear();
    const hours = pad(date.getHours());
    const minutes = pad(date.getMinutes());
    return `${day}.${month}.${year} - ${hours}:${minutes} Uhr`;
  }

  private buildActivityHtml(params: {
    status: 'success' | 'error' | 'disabled';
    /** Tailwind class suffix (e.g. green-500) for consistent activity colors. */
    colorClass: string;
    badgeText: string;
    title: string;
    message: string;
  }): string {
    const { status, colorClass, badgeText, title, message } = params;

    // Keep status for semantic meaning and future usage; use colorClass/badgeText
    // for accurate UI labels (Opened/Clicked/Deferred/etc.).
    const safeColor = colorClass ||
      (status === 'success'
        ? 'green-500'
        : status === 'error'
          ? 'red-500'
          : 'yellow-500');

    return `
<div class="relative mb-6">
  <div class="absolute left-4 -ml-2 h-4 w-4 rounded-full bg-${safeColor} border-4 border-white"></div>
  <div class="ml-12 bg-gray-50 p-4 rounded shadow-sm">
    <div class="flex items-center mb-2">
      <p class="font-bold mr-2">${title}</p>
      <span class="bg-${safeColor} text-white px-2 py-0.5 rounded text-xs">${badgeText}</span>
    </div>
    <p class="text-sm text-gray-600">${message}</p>
  </div>
</div>`;
  }
}
