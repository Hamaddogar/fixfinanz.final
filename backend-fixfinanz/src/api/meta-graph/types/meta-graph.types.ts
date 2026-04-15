// src/meta-graph/types/meta-graph.types.ts
export interface MetaCampaign {
  id: string;
  name: string;
  status: string;
  objective: string;
  created_time: string;
  updated_time: string;
  account_id: string;
  daily_budget?: string;
  lifetime_budget?: string;
  budget_remaining?: string;
  start_time?: string;
  stop_time?: string;
}

export interface MetaAd {
  id: string;
  name: string;
  status: string;
  created_time: string;
  updated_time: string;
  campaign_id: string;
  adset_id: string;
  creative?: {
    id: string;
    name: string;
    title?: string;
    body?: string;
    image_url?: string;
    video_id?: string;
  };
}

export interface MetaLead {
  id: string;
  created_time: string;
  ad_id: string;
  adset_id: string;
  campaign_id: string;
  form_id: string;
  field_data: Array<{
    name: string;
    values: string[];
  }>;
  is_organic: boolean;
  platform: string;
}

export interface MetaAdAccount {
  id: string;
  name: string;
  account_status: number;
  currency: string;
  timezone_name: string;
  business?: {
    id: string;
    name: string;
  };
  funding_source?: string | number | null;
  // Payment method / funding source details (if returned by Meta permissions)
  funding_source_details?: any;
}

export interface MetaGraphResponse<T> {
  data: T[];
  paging?: {
    cursors: {
      before: string;
      after: string;
    };
    next?: string;
    previous?: string;
  };
}

export interface MetaGraphError {
  error: {
    message: string;
    type: string;
    code: number;
    error_subcode?: number;
    fbtrace_id: string;
  };
}
