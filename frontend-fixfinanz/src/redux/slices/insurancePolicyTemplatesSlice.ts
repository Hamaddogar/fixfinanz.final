import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import api from '../api/axiosConfig';
import axios from 'axios';
import type { ProfessionalGroup } from '@/utils/professionalGroups';

export interface InsurancePolicyTemplate {
  id: string;
  name: string;
  category_id: string;
  visible_role10: boolean;
  visible_role11: boolean;
  role11_groups: ProfessionalGroup[];
  created_by?: string | null;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
  categories?: {
    name: string;
  };
}

export interface CreateInsurancePolicyTemplateData {
  name: string;
  category_id: string;
  visible_role10: boolean;
  visible_role11: boolean;
  role11_groups?: ProfessionalGroup[];
}

interface InsurancePolicyTemplatesState {
  templates: InsurancePolicyTemplate[];
  isLoading: boolean;
  error: string | null;
}

const initialState: InsurancePolicyTemplatesState = {
  templates: [],
  isLoading: false,
  error: null,
};

export const fetchInsurancePolicyTemplates = createAsyncThunk(
  'insurancePolicyTemplates/fetchAll',
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.get('/insurance-policy-templates');
      return response.data as InsurancePolicyTemplate[];
    } catch (error: unknown) {
      if (axios.isAxiosError(error)) {
        const msg =
          (error.response?.data as any)?.message ||
          (error.response?.data as any)?.error ||
          error.message;
        return rejectWithValue(String(msg));
      }
      if (error instanceof Error) {
        return rejectWithValue(error.message);
      }
      return rejectWithValue('Failed to fetch templates');
    }
  },
);

export const createInsurancePolicyTemplate = createAsyncThunk(
  'insurancePolicyTemplates/create',
  async (
    { data }: { data: CreateInsurancePolicyTemplateData },
    { rejectWithValue },
  ) => {
    try {
      const response = await api.post('/insurance-policy-templates', data);
      return response.data as InsurancePolicyTemplate;
    } catch (error: unknown) {
      if (axios.isAxiosError(error)) {
        const msg =
          (error.response?.data as any)?.message ||
          (error.response?.data as any)?.error ||
          error.message;
        return rejectWithValue(String(msg));
      }
      if (error instanceof Error) {
        return rejectWithValue(error.message);
      }
      return rejectWithValue('Failed to create template');
    }
  },
);

export const updateInsurancePolicyTemplate = createAsyncThunk(
  'insurancePolicyTemplates/update',
  async (
    {
      id,
      data,
    }: { id: string; data: Partial<CreateInsurancePolicyTemplateData> },
    { rejectWithValue },
  ) => {
    try {
      const response = await api.patch(`/insurance-policy-templates/${id}`, data);
      return response.data as InsurancePolicyTemplate;
    } catch (error: unknown) {
      if (axios.isAxiosError(error)) {
        const msg =
          (error.response?.data as any)?.message ||
          (error.response?.data as any)?.error ||
          error.message;
        return rejectWithValue(String(msg));
      }
      if (error instanceof Error) {
        return rejectWithValue(error.message);
      }
      return rejectWithValue('Failed to update template');
    }
  },
);

export const deleteInsurancePolicyTemplate = createAsyncThunk(
  'insurancePolicyTemplates/delete',
  async ({ id }: { id: string }, { rejectWithValue }) => {
    try {
      await api.delete(`/insurance-policy-templates/${id}`);
      return id;
    } catch (error: unknown) {
      if (axios.isAxiosError(error)) {
        const msg =
          (error.response?.data as any)?.message ||
          (error.response?.data as any)?.error ||
          error.message;
        return rejectWithValue(String(msg));
      }
      if (error instanceof Error) {
        return rejectWithValue(error.message);
      }
      return rejectWithValue('Failed to delete template');
    }
  },
);

const insurancePolicyTemplatesSlice = createSlice({
  name: 'insurancePolicyTemplates',
  initialState,
  reducers: {
    clearTemplatesError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchInsurancePolicyTemplates.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(
        fetchInsurancePolicyTemplates.fulfilled,
        (state, action: PayloadAction<InsurancePolicyTemplate[]>) => {
          state.isLoading = false;
          state.templates = action.payload;
        },
      )
      .addCase(fetchInsurancePolicyTemplates.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })
      .addCase(createInsurancePolicyTemplate.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(
        createInsurancePolicyTemplate.fulfilled,
        (state, action: PayloadAction<InsurancePolicyTemplate>) => {
          state.isLoading = false;
          state.templates = [action.payload, ...state.templates];
        },
      )
      .addCase(createInsurancePolicyTemplate.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })
      .addCase(updateInsurancePolicyTemplate.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(
        updateInsurancePolicyTemplate.fulfilled,
        (state, action: PayloadAction<InsurancePolicyTemplate>) => {
          state.isLoading = false;
          const idx = state.templates.findIndex((t) => t.id === action.payload.id);
          if (idx !== -1) state.templates[idx] = action.payload;
        },
      )
      .addCase(updateInsurancePolicyTemplate.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })
      .addCase(deleteInsurancePolicyTemplate.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(
        deleteInsurancePolicyTemplate.fulfilled,
        (state, action: PayloadAction<string>) => {
          state.isLoading = false;
          state.templates = state.templates.filter((t) => t.id !== action.payload);
        },
      )
      .addCase(deleteInsurancePolicyTemplate.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      });
  },
});

export const { clearTemplatesError } = insurancePolicyTemplatesSlice.actions;
export default insurancePolicyTemplatesSlice.reducer;
