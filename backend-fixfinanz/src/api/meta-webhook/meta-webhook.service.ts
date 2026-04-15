import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseClient, createClient } from '@supabase/supabase-js';
import * as crypto from 'crypto';
import { MetaGraphService } from '../meta-graph/meta-graph.service';
import { UsersService } from '../users/users.service';
import { LeadsSyncService } from '../scheduler/leads-sync.service';
import { LeadType, Platform } from '../users/dto/create-user.dto';
import { MetaLeadsService } from '../meta-leads/meta-leads.service';
import { CustomerService } from '../customer/customer.service';

@Injectable()
export class MetaWebhookService {
  private readonly logger = new Logger(MetaWebhookService.name);
  private readonly supabase: SupabaseClient;
  private readonly webhookSecret: string;
  private readonly verifyToken: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly metaGraphService: MetaGraphService,
    private readonly usersService: UsersService,
    private readonly leadsSyncService: LeadsSyncService,
    private readonly metaLeadsService: MetaLeadsService,
    private readonly customerService: CustomerService,
  ) {
    const supabaseUrl = this.configService.getOrThrow<string>('SUPABASE_URL');
    const supabaseServiceKey =
      this.configService.getOrThrow<string>('SUPABASE_SECRET');
    this.supabase = createClient(supabaseUrl, supabaseServiceKey);

    this.webhookSecret =
      this.configService.get<string>('META_WEBHOOK_SECRET') || 'default_secret';
    this.verifyToken =
      this.configService.get<string>('META_WEBHOOK_VERIFY_TOKEN') ||
      'default_token';
  }

  async verifyWebhook(
    mode: string,
    challenge: string,
    verifyToken: string,
  ): Promise<boolean> {
    if (mode === 'subscribe' && verifyToken === this.verifyToken) {
      this.logger.log('Webhook verified successfully');
      return true;
    }
    return false;
  }

  async verifySignature(rawBody: Buffer, signature: string): Promise<boolean> {
    if (!signature) return false;

    const cleanSignature = signature.startsWith('sha256=')
      ? signature.slice(7)
      : signature;
    const expectedSignature = crypto
      .createHmac('sha256', this.webhookSecret)
      .update(rawBody)
      .digest('hex');

    return crypto.timingSafeEqual(
      Buffer.from(cleanSignature, 'hex'),
      Buffer.from(expectedSignature, 'hex'),
    );
  }

  async processWebhookEvent(event: any): Promise<{ processed: number }> {
    this.logger.log('Processing webhook event from Meta');

    if (event.object !== 'page') {
      return { processed: 0 };
    }

    let totalProcessed = 0;

    for (const entry of event.entry) {
      for (const change of entry.changes) {
        if (change.field === 'leadgen') {
          try {
            await this.processLeadWebhook(change.value);
            totalProcessed++;
          } catch (error) {
            this.logger.error(`Failed to process lead: ${error.message}`);
          }
        }
      }
    }

    return { processed: totalProcessed };
  }

  private async logLeadTransferStatus(
    metaLeadId: string | null | undefined,
    campaign: any,
    status: 'success' | 'error' | 'skipped',
    errorMessage?: string,
    leadUserId?: string | null,
  ): Promise<void> {
    const meta_lead_id = String(metaLeadId || '').trim();
    const meta_campaign_id = campaign?.id ? String(campaign.id) : '';

    if (!meta_lead_id || !meta_campaign_id) {
      return;
    }

    const payload: any = {
      meta_lead_id,
      meta_campaign_id,
      status,
      created_at: new Date().toISOString(),
    };

    if (errorMessage && errorMessage.trim()) {
      payload.error_message = errorMessage.trim();
    }

    if (leadUserId) {
      payload.lead_user_id = leadUserId;
    }

    const { error } = await this.supabase
      .from('marketing_package_logs')
      .insert([payload]);

    if (error) {
      this.logger.warn(
        `Failed to write marketing_package_logs for lead=${meta_lead_id}: ${error.message}`,
      );
    }
  }

  private async processLeadWebhook(webhookData: any): Promise<void> {
    try {
      // Find matching campaign
      const campaign = await this.findCampaignByAdId(webhookData.ad_id);
      if (!campaign) {
        this.logger.warn(`No campaign found for ad_id: ${webhookData.ad_id}`);
        return;
      }

      // Get lead details from Meta
      const leadDetails = await this.metaGraphService.getLeadsByForm(
        webhookData.form_id,
      );
      const targetLead = leadDetails.find(
        (lead) => lead.id === webhookData.leadgen_id,
      );

      if (!targetLead) {
        this.logger.warn(`Lead ${webhookData.leadgen_id} not found`);
        return;
      }

      // Record Meta submission (idempotent). If we've already processed this
      // Meta leadgen_id, do nothing (prevents duplicate notifications + duplicates).
      const { submissionId, isNew } =
        await this.metaLeadsService.recordMetaSubmission(targetLead, campaign);

      if (!isNew) {
        await this.logLeadTransferStatus(
          targetLead.id,
          campaign,
          'skipped',
          'Duplicate Meta lead submission; already processed',
        );
        return;
      }

      // Create customer from lead
      const createdUser = await this.createCustomerFromLead(
        targetLead,
        campaign,
      );

      // Link lead ↔ campaign + attach submission
      if (createdUser?.id && campaign?.id) {
        await this.metaLeadsService.upsertCampaignLeadLink(
          campaign.id,
          createdUser.id,
        );
        await this.metaLeadsService.attachSubmissionToLead(
          submissionId,
          createdUser.id,
          campaign.id,
        );
      }
    } catch (error) {
      this.logger.error(`Error processing lead webhook: ${error.message}`);
      throw error;
    }
  }

  private async findCampaignByAdId(adId: string): Promise<any> {
    const { data, error } = await this.supabase
      .from('meta_campaigns')
      .select('*')
      .eq('ads_id', adId)
      .eq('status', 'active')
      .single();

    if (error) return null;
    return data;
  }

  private async createCustomerFromLead(
    lead: any,
    campaign: any,
  ): Promise<any | null> {
    const leadData = this.extractLeadData(lead.field_data);

    if (!leadData.phone && !leadData.email) {
      await this.logLeadTransferStatus(
        lead?.id,
        campaign,
        'skipped',
        'Lead skipped: missing both phone and email',
      );
      return null;
    }

    try {
      // Verify campaign configuration and get the correct user (advisor or admin)
      const userId = await this.getAdvisorForCampaign(campaign);
      if (!userId) {
        this.logger.error(
          `No valid user (advisor/admin) found for campaign: ${campaign.id}`,
        );
        await this.logLeadTransferStatus(
          lead?.id,
          campaign,
          'error',
          'Lead transfer failed: no valid advisor/admin for campaign pipeline',
        );
        return null;
      }

      // Build additional_data payload mirroring the scheduled sync path so
      // reporting stays consistent regardless of whether leads arrive via
      // webhook or polling.
      const additionalData: Record<string, any> = {};
      if (campaign.id) {
        additionalData.meta_campaign_id = campaign.id;
      }
      if (campaign.name) {
        additionalData.meta_campaign_name = campaign.name;
      }
      if (campaign.type) {
        additionalData.meta_campaign_type = campaign.type;
      }
      if (lead.created_time) {
        additionalData.created_time = lead.created_time;
      }
      if (lead.id) {
        additionalData.lead_id = lead.id;
      }
      if (lead.form_id) {
        additionalData.form_id = lead.form_id;
      }
      // Expand each field_data entry as a top-level key so that
      // additional_data has the same shape regardless of whether the lead
      // arrived via webhook or the scheduled sync.
      if (lead.field_data && Array.isArray(lead.field_data)) {
        lead.field_data.forEach((field: any) => {
          const fieldName = field.name;
          const value =
            field.values && field.values[0] ? field.values[0] : null;
          if (value) {
            additionalData[fieldName] = value;
          }
        });
      }
      if (lead.field_data) {
        additionalData.field_data = lead.field_data;
      }

      // Default Meta webhook leads to Facebook platform unless specified.
      let platform: Platform = Platform.FB;
      if (lead.platform && Object.values(Platform).includes(lead.platform)) {
        platform = lead.platform as Platform;
      }

      const user = await this.usersService.createUser(
        {
          // Never persist placeholder names like "Unknown" as real customer data.
          // If Meta didn't provide a name we keep it empty and rely on email fallbacks.
          first_name: leadData.first_name || leadData.name || '',
          last_name: leadData.last_name || '',
          email: leadData.email || '',
          phone: leadData.phone || '',
          pipeline_id: campaign.pipeline_id,
          stage_id: campaign.stage_id,
          platform,
          additional_data: additionalData,
          lead_type: (() => {
            const t = campaign.type
              ? String(campaign.type).toLowerCase()
              : 'normal';
            if (t === 'ceo') return LeadType.CEO;
            if (t === 'advisor') return LeadType.ADVISOR;
            return LeadType.NORMAL;
          })(),
        },
        userId, // Use verified user ID
      );

      this.logger.log(
        `Created customer from lead ${lead.id} and assigned to user ${userId}`,
      );

      await this.logLeadTransferStatus(
        lead?.id,
        campaign,
        'success',
        undefined,
        user?.id,
      );

      // Auto-send CEO invitation email for CEO-type campaigns so that
      // Meta CEO leads immediately receive a registration link.
      try {
        if (
          user?.id &&
          campaign?.type &&
          String(campaign.type).toLowerCase() === 'ceo'
        ) {
          await this.customerService.autoInviteCeoLeadByUserId(user.id);
        }
      } catch (inviteError: any) {
        this.logger.warn(
          `autoInviteCeoLeadByUserId failed for lead user ${user?.id}: ${inviteError.message}`,
        );
      }

      return user;
    } catch (error: any) {
      this.logger.error(`Failed to create customer: ${error.message}`);
      try {
        await this.logLeadTransferStatus(
          lead?.id,
          campaign,
          'error',
          error?.message || 'Lead transfer failed',
        );
      } catch {
        // Ignore logging failures
      }
      throw error;
    }
  }

  private extractLeadData(fieldData: any[]): any {
    const leadData: any = {};
    const candidateValues: string[] = [];

    fieldData.forEach((field) => {
      const rawName = field?.name ? String(field.name) : '';
      const fieldName = rawName.toLowerCase();
      const value = field?.values?.[0] ? String(field.values[0]).trim() : '';

      if (!value) return;

      candidateValues.push(value);

      // Best-effort mapping for German labels/custom keys.
      if (
        !leadData.first_name &&
        /(vorname|first[_\s-]?name)/i.test(fieldName)
      ) {
        leadData.first_name = value;
      }
      if (
        !leadData.last_name &&
        /(nachname|familienname|surname|last[_\s-]?name)/i.test(fieldName)
      ) {
        leadData.last_name = value;
      }
      if (
        !leadData.name &&
        /(ansprechpartner|kontaktperson|kontakt[_\s-]?name|contact[_\s-]?name)/i.test(
          fieldName,
        )
      ) {
        leadData.name = value;
      }

      switch (fieldName) {
        case 'full_name':
        case 'name':
          leadData.name = value;
          break;
        case 'email':
        case 'email_address':
        case 'e-mail':
          leadData.email = value.toLowerCase();
          break;
        case 'phone_number':
        case 'phone':
        case 'mobile_phone':
        case 'phone_number_1':
          leadData.phone = value;
          break;
        case 'first_name':
          leadData.first_name = value;
          break;
        case 'last_name':
          leadData.last_name = value;
          break;
      }
    });

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    // Heuristic fallback for custom question field names.
    if (!leadData.email) {
      const maybeEmail = candidateValues.find((v) => emailRegex.test(v.trim()));
      if (maybeEmail) {
        leadData.email = maybeEmail.trim().toLowerCase();
      }
    }

    if (!leadData.phone) {
      const maybePhone = candidateValues.find((v) => {
        const cleaned = v.replace(/[^\d+]/g, '');
        const digits = cleaned.replace(/\D/g, '');
        return digits.length >= 8;
      });
      if (maybePhone) {
        leadData.phone = maybePhone.trim();
      }
    }

    // Heuristic fallback: Infer name from values if no name components exist.
    if (!leadData.name && !leadData.first_name && !leadData.last_name) {
      const maybeName = candidateValues.find((v) => {
        const raw = (v || '').trim();
        if (!raw) return false;
        if (emailRegex.test(raw)) return false;
        if (/https?:\/\//i.test(raw) || /www\./i.test(raw)) return false;
        if (/\d/.test(raw)) return false;
        if (raw.length < 2 || raw.length > 60) return false;
        if (!/[A-Za-z\u00C0-\u024F]/.test(raw)) return false;
        if (!/^[A-Za-z\u00C0-\u024F\s.'\-]+$/.test(raw)) return false;
        return true;
      });

      if (maybeName) {
        leadData.name = maybeName.trim();
      }
    }

    // Split name into first_name and last_name if they are not provided separately
    if (leadData.name && !leadData.first_name && !leadData.last_name) {
      const nameParts = String(leadData.name).trim().split(/\s+/);
      if (nameParts.length > 0) {
        leadData.first_name = nameParts[0];
        leadData.last_name =
          nameParts.length > 1 ? nameParts.slice(1).join(' ') : '';
      }
    }

    // Construct full name if missing
    if (!leadData.name && leadData.first_name && leadData.last_name) {
      leadData.name = `${leadData.first_name} ${leadData.last_name}`;
    }

    return leadData;
  }

  /**
   * Get the correct user ID (financial advisor or admin) for a campaign
   * Validates that the campaign's user_id owns the specified pipeline
   */
  private async getAdvisorForCampaign(campaign: any): Promise<string | null> {
    try {
      // First verify the pipeline belongs to the campaign's user_id
      const { data: pipeline, error: pipelineError } = await this.supabase
        .from('pipelines')
        .select('user_id')
        .eq('id', campaign.pipeline_id)
        .single();

      if (pipelineError || !pipeline) {
        this.logger.error(`Pipeline ${campaign.pipeline_id} not found`);
        return null;
      }

      // Verify the user exists and is a financial advisor
      const { data: user, error: userError } = await this.supabase
        .from('users')
        .select('id, role, is_active, is_approved')
        .eq('id', pipeline.user_id)
        .single();

      if (userError || !user) {
        this.logger.error(`User ${pipeline.user_id} not found`);
        return null;
      }

      const isAdvisorRole =
        typeof user.role === 'string' &&
        (user.role === 'admin' || user.role.endsWith('financial-advisor'));

      if (!isAdvisorRole) {
        this.logger.error(
          `User ${pipeline.user_id} is not an advisor/admin (role=${user.role})`,
        );
        return null;
      }

      if (!user.is_active || !user.is_approved) {
        this.logger.error(`User ${pipeline.user_id} is not active or approved`);
        return null;
      }

      // Verify the stage belongs to the pipeline
      const { data: stage, error: stageError } = await this.supabase
        .from('stages')
        .select('id')
        .eq('id', campaign.stage_id)
        .eq('pipeline_id', campaign.pipeline_id)
        .single();

      if (stageError || !stage) {
        this.logger.error(
          `Stage ${campaign.stage_id} not found in pipeline ${campaign.pipeline_id}`,
        );
        return null;
      }

      this.logger.log(
        `Verified campaign assignment: Lead will be assigned to user ${pipeline.user_id} (${user.role})`,
      );
      return pipeline.user_id;
    } catch (error) {
      this.logger.error(
        `Error validating campaign assignment: ${error.message}`,
      );
      return null;
    }
  }

  async syncHistoricalLeads(campaignId: string): Promise<number> {
    this.logger.log(`Starting historical sync for campaign: ${campaignId}`);

    try {
      // Use existing leads sync service to sync specific campaign
      const syncedCount =
        await this.leadsSyncService.syncSpecificCampaign(campaignId);

      this.logger.log(
        `Historical sync completed for campaign ${campaignId}: ${syncedCount} leads synced`,
      );
      return syncedCount;
    } catch (error) {
      this.logger.error(
        `Failed to sync historical leads for campaign ${campaignId}: ${error.message}`,
      );
      throw error;
    }
  }
}
