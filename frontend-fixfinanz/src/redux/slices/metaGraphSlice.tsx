import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import api from '../api/axiosConfig';
import axios from 'axios';
// Types
interface Business {
  id: string;
  name: string;
}

export interface Account {
  id: string;
  name: string;
  account_status: number;
  currency: string;
  timezone_name: string;
  business?: Business;
}

export interface Campaign {
  id: string;
  name: string;
  status: string;
  objective: string;
  created_time: string;
  updated_time: string;
  start_time?: string;
  stop_time?: string;
  budget_rebalance_flag?: boolean;
  daily_budget?: number;
  lifetime_budget?: number;
  account_id: string;
}

export interface Ad {
  id: string;
  name: string;
  status: string;
  created_time: string;
  updated_time: string;
  campaign_id: string;
  adset_id?: string;
  creative?: {
    id: string;
    name: string;
    title?: string;
    body?: string;
    image_url?: string;
  };
}

export interface Lead {
  platform?: string;
  id: string;
  created_time: string;
  form_id: string;
  field_data: Array<{
    name: string;
    values: string[];
  }>;
}

interface CampaignState {
  accounts: Account[];
  account: Account | null;
  campaigns: Campaign[];
  campaign: Campaign | null;
  ads: Ad[];
  ad: Ad | null;
  leads: Lead[];
  lead: Lead | null;
  isLoading: boolean;
  error: string | null;
  loading: {
    accounts: boolean;
    campaigns: boolean;
    ads: boolean;
    leads: boolean;
  };
}

const getAxiosErrorMessage = (error: unknown, fallbackMessage: string): string => {
  if (axios.isAxiosError(error)) {
    // Prefer server-provided message when available (e.g. Meta token expired)
    const serverMessage = (error.response?.data as any)?.message;
    if (serverMessage && typeof serverMessage === 'string') {
      return serverMessage;
    }
    return error.message || fallbackMessage;
  }

  if (error instanceof Error) {
    return error.message || fallbackMessage;
  }

  if (typeof error === 'string') {
    return error;
  }

  return fallbackMessage;
};

const initialState: CampaignState = {
  accounts: [],
  account: null,
  campaigns: [],
  campaign: null,
  ads: [],
  ad: null,
  leads: [],
  lead: null,
  isLoading: false,
  error: null,
   loading: {
    accounts: false,
    campaigns: false,
    ads: false,
    leads: false,
  }
};

// Async thunk for fetching all accounts
export const fetchAccounts = createAsyncThunk(
  'metaGraph/fetchAccounts',
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.get('/meta-graph/accounts');
      return response.data;
    } catch (error: unknown) {
      return rejectWithValue(
        getAxiosErrorMessage(error, 'Failed to fetch accounts'),
      );
    }
  }
);

// Fetch account by ID
export const fetchAccountById = createAsyncThunk(
  'metaGraph/fetchAccountById',
  async (id: string, { rejectWithValue }) => {
    try {
      const response = await api.get(`/meta-graph/accounts/${id}`);
      return response.data;
    } catch (error: unknown) {
      return rejectWithValue(
        getAxiosErrorMessage(error, 'Failed to fetch account'),
      );
    }
  }
);

// Fetch campaigns by account ID
export const fetchCampaigns = createAsyncThunk(
  'metaGraph/fetchCampaigns',
  async (accountId: string, { rejectWithValue }) => {
    try {
      const response = await api.get(
        `/meta-graph/accounts/${accountId}/campaigns`,
      );
      return response.data;
    } catch (error: unknown) {
      return rejectWithValue(
        getAxiosErrorMessage(error, 'Failed to fetch campaigns'),
      );
    }
  }
);

// Fetch campaign by ID
export const fetchCampaignById = createAsyncThunk(
  'metaGraph/fetchCampaignById',
  async (id: string, { rejectWithValue }) => {
    try {
      const response = await api.get(`/meta-graph/campaigns/${id}`);
      return response.data;
    } catch (error: unknown) {
      return rejectWithValue(
        getAxiosErrorMessage(error, 'Failed to fetch campaign'),
      );
    }
  }
);

// Fetch ads by campaign ID
export const fetchAds = createAsyncThunk(
  'metaGraph/fetchAds',
  async (campaignId: string, { rejectWithValue }) => {
    try {
      const response = await api.get(
        `/meta-graph/campaigns/${campaignId}/ads`,
      );
      return response.data;
    } catch (error: unknown) {
      return rejectWithValue(
        getAxiosErrorMessage(error, 'Failed to fetch ads'),
      );
    }
  }
);

// Fetch ad by ID
export const fetchAdById = createAsyncThunk(
  'metaGraph/fetchAdById',
  async (id: string, { rejectWithValue }) => {
    try {
      const response = await api.get(`/meta-graph/ads/${id}`);
      return response.data;
    } catch (error: unknown) {
      return rejectWithValue(
        getAxiosErrorMessage(error, 'Failed to fetch ad'),
      );
    }
  }
);

// Fetch leads by form ID
export const fetchLeads = createAsyncThunk(
  'metaGraph/fetchLeads',
  async (formId: string, { rejectWithValue }) => {
    try {
      const response = await api.get(`/meta-graph/forms/${formId}/leads`);
      return response.data;
    } catch (error: unknown) {
      return rejectWithValue(
        getAxiosErrorMessage(error, 'Failed to fetch leads'),
      );
    }
  }
);

// Fetch lead by ID
export const fetchLeadById = createAsyncThunk(
  'metaGraph/fetchLeadById',
  async (id: string, { rejectWithValue }) => {
    try {
      const response = await api.get(`/meta-graph/leads/${id}`);
      return response.data;
    } catch (error: unknown) {
      return rejectWithValue(
        getAxiosErrorMessage(error, 'Failed to fetch lead'),
      );
    }
  }
);

// Create campaign slice
const metaGraphSlice = createSlice({
  name: 'metaGraph',
  initialState,
  reducers: {
    clearAccountState: (state) => {
      state.account = null;
      state.error = null;
    },
    clearCampaignState: (state) => {
      state.campaign = null;
      state.campaigns = [];
      state.error = null;
    },
    clearAdState: (state) => {
      state.ad = null;
      state.ads = [];
      state.error = null;
    },
    clearLeadState: (state) => {
      state.lead = null;
      state.leads = [];
      state.error = null;
    },
    clearError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    const recalcIsLoading = (state: CampaignState) => {
      state.isLoading =
        state.loading.accounts ||
        state.loading.campaigns ||
        state.loading.ads ||
        state.loading.leads;
    };

    builder
      // Fetch all accounts cases
      .addCase(fetchAccounts.pending, (state) => {
        state.loading.accounts = true;
        recalcIsLoading(state);
        state.error = null;
      })
      .addCase(fetchAccounts.fulfilled, (state, action: PayloadAction<Account[]>) => {
        state.loading.accounts = false;
        recalcIsLoading(state);
        state.accounts = action.payload;
      })
      .addCase(fetchAccounts.rejected, (state, action) => {
        state.loading.accounts = false;
        recalcIsLoading(state);
        state.error = action.payload as string;
      })
      // Fetch account by ID cases
      .addCase(fetchAccountById.pending, (state) => {
        state.loading.accounts = true;
        recalcIsLoading(state);
        state.error = null;
      })
      .addCase(fetchAccountById.fulfilled, (state, action: PayloadAction<Account>) => {
        state.loading.accounts = false;
        recalcIsLoading(state);
        state.account = action.payload;
      })
      .addCase(fetchAccountById.rejected, (state, action) => {
        state.loading.accounts = false;
        recalcIsLoading(state);
        state.error = action.payload as string;
      })
      // Fetch campaigns cases
      .addCase(fetchCampaigns.pending, (state) => {
        state.loading.campaigns = true;
        recalcIsLoading(state);
        state.error = null;
      })
      .addCase(fetchCampaigns.fulfilled, (state, action: PayloadAction<Campaign[]>) => {
        state.loading.campaigns = false;
        recalcIsLoading(state);
        state.campaigns = action.payload;
      })
      .addCase(fetchCampaigns.rejected, (state, action) => {
        state.loading.campaigns = false;
        recalcIsLoading(state);
        state.error = action.payload as string;
      })
      // Fetch campaign by ID cases
      .addCase(fetchCampaignById.pending, (state) => {
        state.loading.campaigns = true;
        recalcIsLoading(state);
        state.error = null;
      })
      .addCase(fetchCampaignById.fulfilled, (state, action: PayloadAction<Campaign>) => {
        state.loading.campaigns = false;
        recalcIsLoading(state);
        state.campaign = action.payload;
      })
      .addCase(fetchCampaignById.rejected, (state, action) => {
        state.loading.campaigns = false;
        recalcIsLoading(state);
        state.error = action.payload as string;
      })
      // Fetch ads cases
      .addCase(fetchAds.pending, (state) => {
        state.loading.ads = true;
        recalcIsLoading(state);
        state.error = null;
      })
      .addCase(fetchAds.fulfilled, (state, action: PayloadAction<Ad[]>) => {
        state.loading.ads = false;
        recalcIsLoading(state);
        state.ads = action.payload;
      })
      .addCase(fetchAds.rejected, (state, action) => {
        state.loading.ads = false;
        recalcIsLoading(state);
        state.error = action.payload as string;
      })
      // Fetch ad by ID cases
      .addCase(fetchAdById.pending, (state) => {
        state.loading.ads = true;
        recalcIsLoading(state);
        state.error = null;
      })
      .addCase(fetchAdById.fulfilled, (state, action: PayloadAction<Ad>) => {
        state.loading.ads = false;
        recalcIsLoading(state);
        state.ad = action.payload;
      })
      .addCase(fetchAdById.rejected, (state, action) => {
        state.loading.ads = false;
        recalcIsLoading(state);
        state.error = action.payload as string;
      })
      // Fetch leads cases
      .addCase(fetchLeads.pending, (state) => {
        state.loading.leads = true;
        recalcIsLoading(state);
        state.error = null;
      })
      .addCase(fetchLeads.fulfilled, (state, action: PayloadAction<Lead[]>) => {
        state.loading.leads = false;
        recalcIsLoading(state);
        // Append new leads instead of replacing to handle multiple ad forms
        const existingIds = new Set(state.leads.map((lead) => lead.id));
        const newLeads = action.payload.filter((lead) => !existingIds.has(lead.id));
        state.leads = [...state.leads, ...newLeads];
      })
      .addCase(fetchLeads.rejected, (state, action) => {
        state.loading.leads = false;
        recalcIsLoading(state);
        state.error = action.payload as string;
      })
      // Fetch lead by ID cases
      .addCase(fetchLeadById.pending, (state) => {
        state.loading.leads = true;
        recalcIsLoading(state);
        state.error = null;
      })
      .addCase(fetchLeadById.fulfilled, (state, action: PayloadAction<Lead>) => {
        state.loading.leads = false;
        recalcIsLoading(state);
        state.lead = action.payload;
      })
      .addCase(fetchLeadById.rejected, (state, action) => {
        state.loading.leads = false;
        recalcIsLoading(state);
        state.error = action.payload as string;
      });
  },
});

export const { 
  clearAccountState, 
  clearCampaignState, 
  clearAdState, 
  clearLeadState, 
  clearError 
} = metaGraphSlice.actions;

export default metaGraphSlice.reducer;