import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseClient, createClient } from '@supabase/supabase-js';

type RecordSubmissionResult = {
  submissionId: string;
  isNew: boolean;
  leadUserId?: string | null;
  previousMetaCampaignId?: string | null;
};

export type LeadTransferStatusType = 'success' | 'error' | 'skipped';

export interface LeadTransferStatus {
  meta_lead_id: string;
  status: LeadTransferStatusType;
  error_message?: string | null;
  created_at: string;
}

@Injectable()
export class MetaLeadsService {
  private readonly logger = new Logger(MetaLeadsService.name);
  private readonly supabase: SupabaseClient;

  constructor(private readonly configService: ConfigService) {
    const supabaseUrl = this.configService.getOrThrow<string>('SUPABASE_URL');
    const supabaseServiceKey =
      this.configService.getOrThrow<string>('SUPABASE_SECRET');
    this.supabase = createClient(supabaseUrl, supabaseServiceKey);
  }

  async recordMetaSubmission(lead: any, campaign: any): Promise<RecordSubmissionResult> {
    const now = new Date().toISOString();
    const metaLeadId = String(lead?.id || '').trim();

    if (!metaLeadId) {
      throw new Error('Missing Meta lead id');
    }

    // Prefer insert-first to keep first_seen_at stable, then handle unique conflict.
    const insertPayload = {
      meta_lead_id: metaLeadId,
      platform: lead?.platform ? String(lead.platform) : null,
      account_id: campaign?.account_id ? String(campaign.account_id) : null,
      meta_campaign_ads_id: campaign?.ads_id ? String(campaign.ads_id) : null,
      form_id: lead?.form_id ? String(lead.form_id) : null,
      ad_id: lead?.ad_id ? String(lead.ad_id) : null,
      adset_id: lead?.adset_id ? String(lead.adset_id) : null,
      created_time: lead?.created_time ? String(lead.created_time) : null,
      payload: lead || null,
      meta_campaign_id: campaign?.id || null,
      last_seen_at: now,
    };

    const { data: inserted, error: insertError } = await this.supabase
      .from('meta_lead_submissions')
      .insert([insertPayload])
      .select('id, lead_user_id, meta_campaign_id')
      .single();

    if (!insertError && inserted?.id) {
      return {
        submissionId: inserted.id as string,
        isNew: true,
        leadUserId: (inserted as any)?.lead_user_id || null,
        previousMetaCampaignId: (inserted as any)?.meta_campaign_id || null,
      };
    }

    // Handle duplicates safely (idempotency).
    const isDuplicate =
      insertError?.code === '23505' ||
      String(insertError?.message || '').toLowerCase().includes('duplicate');

    if (!isDuplicate) {
      this.logger.error(
        `Failed to insert meta_lead_submissions for meta_lead_id=${metaLeadId}: ${insertError?.message}`,
      );
      throw insertError;
    }

    const { data: existing, error: fetchError } = await this.supabase
      .from('meta_lead_submissions')
      .select('id, lead_user_id, meta_campaign_id')
      .eq('meta_lead_id', metaLeadId)
      .single();

    if (fetchError || !existing?.id) {
      this.logger.error(
        `Duplicate meta_lead_id=${metaLeadId} but failed to fetch existing submission: ${fetchError?.message}`,
      );
      throw fetchError || new Error('Failed to fetch existing submission');
    }

    // Update last_seen_at and campaign pointers (campaign can change across internal config).
    const { error: updateError } = await this.supabase
      .from('meta_lead_submissions')
      .update({
        last_seen_at: now,
        meta_campaign_id: campaign?.id || null,
      })
      .eq('id', existing.id);

    if (updateError) {
      this.logger.warn(
        `Failed to update last_seen_at for meta_lead_id=${metaLeadId}: ${updateError.message}`,
      );
    }

    return {
      submissionId: existing.id as string,
      isNew: false,
      leadUserId: (existing as any)?.lead_user_id || null,
      previousMetaCampaignId: (existing as any)?.meta_campaign_id || null,
    };
  }

  async attachSubmissionToLead(
    submissionId: string,
    leadUserId: string,
    metaCampaignId?: string | null,
  ): Promise<void> {
    const { error } = await this.supabase
      .from('meta_lead_submissions')
      .update({
        lead_user_id: leadUserId,
        meta_campaign_id: metaCampaignId || null,
      })
      .eq('id', submissionId);

    if (error) {
      this.logger.warn(
        `Failed to attach submission ${submissionId} to lead ${leadUserId}: ${error.message}`,
      );
    }
  }

  async upsertCampaignLeadLink(
    metaCampaignId: string,
    leadUserId: string,
  ): Promise<void> {
    const now = new Date().toISOString();

    const { error: insertError } = await this.supabase
      .from('meta_campaign_leads')
      .insert([
        {
          meta_campaign_id: metaCampaignId,
          lead_user_id: leadUserId,
          first_seen_at: now,
          last_seen_at: now,
        },
      ]);

    if (!insertError) return;

    const isDuplicate =
      insertError?.code === '23505' ||
      String(insertError?.message || '').toLowerCase().includes('duplicate');

    if (!isDuplicate) {
      this.logger.warn(
        `Failed to create meta_campaign_leads link campaign=${metaCampaignId} lead=${leadUserId}: ${insertError.message}`,
      );
      return;
    }

    // Existing link: bump last_seen_at.
    const { error: updateError } = await this.supabase
      .from('meta_campaign_leads')
      .update({ last_seen_at: now })
      .eq('meta_campaign_id', metaCampaignId)
      .eq('lead_user_id', leadUserId);

    if (updateError) {
      this.logger.warn(
        `Failed to update meta_campaign_leads last_seen_at campaign=${metaCampaignId} lead=${leadUserId}: ${updateError.message}`,
      );
    }
  }

  /**
   * Fetch latest pipeline transfer status for a list of Meta leads within a campaign.
   */
  async getLeadTransferStatuses(
    metaCampaignId: string,
    metaLeadIds: string[],
  ): Promise<LeadTransferStatus[]> {
    const cleanCampaignId = String(metaCampaignId || '').trim();
    const ids = (metaLeadIds || [])
      .map((id) => String(id || '').trim())
      .filter((id) => !!id);

    if (!cleanCampaignId || ids.length === 0) {
      return [];
    }

    const { data, error } = await this.supabase
      .from('marketing_package_logs')
      .select(
        'meta_lead_id, meta_campaign_id, status, error_message, created_at, lead_user_id',
      )
      .in('meta_lead_id', ids)
      .eq('meta_campaign_id', cleanCampaignId)
      .order('created_at', { ascending: false });

    if (error) {
      this.logger.error(
        `Failed to fetch marketing_package_logs for campaign=${cleanCampaignId}: ${error.message}`,
      );
      throw error;
    }

    if (!data) {
      return [];
    }

    const latestByLead = new Map<string, any>();

    for (const row of data as any[]) {
      const leadId = String(row.meta_lead_id || '').trim();
      if (!leadId) continue;
      if (!latestByLead.has(leadId)) {
        latestByLead.set(leadId, row);
      }
    }

    // Fallback for historical leads: if a Meta lead is already linked to an
    // internal lead user via meta_lead_submissions but has no explicit log
    // row yet, treat it as a successful transfer so the UI shows ✅ instead of
    // "-" for older imported leads.
    const missingIds = ids.filter((id) => !latestByLead.has(id));

    if (missingIds.length > 0) {
      const { data: submissions, error: submissionsError } = await this.supabase
        .from('meta_lead_submissions')
        .select('meta_lead_id, lead_user_id, last_seen_at')
        .eq('meta_campaign_id', cleanCampaignId)
        .in('meta_lead_id', missingIds);

      if (!submissionsError && submissions) {
        for (const row of submissions as any[]) {
          const leadId = String(row.meta_lead_id || '').trim();
          if (!leadId || latestByLead.has(leadId)) continue;

          if (row.lead_user_id) {
            latestByLead.set(leadId, {
              meta_lead_id: leadId,
              status: 'success',
              error_message: null,
              created_at: row.last_seen_at || new Date().toISOString(),
              lead_user_id: row.lead_user_id,
            });
          }
        }
      }
    }

    const result: LeadTransferStatus[] = [];

    for (const [meta_lead_id, row] of latestByLead.entries()) {
      const rawStatus = String(row.status || '').toLowerCase();
      let status: LeadTransferStatusType;

      if (rawStatus === 'success' || rawStatus === 'succeeded') {
        status = 'success';
      } else if (
        rawStatus === 'skipped' ||
        rawStatus === 'duplicate' ||
        rawStatus === 'filtered'
      ) {
        status = 'skipped';
      } else if (
        rawStatus === 'error' ||
        rawStatus === 'failed' ||
        rawStatus === 'failure'
      ) {
        status = 'error';
      } else {
        if (row.lead_user_id) {
          status = 'success';
        } else {
          status = 'skipped';
        }
      }

      result.push({
        meta_lead_id,
        status,
        error_message: row.error_message ?? null,
        created_at: row.created_at,
      });
    }

    return result;
  }
}
