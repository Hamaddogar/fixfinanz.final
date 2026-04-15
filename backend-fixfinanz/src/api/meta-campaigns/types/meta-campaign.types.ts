export interface IMetaCampaign {
  id: string;
  user_id: string;
  name: string;
  customer_id: string;
  pipeline_id: string;
  stage_id: string;
  account_id?: string;
  account_name?: string;
  ads_id?: string;
  /**
   * Lead type for this Meta campaign.
   * - "normal": regular leads (default)
   * - "ceo": CEO-specific leads
   * - "advisor": advisor recruitment leads
   */
  type?: 'normal' | 'ceo' | 'advisor';
  status: 'active' | 'inactive' | 'paused' | 'completed' | 'draft';
  created_at: string;
  updated_at: string;
}

export interface IMetaCampaignWithRelations extends IMetaCampaign {
  users?: {
    id: string;
    first_name: string;
    last_name: string;
    email: string;
  };
  customers?: {
    id: string;
    name: string;
    email: string;
  };
  pipelines?: {
    id: string;
    name: string;
  };
  stages?: {
    id: string;
    name: string;
  };
}

export interface IMetaCampaignInsights {
  impressions: number;
  clicks: number;
  spend: number;
  reach: number;
  frequency: number;
  ctr: number;
  cpm: number;
  cpp: number;
  cost_per_result: number;
  results: number;
}

export interface IMetaCampaignSync {
  user_id: string;
  customer_id: string;
  pipeline_id: string;
  stage_id: string;
  meta_campaign_id: string;
  account_id: string;
}
