// src/meta-graph/meta-graph.service.ts
import { Injectable, Logger, HttpException, HttpStatus } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import { AxiosResponse } from 'axios';
import { SupabaseClient, createClient } from '@supabase/supabase-js';

import {
  MetaCampaign,
  MetaAd,
  MetaLead,
  MetaAdAccount,
  MetaGraphResponse,
  MetaGraphError,
} from './types/meta-graph.types';

@Injectable()
export class MetaGraphService {
  private readonly logger = new Logger(MetaGraphService.name);
  private readonly supabase: SupabaseClient;

  // Meta Graph/Marketing API version.
  // Default to v24.0 to avoid upcoming deprecations of older versions.
  private readonly apiVersion: string;
  private readonly baseURL: string;

  // Keep access token mutable so we can support future refresh/rotation logic
  private accessToken: string;

  private readonly fieldMappings = {
    email: [
      'email',
      'e-mail',
      'e-mail-adresse',
      'email_address',
      'e_mail',
      'mail',
      'electronic_mail',
    ],
    phone: [
      'phone',
      'phone_number',
      'telefonnummer',
      'telefon',
      'mobile',
      'handy',
      'tel',
      'telephone',
    ],
    full_name: [
      'full_name',
      'name',
      'vollständiger_name',
      'vollstaendiger_name',
      'complete_name',
      'full_name_field',
      'customer_name',
      'user_name',
    ],
    first_name: ['first_name', 'vorname', 'given_name'],
    last_name: ['last_name', 'nachname', 'surname', 'family_name'],
    company: [
      'company',
      'company_name',
      'firmenname',
      'firmennamen:',
      'firmennamen',
      'unternehmen',
      'business_name',
      'name_des_unternehmens',
    ],
  };

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
  ) {
    this.accessToken =
      this.configService.get<string>('META_ACCESS_TOKEN') || '';
    if (!this.accessToken) {
      throw new Error(
        'META_ACCESS_TOKEN is not configured in environment variables',
      );
    }

    const configuredVersion =
      this.configService.get<string>('META_GRAPH_API_VERSION') || 'v24.0';
    // Accept either "24.0" or "v24.0".
    this.apiVersion = configuredVersion.startsWith('v')
      ? configuredVersion
      : `v${configuredVersion}`;
    this.baseURL = `https://graph.facebook.com/${this.apiVersion}`;

    const supabaseUrl = this.configService.get<string>('SUPABASE_URL');
    const supabaseServiceKey = this.configService.get<string>('SUPABASE_SECRET');

    if (!supabaseUrl || !supabaseServiceKey) {
      throw new Error(
        'SUPABASE_URL and SUPABASE_SECRET are required for Meta cache fallback',
      );
    }

    this.supabase = createClient(supabaseUrl, supabaseServiceKey);
  }

  /**
   * Returns the access token used for Meta Graph API calls.
   * Centralized here to make it easy to extend with refresh/rotation logic later.
   */
  private getAccessToken(): string {
    if (!this.accessToken) {
      throw new Error(
        'META_ACCESS_TOKEN is not configured in environment variables',
      );
    }

    return this.accessToken;
  }

  private async makeRequest<T>(
    endpoint: string,
    params: Record<string, any> = {},
  ): Promise<T> {
    try {
      const url = `${this.baseURL}${endpoint}`;
      const response: AxiosResponse<T> = await firstValueFrom(
        this.httpService.get(url, {
          params: {
            access_token: this.getAccessToken(),
            ...params,
          },
        }),
      );
      return response.data;
    } catch (error: any) {
      this.logger.error(
        'Meta Graph API request failed',
        error?.response?.data || error?.message || error,
      );

      if (error?.response?.data?.error) {
        const metaError: MetaGraphError = error.response.data;

        // Token/authorization issues from Meta are reported with code 190.
        // Surface them as 401 so the frontend can clearly inform the user
        // that the Meta access token must be renewed.
        if (metaError.error.code === 190) {
          throw new HttpException(
            'Meta access token is invalid or has expired. Please update the Meta access token in the system configuration.',
            HttpStatus.UNAUTHORIZED,
          );
        }

        throw new HttpException(
          `Meta API Error: ${metaError.error.message}`,
          HttpStatus.BAD_REQUEST,
        );
      }

      throw new HttpException(
        'Failed to fetch data from Meta Graph API',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  private async saveAdAccountCache(account: MetaAdAccount): Promise<void> {
    const accountId = String(account?.id || '').trim();
    if (!accountId) return;

    const { error } = await this.supabase.from('meta_ad_account_cache').upsert(
      {
        account_id: accountId,
        account_payload: account,
        updated_at: new Date().toISOString(),
      },
      {
        onConflict: 'account_id',
      },
    );

    if (error) {
      this.logger.warn(
        `Failed to cache ad account ${accountId}: ${error.message}`,
      );
    }
  }

  private async saveCampaignCache(campaign: MetaCampaign): Promise<void> {
    const campaignId = String(campaign?.id || '').trim();
    if (!campaignId) return;

    const accountId = String(campaign?.account_id || '').trim() || null;
    const { error } = await this.supabase.from('meta_campaign_cache').upsert(
      {
        campaign_id: campaignId,
        account_id: accountId,
        campaign_payload: campaign,
        updated_at: new Date().toISOString(),
      },
      {
        onConflict: 'campaign_id',
      },
    );

    if (error) {
      this.logger.warn(
        `Failed to cache campaign ${campaignId}: ${error.message}`,
      );
    }
  }

  private async saveCampaignsCache(campaigns: MetaCampaign[]): Promise<void> {
    const rows = campaigns
      .filter((campaign) => String(campaign?.id || '').trim().length > 0)
      .map((campaign) => ({
        campaign_id: String(campaign.id).trim(),
        account_id: String(campaign?.account_id || '').trim() || null,
        campaign_payload: campaign,
        updated_at: new Date().toISOString(),
      }));

    if (!rows.length) return;

    const { error } = await this.supabase.from('meta_campaign_cache').upsert(
      rows,
      {
        onConflict: 'campaign_id',
      },
    );

    if (error) {
      this.logger.warn(`Failed to cache campaigns: ${error.message}`);
    }
  }

  private async saveAccountCampaignsCache(
    adAccountId: string,
    campaigns: MetaCampaign[],
  ): Promise<void> {
    const accountId = String(adAccountId || '').trim();
    if (!accountId) return;

    const { error } = await this.supabase.from('meta_ad_account_cache').upsert(
      {
        account_id: accountId,
        campaigns_payload: campaigns,
        updated_at: new Date().toISOString(),
      },
      {
        onConflict: 'account_id',
      },
    );

    if (error) {
      this.logger.warn(
        `Failed to cache campaigns for account ${accountId}: ${error.message}`,
      );
    }
  }

  private async getCachedAdAccount(
    adAccountId: string,
  ): Promise<MetaAdAccount | null> {
    const accountId = String(adAccountId || '').trim();
    if (!accountId) return null;

    const { data, error } = await this.supabase
      .from('meta_ad_account_cache')
      .select('account_payload')
      .eq('account_id', accountId)
      .maybeSingle();

    if (error) {
      this.logger.warn(
        `Failed reading cached account ${accountId}: ${error.message}`,
      );
      return null;
    }

    const payload = data?.account_payload;
    if (!payload || typeof payload !== 'object') return null;

    return payload as MetaAdAccount;
  }

  private async getCachedCampaign(
    campaignId: string,
  ): Promise<MetaCampaign | null> {
    const id = String(campaignId || '').trim();
    if (!id) return null;

    const { data, error } = await this.supabase
      .from('meta_campaign_cache')
      .select('campaign_payload')
      .eq('campaign_id', id)
      .maybeSingle();

    if (error) {
      this.logger.warn(`Failed reading cached campaign ${id}: ${error.message}`);
      return null;
    }

    const payload = data?.campaign_payload;
    if (!payload || typeof payload !== 'object') return null;

    return payload as MetaCampaign;
  }

  private async getCachedAccountCampaigns(
    adAccountId: string,
  ): Promise<MetaCampaign[] | null> {
    const accountId = String(adAccountId || '').trim();
    if (!accountId) return null;

    const { data, error } = await this.supabase
      .from('meta_ad_account_cache')
      .select('campaigns_payload')
      .eq('account_id', accountId)
      .maybeSingle();

    if (error) {
      this.logger.warn(
        `Failed reading cached account campaigns for ${accountId}: ${error.message}`,
      );
      return null;
    }

    const payload = data?.campaigns_payload;
    return Array.isArray(payload) ? (payload as MetaCampaign[]) : null;
  }

  // Get all ad accounts
  async getAdAccounts(): Promise<MetaAdAccount[]> {
    this.logger.log('Fetching all ad accounts from Meta Graph API');
    try {
      let allAccounts: MetaAdAccount[] = [];
      let url: string | null = '/me/adaccounts';
      const fields =
        'id,name,account_status,currency,timezone_name,business{id,name}';

      while (url) {
        const response = await this.makeRequest<
          MetaGraphResponse<MetaAdAccount>
        >(url, {
          fields,
          limit: 100, // Max per request
        });

        allAccounts.push(...response.data);
        url = response.paging?.next || null; // Move to next page if exists
      }

      await Promise.all(
        allAccounts.map((account) => this.saveAdAccountCache(account)),
      );

      return allAccounts;
    } catch (error) {
      const { data, error: cacheError } = await this.supabase
        .from('meta_ad_account_cache')
        .select('account_payload')
        .order('updated_at', { ascending: false });

      if (cacheError) {
        this.logger.warn(
          `Failed reading cached ad accounts: ${cacheError.message}`,
        );
        throw error;
      }

      const cachedAccounts = (data || [])
        .map((row: any) => row?.account_payload)
        .filter(
          (payload: any) => payload && typeof payload === 'object',
        ) as MetaAdAccount[];

      if (cachedAccounts.length > 0) {
        this.logger.warn(
          'Using cached ad accounts because live Meta request failed',
        );
        return cachedAccounts;
      }

      throw error;
    }
  }

  async getAdAccountById(adAccountId: string): Promise<MetaAdAccount> {
    this.logger.log(`Fetching ad account details: ${adAccountId}`);
    const baseFields =
      'id,name,account_status,currency,timezone_name,business{id,name},funding_source';
    const fieldsWithFundingDetails = `${baseFields},funding_source_details`;

    // funding_source_details contains payment method-like info (e.g. masked card/bank).
    // Some ad accounts may reject this field; we retry without it so account data
    // still loads for advisor-specific edge cases.
    let lastError: any = null;
    // If Meta doesn't return it (permissions), frontend will show empty state.
    try {
      const account = await this.makeRequest<MetaAdAccount>(`/${adAccountId}`, {
        fields: fieldsWithFundingDetails,
      });
      await this.saveAdAccountCache(account);
      return account;
    } catch (error) {
      lastError = error;

      this.logger.warn(
        `Detailed funding_source_details request failed for ${adAccountId}; retrying without funding_source_details`,
      );

      try {
        const account = await this.makeRequest<MetaAdAccount>(`/${adAccountId}`, {
          fields: baseFields,
        });
        await this.saveAdAccountCache(account);
        return account;
      } catch (retryError) {
        lastError = retryError;
      }
      const cached = await this.getCachedAdAccount(adAccountId);
      if (cached) {
        this.logger.warn(
          `Using cached ad account ${adAccountId} because live Meta request failed`,
        );
        return cached;
      }
      throw (
        lastError ||
        new HttpException(
          'Failed to fetch ad account details',
          HttpStatus.INTERNAL_SERVER_ERROR,
        )
      );
    }
  }

  async getCampaignById(campaignId: string): Promise<MetaCampaign> {
    this.logger.log(`Fetching campaign details: ${campaignId}`);
    try {
      const campaign = await this.makeRequest<MetaCampaign>(`/${campaignId}`, {
        fields:
          'id,name,status,objective,created_time,updated_time,account_id,daily_budget,lifetime_budget,budget_remaining,start_time,stop_time',
      });
      await this.saveCampaignCache(campaign);
      return campaign;
    } catch (error) {
      const cached = await this.getCachedCampaign(campaignId);
      if (cached) {
        this.logger.warn(
          `Using cached campaign ${campaignId} because live Meta request failed`,
        );
        return cached;
      }

      throw error;
    }
  }

  // Get campaigns for a specific ad account
  async getCampaigns(
    adAccountId: string,
    limit: number = 25,
  ): Promise<MetaCampaign[]> {
    this.logger.log(`Fetching campaigns for ad account: ${adAccountId}`);
    try {
      const response = await this.makeRequest<MetaGraphResponse<MetaCampaign>>(
        `/${adAccountId}/campaigns`,
        {
          fields:
            'id,name,status,objective,created_time,updated_time,account_id,daily_budget,lifetime_budget,budget_remaining,start_time,stop_time',
          limit,
        },
      );

      const campaigns = response.data || [];
      await this.saveCampaignsCache(campaigns);
      await this.saveAccountCampaignsCache(adAccountId, campaigns);
      return campaigns;
    } catch (error) {
      const cached = await this.getCachedAccountCampaigns(adAccountId);
      if (cached && cached.length > 0) {
        this.logger.warn(
          `Using cached campaigns for account ${adAccountId} because live Meta request failed`,
        );
        return cached.slice(0, Math.max(1, Number(limit) || 25));
      }

      throw error;
    }
  }

  // Get ads for a specific campaign
  async getAds(campaignId: string, limit: number = 25): Promise<MetaAd[]> {
    this.logger.log(`Fetching ads for campaign: ${campaignId}`);

    const response = await this.makeRequest<MetaGraphResponse<MetaAd>>(
      `/${campaignId}/ads`,
      {
        fields:
          'id,name,status,created_time,updated_time,campaign_id,adset_id,creative{id,name,title,body,image_url,video_id}',
        limit,
      },
    );

    return response.data;
  }

  // Get leads for a specific ad account
  async getLeads(
    adAccountId: string,
    limit: number = 200,
  ): Promise<MetaLead[]> {
    this.logger.log(`Fetching leads for ad account: ${adAccountId}`);

    const response = await this.makeRequest<MetaGraphResponse<MetaLead>>(
      `/${adAccountId}/leads`,
      {
        fields:
          'id,created_time,ad_id,adset_id,campaign_id,form_id,field_data,is_organic,platform',
        limit,
      },
    );

    return response.data.map((lead) => ({
      ...lead,
      field_data: this.normalizeFieldData(lead.field_data),
    }));
  }

  // Get leads for a specific form
  async getLeadsByForm(
    formId: string,
    limit: number = 200,
  ): Promise<MetaLead[]> {
    this.logger.log(`Fetching leads for form: ${formId}`);

    const response = await this.makeRequest<MetaGraphResponse<MetaLead>>(
      `/${formId}/leads`,
      {
        fields:
          'id,created_time,ad_id,adset_id,campaign_id,form_id,field_data,is_organic,platform',
        limit,
      },
    );

    const normalizedLeads = response.data.map((lead) => {
      const originalFieldData = lead.field_data;
      const normalizedFieldData = this.normalizeFieldData(lead.field_data);
      
      // Log first lead for debugging
      if (response.data.indexOf(lead) === 0) {
        this.logger.debug('Original field_data:', JSON.stringify(originalFieldData));
        this.logger.debug('Normalized field_data:', JSON.stringify(normalizedFieldData));
      }
      
      return {
        ...lead,
        field_data: normalizedFieldData,
      };
    });

    return normalizedLeads;
  }

  private normalizeFieldData(
    fieldData: Array<{ name: string; values: string[] }>,
  ): Array<{ name: string; values: string[] }> {
    let normalized: Array<{ name: string; values: string[] }> = [];
    let hasFullName = false;
    let firstName = '';
    let lastName = '';

    fieldData.forEach((field) => {
      const lowerName = field.name.toLowerCase().trim();
      const value = field.values?.[0] || '';

      if (this.fieldMappings.email.includes(lowerName)) {
        normalized.push({ name: 'email', values: [value] });
        return;
      }

      if (this.fieldMappings.phone.includes(lowerName)) {
        normalized.push({ name: 'phone_number', values: [value] });
        return;
      }

      if (this.fieldMappings.full_name.includes(lowerName)) {
        normalized.push({ name: 'full_name', values: [value] });
        hasFullName = true;
        return;
      }

      if (this.fieldMappings.first_name.includes(lowerName)) {
        firstName = value;
        normalized.push({ name: 'first_name', values: [value] });
        return;
      }

      if (this.fieldMappings.last_name.includes(lowerName)) {
        lastName = value;
        normalized.push({ name: 'last_name', values: [value] });
        return;
      }

      if (this.fieldMappings.company.includes(lowerName)) {
        normalized.push({ name: 'company', values: [value] });
        return;
      }

      // Keep other fields unchanged
      normalized.push({ name: field.name, values: field.values });
    });

    // If full_name doesn't exist but we have first_name and/or last_name, construct it
    if (!hasFullName && (firstName || lastName)) {
      const fullName = `${firstName} ${lastName}`.trim();
      if (fullName) {
        normalized.push({ name: 'full_name', values: [fullName] });
      }
    }

    return normalized;
  }

  // Get campaign insights (performance data)
  async getCampaignInsights(
    campaignId: string,
    dateRange?: { since: string; until: string },
  ) {
    this.logger.log(`Fetching insights for campaign: ${campaignId}`);

    const params: Record<string, any> = {
      fields:
        'impressions,clicks,spend,reach,frequency,ctr,cpm,cpp,cost_per_result,results',
      level: 'campaign',
    };

    if (dateRange) {
      params.time_range = `{"since":"${dateRange.since}","until":"${dateRange.until}"}`;
    }

    const response = await this.makeRequest<MetaGraphResponse<any>>(
      `/${campaignId}/insights`,
      params,
    );

    return response.data;
  }

  // Get ad insights
  async getAdInsights(
    adId: string,
    dateRange?: { since: string; until: string },
  ) {
    this.logger.log(`Fetching insights for ad: ${adId}`);

    const params: Record<string, any> = {
      fields:
        'impressions,clicks,spend,reach,frequency,ctr,cpm,cpp,cost_per_result,results',
      level: 'ad',
    };

    if (dateRange) {
      params.time_range = `{"since":"${dateRange.since}","until":"${dateRange.until}"}`;
    }

    const response = await this.makeRequest<MetaGraphResponse<any>>(
      `/${adId}/insights`,
      params,
    );

    return response.data;
  }

  // Get all campaigns with pagination
  async getAllCampaigns(adAccountId: string): Promise<MetaCampaign[]> {
    this.logger.log(`Fetching all campaigns for ad account: ${adAccountId}`);
    try {
      let allCampaigns: MetaCampaign[] = [];
      let after: string | undefined;

      do {
        const response = await this.makeRequest<MetaGraphResponse<MetaCampaign>>(
          `/${adAccountId}/campaigns`,
          {
            fields:
              'id,name,status,objective,created_time,updated_time,account_id,daily_budget,lifetime_budget,budget_remaining,start_time,stop_time',
            limit: 100,
            ...(after ? { after } : {}),
          },
        );

        allCampaigns = allCampaigns.concat(response.data || []);

        const nextUrl = response.paging?.next;
        if (!nextUrl) {
          after = undefined;
        } else {
          try {
            after = new URL(nextUrl).searchParams.get('after') || undefined;
          } catch {
            after = undefined;
          }
        }
      } while (after);

      await this.saveCampaignsCache(allCampaigns);
      await this.saveAccountCampaignsCache(adAccountId, allCampaigns);
      return allCampaigns;
    } catch (error) {
      const cached = await this.getCachedAccountCampaigns(adAccountId);
      if (cached && cached.length > 0) {
        this.logger.warn(
          `Using cached all-campaigns for account ${adAccountId} because live Meta request failed`,
        );
        return cached;
      }

      throw error;
    }
  }
}
