/* eslint-disable @typescript-eslint/no-explicit-any */
import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import api from '@/redux/api/axiosConfig';

export type TeamProFormStep = {
  id: string;
  title: string;
  components: any[];
};

export type TeamProForm = {
  id: string;
  ceo_id: string;
  company_id: string;
  name: string;
  description?: string | null;
  steps: TeamProFormStep[];
  settings?: Record<string, any> | null;
  is_standard?: boolean;
  created_at?: string;
  updated_at?: string;
};

export type TeamProSurvey = {
  id: string;
  form_id: string;
  company_id: string;
  created_by: string;
  month: string;
  token: string;
  status: 'active' | 'closed';
  submissions_count: number;
  average_rating: number;
  created_at?: string;
  updated_at?: string;
  ceo_forms?: { id: string; name: string } | null;
  ceo_companies?: { id: string; name: string } | null;
};

export type TeamProSurveyResult = {
  id: string;
  survey_id: string;
  employee_id: string | null;
  responses: Record<string, any>;
  rating: number;
  submitted_at: string;
  users?: {
    id: string;
    first_name: string | null;
    last_name: string | null;
    email: string | null;
    lead_email: string | null;
  } | null;
};

export const fetchTeamProForms = createAsyncThunk<TeamProForm[], { companyId?: string }>(
  'teampro/fetchForms',
  async ({ companyId }, { rejectWithValue }) => {
    try {
      const res = await api.get('/teampro/forms', { params: companyId ? { companyId } : {} });
      return Array.isArray(res.data) ? (res.data as TeamProForm[]) : [];
    } catch (e: any) {
      return rejectWithValue(e?.response?.data?.message || 'Failed to fetch forms');
    }
  },
);

export const createTeamProForm = createAsyncThunk<TeamProForm, any>(
  'teampro/createForm',
  async (payload, { rejectWithValue }) => {
    try {
      const res = await api.post('/teampro/forms', payload);
      return res.data as TeamProForm;
    } catch (e: any) {
      return rejectWithValue(e?.response?.data?.message || 'Failed to create form');
    }
  },
);

export const updateTeamProForm = createAsyncThunk<TeamProForm, { id: string; data: any }>(
  'teampro/updateForm',
  async ({ id, data }, { rejectWithValue }) => {
    try {
      const res = await api.put(`/teampro/forms/${id}`, data);
      return res.data as TeamProForm;
    } catch (e: any) {
      return rejectWithValue(e?.response?.data?.message || 'Failed to update form');
    }
  },
);

export const deleteTeamProForm = createAsyncThunk<{ id: string }, { id: string }>(
  'teampro/deleteForm',
  async ({ id }, { rejectWithValue }) => {
    try {
      await api.delete(`/teampro/forms/${id}`);
      return { id };
    } catch (e: any) {
      return rejectWithValue(e?.response?.data?.message || 'Failed to delete form');
    }
  },
);

export const fetchTeamProSurveys = createAsyncThunk<TeamProSurvey[], { companyId?: string }>(
  'teampro/fetchSurveys',
  async ({ companyId }, { rejectWithValue }) => {
    try {
      const res = await api.get('/teampro/surveys', { params: companyId ? { companyId } : {} });
      return Array.isArray(res.data) ? (res.data as TeamProSurvey[]) : [];
    } catch (e: any) {
      return rejectWithValue(e?.response?.data?.message || 'Failed to fetch surveys');
    }
  },
);

export const createTeamProSurvey = createAsyncThunk<TeamProSurvey, any>(
  'teampro/createSurvey',
  async (payload, { rejectWithValue }) => {
    try {
      const res = await api.post('/teampro/surveys', payload);
      return res.data as TeamProSurvey;
    } catch (e: any) {
      return rejectWithValue(e?.response?.data?.message || 'Failed to create survey');
    }
  },
);

export const deleteTeamProSurvey = createAsyncThunk<{ id: string }, { id: string }>(
  'teampro/deleteSurvey',
  async ({ id }, { rejectWithValue }) => {
    try {
      await api.delete(`/teampro/surveys/${id}`);
      return { id };
    } catch (e: any) {
      return rejectWithValue(e?.response?.data?.message || 'Failed to delete survey');
    }
  },
);

export const activateTeamProFormForCurrentMonth = createAsyncThunk<
  TeamProSurvey,
  { companyId: string; formId: string }
>('teampro/activateFormForCurrentMonth', async ({ companyId, formId }, { rejectWithValue }) => {
  try {
    const res = await api.post(`/teampro/surveys/activate-form`, {
      company_id: companyId,
      form_id: formId,
    });
    // backend returns { message, survey }
    return (res.data?.survey || res.data) as TeamProSurvey;
  } catch (e: any) {
    return rejectWithValue(e?.response?.data?.message || 'Failed to activate form');
  }
});

export const fetchTeamProSurveyResults = createAsyncThunk<
  { survey: TeamProSurvey; results: TeamProSurveyResult[] },
  { surveyId: string }
>('teampro/fetchSurveyResults', async ({ surveyId }, { rejectWithValue }) => {
  try {
    const res = await api.get(`/teampro/surveys/${surveyId}/results`);
    return res.data;
  } catch (e: any) {
    return rejectWithValue(e?.response?.data?.message || 'Failed to fetch results');
  }
});

type TeamProState = {
  forms: TeamProForm[];
  surveys: TeamProSurvey[];
  selectedFormId: string | null;
  resultsModal: { open: boolean; surveyId: string | null };
  results: { survey: TeamProSurvey | null; rows: TeamProSurveyResult[] };
  loading: {
    forms: boolean;
    surveys: boolean;
    createForm: boolean;
    saveForm: boolean;
    createSurvey: boolean;
    activateForm: boolean;
    results: boolean;
  };
  error: string | null;
};

const initialState: TeamProState = {
  forms: [],
  surveys: [],
  selectedFormId: null,
  resultsModal: { open: false, surveyId: null },
  results: { survey: null, rows: [] },
  loading: {
    forms: false,
    surveys: false,
    createForm: false,
    saveForm: false,
    createSurvey: false,
    activateForm: false,
    results: false,
  },
  error: null,
};

const teamproSlice = createSlice({
  name: 'teampro',
  initialState,
  reducers: {
    clearTeamProError(state) {
      state.error = null;
    },
    setSelectedFormId(state, action) {
      state.selectedFormId = action.payload;
    },
    openResultsModal(state, action) {
      state.resultsModal = { open: true, surveyId: action.payload };
    },
    closeResultsModal(state) {
      state.resultsModal = { open: false, surveyId: null };
      state.results = { survey: null, rows: [] };
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchTeamProForms.pending, (state) => {
        state.loading.forms = true;
        state.error = null;
      })
      .addCase(fetchTeamProForms.fulfilled, (state, action) => {
        state.loading.forms = false;
        state.forms = action.payload;
        if (!state.selectedFormId && action.payload.length > 0) {
          state.selectedFormId = action.payload[0].id;
        }
      })
      .addCase(fetchTeamProForms.rejected, (state, action) => {
        state.loading.forms = false;
        state.error = (action.payload as string) || 'Failed to fetch forms';
      })

      .addCase(createTeamProForm.pending, (state) => {
        state.loading.createForm = true;
        state.error = null;
      })
      .addCase(createTeamProForm.fulfilled, (state, action) => {
        state.loading.createForm = false;
        state.forms = [action.payload, ...state.forms];
        state.selectedFormId = action.payload.id;
      })
      .addCase(createTeamProForm.rejected, (state, action) => {
        state.loading.createForm = false;
        state.error = (action.payload as string) || 'Failed to create form';
      })

      .addCase(updateTeamProForm.pending, (state) => {
        state.loading.saveForm = true;
        state.error = null;
      })
      .addCase(updateTeamProForm.fulfilled, (state, action) => {
        state.loading.saveForm = false;
        const idx = state.forms.findIndex((f) => f.id === action.payload.id);
        if (idx !== -1) state.forms[idx] = action.payload;
      })
      .addCase(updateTeamProForm.rejected, (state, action) => {
        state.loading.saveForm = false;
        state.error = (action.payload as string) || 'Failed to update form';
      })

      .addCase(deleteTeamProForm.fulfilled, (state, action) => {
        state.forms = state.forms.filter((f) => f.id !== action.payload.id);
        if (state.selectedFormId === action.payload.id) {
          state.selectedFormId = state.forms[0]?.id || null;
        }
      })

      .addCase(fetchTeamProSurveys.pending, (state) => {
        state.loading.surveys = true;
        state.error = null;
      })
      .addCase(fetchTeamProSurveys.fulfilled, (state, action) => {
        state.loading.surveys = false;
        state.surveys = action.payload;
      })
      .addCase(fetchTeamProSurveys.rejected, (state, action) => {
        state.loading.surveys = false;
        state.error = (action.payload as string) || 'Failed to fetch surveys';
      })

      .addCase(createTeamProSurvey.pending, (state) => {
        state.loading.createSurvey = true;
        state.error = null;
      })
      .addCase(createTeamProSurvey.fulfilled, (state, action) => {
        state.loading.createSurvey = false;
        state.surveys = [action.payload, ...state.surveys];
      })
      .addCase(createTeamProSurvey.rejected, (state, action) => {
        state.loading.createSurvey = false;
        state.error = (action.payload as string) || 'Failed to create survey';
      })

      .addCase(deleteTeamProSurvey.fulfilled, (state, action) => {
        state.surveys = state.surveys.filter((s) => s.id !== action.payload.id);
      })

      .addCase(activateTeamProFormForCurrentMonth.pending, (state) => {
        state.loading.activateForm = true;
        state.error = null;
      })
      .addCase(activateTeamProFormForCurrentMonth.fulfilled, (state, action) => {
        state.loading.activateForm = false;
        const idx = state.surveys.findIndex((s) => s.id === action.payload.id);
        if (idx !== -1) state.surveys[idx] = { ...state.surveys[idx], ...action.payload };
        else state.surveys = [action.payload, ...state.surveys];
      })
      .addCase(activateTeamProFormForCurrentMonth.rejected, (state, action) => {
        state.loading.activateForm = false;
        state.error = (action.payload as string) || 'Failed to activate form';
      })

      .addCase(fetchTeamProSurveyResults.pending, (state) => {
        state.loading.results = true;
        state.error = null;
      })
      .addCase(fetchTeamProSurveyResults.fulfilled, (state, action) => {
        state.loading.results = false;
        state.results = { survey: action.payload.survey, rows: action.payload.results };
      })
      .addCase(fetchTeamProSurveyResults.rejected, (state, action) => {
        state.loading.results = false;
        state.error = (action.payload as string) || 'Failed to fetch results';
      });
  },
});

export const { clearTeamProError, setSelectedFormId, openResultsModal, closeResultsModal } =
  teamproSlice.actions;

export default teamproSlice.reducer;
