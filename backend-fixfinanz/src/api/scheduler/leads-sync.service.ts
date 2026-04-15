// src/scheduler/leads-sync.service.ts
import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { ConfigService } from '@nestjs/config';
import { SupabaseClient, createClient } from '@supabase/supabase-js';
import { MetaGraphService } from '../meta-graph/meta-graph.service';
import { UsersService } from '../users/users.service';
import { LeadType, Platform } from '../users/dto/create-user.dto';
import { MetaLeadsService } from '../meta-leads/meta-leads.service';
import { CustomerService } from '../customer/customer.service';

interface LeadData {
  name?: string;
  email?: string;
  phone?: string;
  first_name?: string;
  last_name?: string;
  company?: string;
  [key: string]: any;
}

@Injectable()
export class LeadsSyncService {
  private readonly logger = new Logger(LeadsSyncService.name);
  private readonly supabase: SupabaseClient;

  constructor(
    private readonly metaGraphService: MetaGraphService,
    private readonly UsersService: UsersService,
    private readonly metaLeadsService: MetaLeadsService,
    private readonly configService: ConfigService,
    private readonly customerService: CustomerService,
  ) {
    const supabaseUrl = this.configService.getOrThrow<string>('SUPABASE_URL');
    const supabaseServiceKey =
      this.configService.getOrThrow<string>('SUPABASE_SECRET');
    this.supabase = createClient(supabaseUrl, supabaseServiceKey);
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

  // Auto sync every 10 minutes for all users (frequent sync to ensure data is always up-to-date)
  @Cron('0 */10 * * * *')
  async autoSyncAllLeads() {
    this.logger.log(
      'Starting continuous leads sync for all users (ensuring up-to-date status)...',
    );
    await this.syncAllCampaignLeads();
  }

  // Webhook-triggered sync for immediate processing
  async webhookTriggeredSync(campaignId?: string) {
    this.logger.log('Starting webhook-triggered sync...');
    if (campaignId) {
      return await this.syncSpecificCampaign(campaignId);
    } else {
      return await this.syncAllCampaignLeads();
    }
  }

  // Manual sync for testing
  async manualSyncLeads() {
    this.logger.log('Manual leads sync requested for all users');
    return await this.syncAllCampaignLeads();
  }

  private async syncAllCampaignLeads() {
    try {
      // Get ALL active campaigns for ALL users
      const campaigns = await this.getAllActiveCampaigns();
      this.logger.log(
        `Found ${campaigns.length} active campaigns across all users to sync`,
      );

      let totalProcessed = 0;

      for (const campaign of campaigns) {
        const processed = await this.syncCampaignLeads(campaign);
        totalProcessed += processed;
      }

      this.logger.log(
        `Sync completed for all users. Total leads processed: ${totalProcessed}`,
      );
      return { success: true, leadsProcessed: totalProcessed };
    } catch (error) {
      this.logger.error('Error during leads sync:', error);
      throw error;
    }
  }

  private async getAllActiveCampaigns() {
    // First, let's see what campaigns exist and their statuses
    const { data: allCampaigns, error: allError } = await this.supabase.from(
      'meta_campaigns',
    ).select(`
        id,
        ads_id,
        account_id,
        name,
        user_id,
        pipeline_id,
        stage_id,
        status,
        type
      `);

    if (allError) {
      this.logger.error('Error fetching all campaigns:', allError);
      throw allError;
    }

    this.logger.log(
      `Total campaigns in database: ${allCampaigns?.length || 0}`,
    );

    if (allCampaigns && allCampaigns.length > 0) {
      // Log each campaign with its details
      //   allCampaigns.forEach(campaign => {
      //     this.logger.log(`Campaign: ${campaign.name} - Status: "${campaign.status}" - Pipeline: ${campaign.pipeline_id || 'NULL'} - Stage: ${campaign.stage_id || 'NULL'}`);
      //   });

      // Count by status
      const statusCounts = allCampaigns.reduce((acc, campaign) => {
        acc[campaign.status] = (acc[campaign.status] || 0) + 1;
        return acc;
      }, {});

      //   this.logger.log(`Campaign status breakdown: ${JSON.stringify(statusCounts)}`);
    }

    // Try different status values
    const possibleStatuses = ['ACTIVE', 'active', 'Active'];
    let activeCampaigns: any[] = [];

    for (const status of possibleStatuses) {
      const { data, error } = await this.supabase
        .from('meta_campaigns')
        .select(
          `
          id,
          ads_id,
          account_id,
          name,
          user_id,
          pipeline_id,
          stage_id,
          status,
          type
        `,
        )
        .eq('status', status)
        .not('pipeline_id', 'is', null)
        .not('stage_id', 'is', null);

      if (!error && data && data.length > 0) {
        // this.logger.log(`Found ${data.length} campaigns with status "${status}"`);
        activeCampaigns = data;
        break;
      }
    }

    if (activeCampaigns.length === 0) {
      this.logger.warn('No active campaigns found. Please check:');
      this.logger.warn(
        '1. Campaign status value (should be ACTIVE, active, or Active)',
      );
      this.logger.warn('2. pipeline_id is set');
      this.logger.warn('3. stage_id is set');
    }

    return activeCampaigns;
  }

  private async syncCampaignLeads(campaign: any): Promise<number> {
    this.logger.log(
      `Syncing leads for campaign: ${campaign.name} (User: ${campaign.user_id})`,
    );

    try {
      let processed = 0;

      // Resolve the advisor/admin that owns the campaign's pipeline.
      const consultantId = await this.getAdvisorForCampaign(campaign);
      if (!consultantId) {
        this.logger.warn(
          `Skipping campaign ${campaign.id} (${campaign.name}) - invalid campaign assignment (no advisor/admin found for pipeline)`,
        );
        return 0;
      }

      // 🔹 Step 1: Get all forms for this campaign
      const forms = await this.metaGraphService.getAds(campaign.ads_id);

      if (!forms || forms.length === 0) {
        this.logger.warn(`No forms found for campaign ${campaign.name}`);
        return 0;
      }

      // 🔹 Step 2: Loop through each form
      for (const form of forms) {
        this.logger.log(`Fetching leads for form: ${form.name || form.id}`);

        // 🔹 Step 3: Get leads for this form
        const metaLeads = await this.metaGraphService.getLeadsByForm(form.id);

        // 🔹 Step 4: Process leads (both new and existing)
        for (const lead of metaLeads) {
          try {
            // 1) Record the raw Meta submission (idempotent). For reassigned campaigns,
            //    this also tells us if the lead is already linked to a canonical lead user.
            const { submissionId, leadUserId: submissionLeadUserId } =
              await this.metaLeadsService.recordMetaSubmission(lead, campaign);

            let existingCustomer: any | null = null;
            let leadUserId: string | null = null;

            // ✅ First: if we already know the canonical lead user (from meta_lead_submissions),
            // reuse it even if the campaign was moved to another advisor/pipeline.
            if (submissionLeadUserId) {
              existingCustomer = await this.getLeadUserById(submissionLeadUserId);
              leadUserId = submissionLeadUserId;
            }

            // Fallback: consultant-scoped search by email/phone.
            if (!existingCustomer) {
              existingCustomer = await this.findExistingCustomer(lead, consultantId);
            }

            if (!existingCustomer) {
              // Create new customer
              const createdUser = await this.createCustomerFromLead(lead, campaign);
              processed++;
              leadUserId = createdUser?.id || null;
              this.logger.debug(`Created new customer for lead ${lead.id}`);
            } else {
              leadUserId = existingCustomer.id;

              // Update existing customer and (if safe) repair pipeline assignment when campaign was reassigned.
              const updated = await this.updateCustomerFromLead(
                lead,
                existingCustomer,
                campaign,
                consultantId,
              );
              if (updated) {
                processed++;
                this.logger.debug(`Updated/repaired existing customer for lead ${lead.id}`);
              }
            }

            // 2) Link the canonical lead to this internal campaign (no duplication).
            if (leadUserId && campaign?.id) {
              await this.metaLeadsService.upsertCampaignLeadLink(
                campaign.id,
                leadUserId,
              );
              await this.metaLeadsService.attachSubmissionToLead(
                submissionId,
                leadUserId,
                campaign.id,
              );
            }
          } catch (error) {
            this.logger.error(`Failed to process lead ${lead.id}:`, error);
          }
        }
      }

      this.logger.log(
        `Processed ${processed} new leads for campaign ${campaign.name}`,
      );
      return processed;
    } catch (error) {
      this.logger.error(`Error syncing campaign ${campaign.name}:`, error);
      return 0;
    }
  }

  private async getLeadUserById(userId: string): Promise<any | null> {
    const id = String(userId || '').trim();
    if (!id) return null;

    try {
      const { data, error } = await this.supabase
        .from('users')
        .select(
          `
          *,
          customers(
            id,
            consultant_id,
            is_converted
          ),
          customer_stage(
            id,
            stage_id,
            stages(
              id,
              pipeline_id
            )
          )
        `,
        )
        .eq('id', id)
        .maybeSingle();

      if (error || !data) {
        return null;
      }

      // Flatten customer_stage data for easier access
      const user: any = data;
      if (user.customer_stage && user.customer_stage.length > 0) {
        user.stage_id = user.customer_stage[0].stage_id;
        user.pipeline_id = user.customer_stage[0].stages?.pipeline_id;
      }

      return user;
    } catch {
      return null;
    }
  }

  private async findExistingCustomer(
    lead: any,
    consultantId: string,
  ): Promise<any | null> {
    const leadData = this.extractLeadData(lead.field_data);
    const rawPhone = leadData.phone ? leadData.phone.trim() : null;
    const phone = rawPhone || null;
    const normalizedPhone = this.normalizePhone(rawPhone);
    const email = leadData.email ? leadData.email.toLowerCase() : null;

    // If we have neither phone nor email we can't reliably match
    if (!phone && !email) {
      return null;
    }

    try {
      // Start from users and join customer_stage so we can later enrich
      // the user object with current stage / pipeline information.
      let query = this.supabase
        .from('users')
        .select(
          `
          *,
          customers!inner(
            id,
            consultant_id,
            is_converted
          ),
          customer_stage(
            id,
            stage_id,
            stages(
              id,
              pipeline_id
            )
          )
        `,
        )
        .eq('customers.consultant_id', consultantId);

      // Prefer phone-based matching when available, fall back to email.
      // We explicitly search both lead_* and primary columns to avoid
      // creating duplicate leads when Meta sends the same person again.
      if (phone || normalizedPhone) {
        const conditions: string[] = [];

        if (normalizedPhone) {
          conditions.push(
            `lead_phone.eq.${normalizedPhone}`,
            `phone.eq.${normalizedPhone}`,
          );
        }

        if (phone) {
          conditions.push(`lead_phone.eq.${phone}`, `phone.eq.${phone}`);
        }

        // Join with OR across all phone variants
        query = query.or(conditions.join(','));
      } else if (email) {
        // Match by both email and lead_email so that leads created via
        // createUser (which stores Meta emails in lead_email) are found
        // correctly on subsequent sync runs.
        query = query.or(`email.eq.${email},lead_email.eq.${email}`);
      }

      const { data, error } = await query.limit(1);

      if (error) {
        this.logger.error(
          `Supabase error while finding customer: ${error.message}`,
        );
        return null;
      }

      if (data && data.length > 0) {
        const user = data[0];
        // Flatten customer_stage data for easier access
        if (user.customer_stage && user.customer_stage.length > 0) {
          user.stage_id = user.customer_stage[0].stage_id;
          user.pipeline_id = user.customer_stage[0].stages?.pipeline_id;
        }
        return user;
      }

      return null;
    } catch (err) {
      this.logger.error(`Unexpected error finding customer: ${err.message}`);
      return null;
    }
  }

  private async checkCustomerExists(
    lead: any,
    consultantId: string,
  ): Promise<boolean> {
    const customer = await this.findExistingCustomer(lead, consultantId);
    return customer !== null;
  }

  private async hasAnyLeadActivity(customerId: string): Promise<boolean> {
    try {
      const { count, error } = await this.supabase
        .from('lead_activities')
        .select('id', { count: 'exact', head: true })
        .eq('customer_id', customerId)
        .is('deleted_at', null);

      if (error) {
        this.logger.warn(
          `Failed to check lead_activities for customer ${customerId}: ${error.message}`,
        );
        return false;
      }

      return (count || 0) > 0;
    } catch (err: any) {
      this.logger.warn(
        `Unexpected error checking lead_activities for customer ${customerId}: ${err.message}`,
      );
      return false;
    }
  }

  private extractLeadData(fieldData: any[]): LeadData {
    const leadData: LeadData = {};

    const candidateValues: string[] = [];

    fieldData.forEach((field) => {
      const rawName = field?.name ? String(field.name) : '';
      const fieldName = rawName.toLowerCase();
      const value = field?.values?.[0] ? String(field.values[0]).trim() : '';

      if (!value) return;

      candidateValues.push(value);

      // Some Meta lead forms use German labels or custom question slugs instead of
      // the canonical field names. Do a best-effort mapping.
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
        case 'company':
          leadData.company = value;
          break;
        default:
          // Keep a copy of the raw field value so we can apply heuristics later
          leadData[fieldName] = value;
      }
    });

    // Heuristic fallback: Some Meta lead forms use custom question labels as
    // field names. If standard fields were not detected, infer them from values.
    if (!leadData.email) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      const maybeEmail = candidateValues.find((v) => emailRegex.test(v.trim()));
      if (maybeEmail) {
        leadData.email = maybeEmail.trim().toLowerCase();
      }
    }

    if (!leadData.phone) {
      // Very permissive: keep + and digits, then ensure enough digits exist.
      const maybePhone = candidateValues.find((v) => {
        const cleaned = v.replace(/[^\d+]/g, '');
        const digits = cleaned.replace(/\D/g, '');
        return digits.length >= 8;
      });
      if (maybePhone) {
        leadData.phone = maybePhone.trim();
      }
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    // Heuristic fallback: Infer name from custom field values if none of the
    // canonical keys were present.
    if (!leadData.name && !leadData.first_name && !leadData.last_name) {
      const maybeName = candidateValues.find((v) => {
        const raw = (v || '').trim();
        if (!raw) return false;
        if (emailRegex.test(raw)) return false;
        if (/https?:\/\//i.test(raw) || /www\./i.test(raw)) return false;
        if (/\d/.test(raw)) return false;
        if (
          (leadData.company || '').trim().toLowerCase() === raw.toLowerCase()
        ) {
          return false;
        }
        if (raw.length < 2 || raw.length > 60) return false;

        // Only accept fairly name-like strings (letters, spaces, common separators)
        // and prefer values with at least one letter.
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
      const nameParts = leadData.name.trim().split(/\s+/);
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

  private normalizePhone(phone: any): string | null {
    if (!phone) return null;

    // Remove all non-numeric characters
    const cleaned = phone.replace(/\D/g, '');

    // Handle US numbers - add country code if missing
    if (cleaned.length === 10) {
      return `1${cleaned}`; // Add US country code
    }

    if (cleaned.length === 11 && cleaned.startsWith('1')) {
      return cleaned;
    }

    // For other formats, return the cleaned version
    return cleaned.length >= 10 ? cleaned : null;
  }

  private async createCustomerFromLead(lead: any, campaign: any) {
    const leadData = this.extractLeadData(lead.field_data);

    // Check if both phone and email are null or empty
    if (!leadData.phone && !leadData.email) {
      this.logger.warn(
        `Skipping lead ${lead.id} - both phone and email are missing`,
      );
      await this.logLeadTransferStatus(
        lead?.id,
        campaign,
        'skipped',
        'Lead skipped: missing both phone and email',
      );
      return null; // Don't create user if both are missing
    }

    // --- Verify campaign and get correct advisor ---
    try {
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

      // Prepare additional_data object from all lead fields
      const additionalData: Record<string, any> = {};

      // Persist campaign meta so that future reporting & filtering (e.g. CEO
      // leads) can distinguish leads created from different campaign types.
      if (campaign.id) {
        additionalData.meta_campaign_id = campaign.id;
      }
      if (campaign.name) {
        additionalData.meta_campaign_name = campaign.name;
      }
      if (campaign.type) {
        additionalData.meta_campaign_type = campaign.type;
      }

      // Add all lead field_data to additional_data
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

      // Add metadata
      if (lead.created_time) {
        additionalData.created_time = lead.created_time;
      }
      if (lead.id) {
        additionalData.lead_id = lead.id;
      }
      if (lead.form_id) {
        additionalData.form_id = lead.form_id;
      }

      // Determine platform from lead data or default to 'fb' for Facebook leads
      // Most Meta campaigns come from Facebook unless specified otherwise
      let platform: Platform = Platform.FB; // Default to Facebook

      // Check if we can determine the platform from the lead data
      if (lead.platform) {
        if (lead.platform === 'fb' || lead.platform === Platform.FB)
          platform = Platform.FB;
        else if (lead.platform === 'ig' || lead.platform === Platform.IG)
          platform = Platform.IG;
        else if (lead.platform === 'meta' || lead.platform === Platform.META)
          platform = Platform.META;
        else if (
          lead.platform === 'manual' ||
          lead.platform === Platform.MANUAL
        )
          platform = Platform.MANUAL;
      } else if (campaign.platform) {
        if (campaign.platform === 'fb' || campaign.platform === Platform.FB)
          platform = Platform.FB;
        else if (
          campaign.platform === 'ig' ||
          campaign.platform === Platform.IG
        )
          platform = Platform.IG;
        else if (
          campaign.platform === 'meta' ||
          campaign.platform === Platform.META
        )
          platform = Platform.META;
        else if (
          campaign.platform === 'manual' ||
          campaign.platform === Platform.MANUAL
        )
          platform = Platform.MANUAL;
      }
      // Note: If you need to distinguish between FB and IG, you may need to:
      // 1. Add a platform field to meta_campaigns table
      // 2. Or detect it from the ad account or form metadata

      const user = await this.UsersService.createUser(
        {
          // Never persist placeholder names like "Unknown" as real customer data.
          // If Meta didn't provide a name we keep it empty and rely on email fallbacks.
          first_name: leadData.first_name || leadData.name || '',
          last_name: leadData.last_name || '',
          email: leadData.email ?? '',
          phone: leadData.phone ?? '',
          company_id: campaign.company_id,
          pipeline_id: campaign.pipeline_id,
          stage_id: campaign.stage_id,
          platform: platform,
          additional_data: additionalData,
          // Map Meta campaign type to lead_type on the customer record so the
          // All Users view can filter CEO leads separately.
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
        `Created customer from lead ${lead.id} with platform ${platform} and assigned to user ${userId}`,
      );
      await this.logLeadTransferStatus(
        lead?.id,
        campaign,
        'success',
        undefined,
        user?.id,
      );

      // Auto-send CEO invitation email for CEO-type campaigns in scheduled
      // sync as well, mirroring the webhook path.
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
          `autoInviteCeoLeadByUserId (scheduler) failed for lead user ${user?.id}: ${inviteError.message}`,
        );
      }

      return user;
    } catch (error: any) {
      this.logger.error(
        `Failed to create user from lead ${lead.id}: ${error.message}`,
      );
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

  private async updateCustomerConsultant(
    leadUserId: string,
    newConsultantId: string,
  ): Promise<void> {
    const uid = String(leadUserId || '').trim();
    const cid = String(newConsultantId || '').trim();

    if (!uid || !cid) return;

    try {
      const { error } = await this.supabase
        .from('customers')
        .update({ consultant_id: cid, updated_at: new Date().toISOString() })
        .eq('user_id', uid);

      if (error) {
        this.logger.warn(
          `Failed to update consultant_id for lead ${uid} -> ${cid}: ${error.message}`,
        );
      }
    } catch (err: any) {
      this.logger.warn(
        `Unexpected error updating consultant_id for lead ${uid} -> ${cid}: ${err.message}`,
      );
    }
  }

  private async updateCustomerFromLead(
    lead: any,
    existingCustomer: any,
    campaign: any,
    targetConsultantId?: string,
  ): Promise<boolean> {
    const leadData = this.extractLeadData(lead.field_data);
    let hasUpdates = false;
    const updates: any = {};

    // Check for data changes and stage movements
    if (
      leadData.first_name &&
      leadData.first_name !== existingCustomer.first_name
    ) {
      updates.first_name = leadData.first_name;
      hasUpdates = true;
    }

    if (
      leadData.last_name &&
      leadData.last_name !== existingCustomer.last_name
    ) {
      updates.last_name = leadData.last_name;
      hasUpdates = true;
    }

    if (leadData.email && leadData.email !== existingCustomer.email) {
      updates.email = leadData.email;
      hasUpdates = true;
    }

    if (leadData.phone && leadData.phone !== existingCustomer.lead_phone) {
      updates.lead_phone = leadData.phone;
      hasUpdates = true;
    }

    // IMPORTANT:
    // Do NOT override CRM stage/pipeline for existing leads during Meta sync.
    // Advisors may have moved/transferred the lead.
    //
    // Exception: if the lead is "stuck" in a different pipeline than the one
    // configured for this Meta campaign AND the lead has not been touched yet,
    // we repair the assignment so it appears in the correct advisor pipeline.
    const currentStageId = existingCustomer.stage_id || null;
    const currentPipelineId = existingCustomer.pipeline_id || null;

    // Note: Meta lead ID tracking removed due to DTO constraints

    // Update last sync timestamp
    updates.updated_at = new Date().toISOString();
    updates.meta_last_sync = new Date().toISOString();

    // Only assign stage if missing
    const stageNeedsUpdate = !currentStageId && !!campaign.stage_id;

    const pipelineMismatch =
      !!currentPipelineId &&
      !!campaign.pipeline_id &&
      currentPipelineId !== campaign.pipeline_id;

    if (hasUpdates) {
      try {
        const { error } = await this.supabase
          .from('users')
          .update(updates)
          .eq('id', existingCustomer.id);

        if (error) {
          this.logger.error(
            `Failed to update customer ${existingCustomer.id}: ${error.message}`,
          );
          return false;
        }

        this.logger.log(
          `Updated customer ${existingCustomer.id} from lead ${lead.id}`,
        );
      } catch (error) {
        this.logger.error(
          `Error updating customer from lead ${lead.id}: ${error.message}`,
        );
        return false;
      }
    }

    // Only set customer_stage if missing
    if (stageNeedsUpdate) {
      try {
        // If the campaign was reassigned to another advisor, ensure the
        // consultant_id matches the pipeline owner BEFORE placing the lead.
        const existingConsultantId = Array.isArray(existingCustomer.customers)
          ? existingCustomer.customers[0]?.consultant_id
          : existingCustomer.customers?.consultant_id;

        if (
          targetConsultantId &&
          existingConsultantId &&
          String(existingConsultantId) !== String(targetConsultantId)
        ) {
          await this.updateCustomerConsultant(existingCustomer.id, targetConsultantId);
        }

        await this.updateCustomerStage(existingCustomer.id, campaign.stage_id);
        this.logger.log(
          `Assigned missing stage for customer ${existingCustomer.id} to stage ${campaign.stage_id}`,
        );
        return true;
      } catch (error) {
        this.logger.error(
          `Error assigning missing customer stage for lead ${lead.id}: ${error.message}`,
        );
        return false;
      }
    }

    // Repair cross-pipeline mismatch for untouched leads.
    if (pipelineMismatch && campaign.stage_id) {
      const hasActivity = await this.hasAnyLeadActivity(existingCustomer.id);
      const isConverted = Array.isArray(existingCustomer.customers)
        ? !!existingCustomer.customers[0]?.is_converted
        : !!existingCustomer.customers?.is_converted;

      // Only repair for leads (signup=false) that are still not converted and
      // have no activity.
      if (existingCustomer.signup === false && !isConverted && !hasActivity) {
        try {
          const existingConsultantId = Array.isArray(existingCustomer.customers)
            ? existingCustomer.customers[0]?.consultant_id
            : existingCustomer.customers?.consultant_id;

          // If the campaign has been moved to a different advisor/pipeline,
          // transfer ownership ONLY for untouched leads.
          if (
            targetConsultantId &&
            existingConsultantId &&
            String(existingConsultantId) !== String(targetConsultantId)
          ) {
            await this.updateCustomerConsultant(existingCustomer.id, targetConsultantId);
          }

          await this.updateCustomerStage(existingCustomer.id, campaign.stage_id);
          this.logger.warn(
            `Reassigned untouched lead ${existingCustomer.id} from pipeline ${currentPipelineId} to campaign pipeline ${campaign.pipeline_id} (stage ${campaign.stage_id})`,
          );
          return true;
        } catch (error) {
          this.logger.error(
            `Error reassigning lead ${existingCustomer.id} to campaign pipeline: ${error.message}`,
          );
          return false;
        }
      }
    }

    return hasUpdates;
  }

  private async updateCustomerStage(
    customerId: string,
    newStageId: string,
  ): Promise<void> {
    try {
      // Check if customer_stage record exists
      const { data: existingStage, error: fetchError } = await this.supabase
        .from('customer_stage')
        .select('id, stage_id')
        .eq('customer_id', customerId)
        .maybeSingle();

      if (fetchError) {
        this.logger.error(
          `Error fetching customer_stage for customer ${customerId}: ${fetchError.message}`,
        );
        throw fetchError;
      }

      if (existingStage) {
        // Update existing stage
        if (existingStage.stage_id !== newStageId) {
          const { error: updateError } = await this.supabase
            .from('customer_stage')
            .update({
              stage_id: newStageId,
              updated_at: new Date().toISOString(),
            })
            .eq('customer_id', customerId);

          if (updateError) {
            this.logger.error(
              `Error updating customer_stage for customer ${customerId}: ${updateError.message}`,
            );
            throw updateError;
          }

          this.logger.log(
            `Updated customer_stage for customer ${customerId} from stage ${existingStage.stage_id} to ${newStageId}`,
          );
        } else {
          this.logger.debug(
            `Customer ${customerId} already in stage ${newStageId}, no update needed`,
          );
        }
      } else {
        // Create new customer_stage record
        const { error: insertError } = await this.supabase
          .from('customer_stage')
          .insert({
            customer_id: customerId,
            stage_id: newStageId,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          });

        if (insertError) {
          this.logger.error(
            `Error creating customer_stage for customer ${customerId}: ${insertError.message}`,
          );
          throw insertError;
        }

        this.logger.log(
          `Created customer_stage for customer ${customerId} in stage ${newStageId}`,
        );
      }
    } catch (error) {
      this.logger.error(
        `Error updating customer stage for ${customerId}: ${error.message}`,
      );
      throw error;
    }
  }

  // Sync specific campaign
  async syncSpecificCampaign(campaignId: string): Promise<number> {
    try {
      // Get campaign details
      const { data: campaign, error } = await this.supabase
        .from('meta_campaigns')
        .select(
          `
          id,
          ads_id,
          account_id,
          name,
          user_id,
          pipeline_id,
          stage_id,
          status
        `,
        )
        .eq('id', campaignId)
        .single();

      if (error || !campaign) {
        this.logger.error(`Campaign not found: ${campaignId}`);
        return 0;
      }

      if (
        campaign.status !== 'active' ||
        !campaign.pipeline_id ||
        !campaign.stage_id
      ) {
        this.logger.warn(
          `Campaign ${campaignId} is not properly configured for sync`,
        );
        return 0;
      }

      return await this.syncCampaignLeads(campaign);
    } catch (error) {
      this.logger.error(
        `Error syncing specific campaign ${campaignId}:`,
        error,
      );
      return 0;
    }
  }

  async getSyncStats() {
    // Get total customers from Meta leads across all users
    const { data: totalCustomers, error: customersError } = await this.supabase
      .from('customers')
      .select('id', { count: 'exact' })
      .eq('source', 'meta')
      .eq('type', 'leads');

    // Get today's customers
    const today = new Date().toISOString().split('T')[0];
    const { data: todayCustomers, error: todayError } = await this.supabase
      .from('customers')
      .select('id', { count: 'exact' })
      .eq('source', 'meta')
      .eq('type', 'leads')
      .gte('created_at', today);

    if (customersError || todayError) {
      this.logger.error('Error fetching sync stats');
      throw new Error('Error fetching sync statistics');
    }

    return {
      totalLeads: totalCustomers?.length || 0,
      todaysLeads: todayCustomers?.length || 0,
      lastSyncAt: new Date().toISOString(),
    };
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

      // Verify the user exists and is a financial advisor or admin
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
}
