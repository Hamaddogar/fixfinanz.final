import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseClient, createClient } from '@supabase/supabase-js';
import { v4 as uuidv4 } from 'uuid';
import {
  CreateMetaCampaignDto,
  UpdateMetaCampaignDto,
} from './dto/meta-campaign.dto';
import { MetaCampaignFilterDto } from './dto/meta-campaign-filter.dto';
import { IMetaCampaign } from './types/meta-campaign.types';
import { MetaGraphService } from '@api/meta-graph/meta-graph.service';
import { MetaCampaign as MetaGraphCampaign } from '@api/meta-graph/types/meta-graph.types';

@Injectable()
export class MetaCampaignsService {
  private readonly supabase: SupabaseClient;

  private async computeUniqueLeadCountForCampaign(campaign: any): Promise<number> {
    let uniqueLeadCount: number | null = null;

    // Preferred: count canonical leads linked to this internal campaign.
    if (campaign?.id) {
      const { count, error: linkError } = await this.supabase
        .from('meta_campaign_leads')
        .select('id', { count: 'exact', head: true })
        .eq('meta_campaign_id', campaign.id);

      if (!linkError && typeof count === 'number') {
        uniqueLeadCount = count;
      }
    }

    const stageId = campaign?.stages?.id || campaign?.stage_id;

    // Fallback: estimate count from the stage membership.
    if ((uniqueLeadCount === null || uniqueLeadCount === 0) && stageId) {
      const { data: customerStages, error: csError } = await this.supabase
        .from('customer_stage')
        .select(
          `
                id,
                customer_id,
                users:customer_id (
                  id,
                  email,
                  lead_email,
                  phone,
                  lead_phone
                )
              `,
        )
        .eq('stage_id', stageId);

      if (!csError && customerStages) {
        const seen = new Set<string>();

        for (const row of customerStages as any[]) {
          const u = row.users || {};
          const rawPhone = (u.lead_phone || u.phone || '').toString().trim();
          const rawEmail = (u.lead_email || u.email || '')
            .toString()
            .toLowerCase()
            .trim();

          let key = '';
          if (rawPhone) {
            key = `phone:${rawPhone}`;
          } else if (rawEmail) {
            key = `email:${rawEmail}`;
          } else if (row.customer_id) {
            key = `customer:${row.customer_id}`;
          } else {
            key = `row:${row.id}`;
          }

          if (!seen.has(key)) {
            seen.add(key);
          }
        }

        uniqueLeadCount = seen.size;
      }
    }

    return uniqueLeadCount ?? 0;
  }

  private withStageLeadCount(campaign: any, count: number) {
    const stage = campaign?.stages;

    return {
      ...campaign,
      stages: stage
        ? {
            id: stage.id,
            name: stage.name,
            customer_stage_count: count,
          }
        : null,
    };
  }

  private isActiveAdsIdUniqueViolation(error: any): boolean {
    const code = String(error?.code || '');
    const msg = String(error?.message || '').toLowerCase();
    const details = String(error?.details || '').toLowerCase();

    // Postgres unique violation
    if (code !== '23505') return false;

    // Our partial unique index name in prod migrations
    if (msg.includes('meta_campaigns_ads_id_unique_active')) return true;
    if (details.includes('meta_campaigns_ads_id_unique_active')) return true;

    // Fallback: some environments only mention duplicate key + ads_id
    if (
      msg.includes('duplicate') &&
      (msg.includes('ads_id') || details.includes('ads_id'))
    ) {
      return true;
    }

    return false;
  }

  private throwFriendlyWriteError(error: any): never {
    if (this.isActiveAdsIdUniqueViolation(error)) {
      throw new ConflictException('ads_id already used by an active campaign.');
    }

    throw error;
  }

  constructor(
    private configService: ConfigService,
    private readonly metaGraphService: MetaGraphService,
  ) {
    const supabaseUrl = this.configService.getOrThrow<string>('SUPABASE_URL');
    const supabaseServiceKey =
      this.configService.getOrThrow<string>('SUPABASE_SECRET');
    this.supabase = createClient(supabaseUrl, supabaseServiceKey);
  }

  private normalizeMetaEffectiveStatus(metaStatusRaw?: string | null): {
    effectiveStatus: 'active' | 'inactive';
    metaStatusRaw: string;
  } {
    const raw = String(metaStatusRaw || '').trim();
    const normalized = raw.toLowerCase();

    // Meta Marketing API campaign statuses commonly include: ACTIVE, PAUSED, DELETED, ARCHIVED.
    // We only treat ACTIVE as "active" in our UI; everything else is "inactive".
    if (normalized === 'active') {
      return { effectiveStatus: 'active', metaStatusRaw: raw || 'ACTIVE' };
    }

    return { effectiveStatus: 'inactive', metaStatusRaw: raw || 'NOT_FOUND' };
  }

  private ensureActPrefix(accountId?: string | null): string | null {
    const clean = String(accountId || '').trim();
    if (!clean) return null;
    return clean.startsWith('act_') ? clean : `act_${clean}`;
  }

  async getMetaCampaigns(
    userId: string,
    filters?: MetaCampaignFilterDto,
    syncMetaStatus: boolean = false,
  ): Promise<IMetaCampaign[]> {
    let query = this.supabase.from('meta_campaigns').select(`
        *,
        users:user_id (
          id,
          first_name,
          last_name,
          email,
          avatar_url
        ),
        pipelines:pipeline_id (
          id,
          name
        ),
        stages:stage_id (
          id,
          name
        )
      `);

    if (filters) {
      if (filters.status) {
        query = query.eq('status', filters.status);
      }
      if (filters.pipeline_id) {
        query = query.eq('pipeline_id', filters.pipeline_id);
      }
      if (filters.stage_id) {
        query = query.eq('stage_id', filters.stage_id);
      }
      if (filters.account_id) {
        query = query.eq('account_id', filters.account_id);
      }
    }

    const { data, error } = await query.order('created_at', {
      ascending: false,
    });

    if (error) {
      throw error;
    }

    // Transform the data to include a de-duplicated customer count per stage.
    // We treat a "real" lead as unique per email/phone combination, not per
    // raw customer_stage row, to avoid inflated numbers like 9000 vs 89.
    const enrichedData = await Promise.all(
      data.map(async (campaign) => {
        const uniqueLeadCount = await this.computeUniqueLeadCountForCampaign(
          campaign,
        );
        return this.withStageLeadCount(campaign, uniqueLeadCount);
      }),
    );

    if (!syncMetaStatus) {
      return enrichedData;
    }

    // --- Sync status with Meta Marketing API (real-time) ---
    // We fetch all Meta campaigns for each unique ad account referenced by internal campaigns,
    // then map internal meta_campaigns.ads_id -> Meta status.
    const uniqueAccountIds = Array.from(
      new Set(
        enrichedData
          .map((c: any) => this.ensureActPrefix(c.account_id))
          .filter((id): id is string => Boolean(id)),
      ),
    );

    const statusByMetaCampaignId = new Map<string, string>();

    await Promise.all(
      uniqueAccountIds.map(async (accountId) => {
        try {
          const metaCampaigns: MetaGraphCampaign[] =
            await this.metaGraphService.getAllCampaigns(accountId);

          for (const mc of metaCampaigns) {
            if (mc?.id) {
              statusByMetaCampaignId.set(mc.id, mc.status);
            }
          }
        } catch {
          // If Meta is unavailable / token expired, we skip sync and fall back to stored values.
          // Errors will be surfaced elsewhere via /meta-graph/health and frontend messaging.
        }
      }),
    );

    return enrichedData.map((campaign: any) => {
      const metaCampaignId = String(campaign.ads_id || '').trim();
      const metaStatusRaw = metaCampaignId
        ? statusByMetaCampaignId.get(metaCampaignId) || 'NOT_FOUND'
        : 'NOT_LINKED';

      const normalized = this.normalizeMetaEffectiveStatus(metaStatusRaw);

      return {
        ...campaign,
        // Keep raw Meta status available for debugging / future UI.
        meta_status_raw: normalized.metaStatusRaw,
        // Overwrite returned status with an effective status for the UI.
        status: normalized.effectiveStatus,
      };
    });
  }

  async isAdsIdAvailable(adsId: string): Promise<boolean> {
    const clean = String(adsId || '').trim();
    if (!clean) return false;

    // ads_id refers to the Meta campaign id stored in meta_campaigns.ads_id
    const { data, error } = await this.supabase
      .from('meta_campaigns')
      .select('id')
      .eq('ads_id', clean)
      .eq('status', 'active')
      .limit(1);

    if (error) throw error;
    return !data || data.length === 0;
  }

  async getMetaCampaign(id: string, userId: string): Promise<IMetaCampaign> {
    const { data, error } = await this.supabase
      .from('meta_campaigns')
      .select(
        `
        *,
        users:user_id (
          id,
          first_name,
          last_name,
          email,
          avatar_url
        ),
        pipelines:pipeline_id (
          id,
          name
        ),
        stages:stage_id (
          id,
          name
        )
      `,
      )
      .eq('id', id)
      .eq('user_id', userId)
      .single();

    if (error || !data) throw new NotFoundException('Meta campaign not found');

    const uniqueLeadCount = await this.computeUniqueLeadCountForCampaign(data);
    return this.withStageLeadCount(data, uniqueLeadCount);
  }

  async createMetaCampaign(dto: CreateMetaCampaignDto): Promise<IMetaCampaign> {
    const { data, error } = await this.supabase
      .from('meta_campaigns')
      .insert([{ ...dto }])
      .select('id,user_id')
      .single();

    if (error) this.throwFriendlyWriteError(error);
    if (!data?.id || !data?.user_id) {
      throw new NotFoundException('Failed to create meta campaign');
    }

    // Return enriched entity so the frontend immediately shows the correct lead count.
    return await this.getMetaCampaign(data.id, data.user_id);
  }

  async updateMetaCampaign(
    id: string,
    userId: string,
    dto: UpdateMetaCampaignDto,
  ): Promise<IMetaCampaign> {
    const { data, error } = await this.supabase
      .from('meta_campaigns')
      .update(dto)
      .eq('id', id)
      .eq('user_id', userId)
      .select('id,user_id')
      .single();

    if (error) this.throwFriendlyWriteError(error);
    if (!data?.id || !data?.user_id) {
      throw new NotFoundException('Meta campaign not found');
    }

    // Return enriched entity so UI is consistent with list view.
    return await this.getMetaCampaign(data.id, data.user_id);
  }

  async deleteMetaCampaign(id: string): Promise<void> {
    // NOTE: Deleting Meta campaigns must fully release the ads_id unique-active
    // constraint so the same ads_id can be connected again.
    //
    // IMPORTANT: "Deleting a marketing package" must only remove the meta_campaigns
    // row. It MUST NOT delete the referenced pipeline/stage or any leads inside it.
    //
    // In admin/agency screens the caller may pass their own userId (admin) rather
    // than the campaign owner user_id, so filtering by user_id can cause the
    // delete to no-op silently and leave the active campaign row in place.
    const { data, error } = await this.supabase
      .from('meta_campaigns')
      .delete()
      .eq('id', id)
      .select('id');

    if (error) throw error;

    // If nothing was deleted, make it explicit to the caller.
    if (!data || data.length === 0) {
      throw new NotFoundException('Meta campaign not found');
    }
  }

  async getMetaCampaignsByStatus(
    userId: string,
    status: string,
  ): Promise<IMetaCampaign[]> {
    const { data, error } = await this.supabase
      .from('meta_campaigns')
      .select(
        `
        *,
        users:user_id (
          id,
          first_name,
          last_name,
          email,
          avatar_url
        ),
        pipelines:pipeline_id (
          id,
          name
        ),
        stages:stage_id (
          id,
          name
        )
      `,
      )
      .eq('user_id', userId)
      .eq('status', status)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data;
  }

  async getMetaCampaignsByAccountId(
    userId: string,
    accountId: string,
  ): Promise<IMetaCampaign[]> {
    const { data, error } = await this.supabase
      .from('meta_campaigns')
      .select(
        `
        *,
        users:user_id (
          id,
          first_name,
          last_name,
          email,
          avatar_url
        ),
        pipelines:pipeline_id (
          id,
          name
        ),
        stages:stage_id (
          id,
          name
        )
      `,
      )
      .eq('user_id', userId)
      .eq('account_id', accountId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data;
  }

  async updateMetaCampaignStatus(
    id: string,
    userId: string,
    status: string,
  ): Promise<IMetaCampaign> {
    const { data, error } = await this.supabase
      .from('meta_campaigns')
      .update({ status })
      .eq('id', id)
      .eq('user_id', userId)
      .select()
      .single();

    if (error) this.throwFriendlyWriteError(error);
    return data;
  }

  async getMetaCampaignsByCustomer(
    userId: string,
    customerId: string,
  ): Promise<IMetaCampaign[]> {
    const { data, error } = await this.supabase
      .from('meta_campaigns')
      .select(
        `
        *,
        users:user_id (
          id,
          first_name,
          last_name,
          email,
          avatar_url
        ),
        pipelines:pipeline_id (
          id,
          name
        ),
        stages:stage_id (
          id,
          name
        )
      `,
      )
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data;
  }

  async getMetaCampaignsByPipeline(
    userId: string,
    pipelineId: string,
  ): Promise<IMetaCampaign[]> {
    const { data, error } = await this.supabase
      .from('meta_campaigns')
      .select(
        `
        *,
        users:user_id (
          id,
          first_name,
          last_name,
          email,
          avatar_url
        ),
        stages:stage_id (
          id,
          name
        )
      `,
      )
      .eq('user_id', userId)
      .eq('pipeline_id', pipelineId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data;
  }
}
