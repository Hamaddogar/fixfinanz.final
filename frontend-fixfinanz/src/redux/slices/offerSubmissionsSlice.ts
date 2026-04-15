import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../api/axiosConfig';
import {
  IOfferSubmissionQuery,
  OfferSubmissionsState,
} from '@/types/OfferSubmission';

const initialState: OfferSubmissionsState = {
  submissions: [],
  pagination: { total: 0, page: 1, limit: 50, totalPages: 1 },
  loading: false,
  error: null,
  insuranceTemplates: [],
  templatesLoading: false,
  mySubmissions: [],
  myPagination: { total: 0, page: 1, limit: 50, totalPages: 1 },
};

export const fetchInsurancePolicyTemplates = createAsyncThunk(
  'offerSubmissions/fetchInsuranceTemplates',
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.get(
        '/offer-submissions/insurance-policy-templates',
      );
      return response.data;
    } catch (error: any) {
      return rejectWithValue(
        error.response?.data?.message || 'Failed to fetch insurance templates',
      );
    }
  },
);

export const createOfferSubmission = createAsyncThunk(
  'offerSubmissions/create',
  async (
    data: {
      targetGroup: string;
      occupationalGroup: string;
      insuranceTopic: string;
      problemDescription: string;
      solutionDescription: string;
    },
    { rejectWithValue },
  ) => {
    try {
      const response = await api.post('/offer-submissions', data);
      return response.data;
    } catch (error: any) {
      return rejectWithValue(
        error.response?.data?.message || 'Failed to create submission',
      );
    }
  },
);

export const fetchOfferSubmissions = createAsyncThunk(
  'offerSubmissions/fetchAll',
  async (
    { page = 1, limit = 50 }: { page?: number; limit?: number } = {},
    { rejectWithValue },
  ) => {
    try {
      const response = await api.get('/offer-submissions', {
        params: { page, limit },
      });
      return response.data;
    } catch (error: any) {
      return rejectWithValue(
        error.response?.data?.message || 'Failed to fetch submissions',
      );
    }
  },
);

export const updateOfferSubmission = createAsyncThunk(
  'offerSubmissions/update',
  async (
    { id, data }: { id: string; data: Partial<IOfferSubmissionQuery> },
    { rejectWithValue },
  ) => {
    try {
      const response = await api.patch(`/offer-submissions/${id}`, data);
      return response.data;
    } catch (error: any) {
      return rejectWithValue(
        error.response?.data?.message || 'Failed to update submission',
      );
    }
  },
);

export const deleteOfferSubmission = createAsyncThunk(
  'offerSubmissions/delete',
  async (id: string, { rejectWithValue }) => {
    try {
      await api.delete(`/offer-submissions/${id}`);
      return id;
    } catch (error: any) {
      return rejectWithValue(
        error.response?.data?.message || 'Failed to delete submission',
      );
    }
  },
);

export const fetchMyOfferSubmissions = createAsyncThunk(
  'offerSubmissions/fetchMy',
  async (
    { page = 1, limit = 50 }: { page?: number; limit?: number } = {},
    { rejectWithValue },
  ) => {
    try {
      const response = await api.get('/offer-submissions/my', {
        params: { page, limit },
      });
      return response.data;
    } catch (error: any) {
      return rejectWithValue(
        error.response?.data?.message || 'Failed to fetch my submissions',
      );
    }
  },
);

const offerSubmissionsSlice = createSlice({
  name: 'offerSubmissions',
  initialState,
  reducers: {
    clearError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchInsurancePolicyTemplates.pending, (state) => {
        state.templatesLoading = true;
      })
      .addCase(fetchInsurancePolicyTemplates.fulfilled, (state, action) => {
        state.templatesLoading = false;
        state.insuranceTemplates = action.payload;
      })
      .addCase(fetchInsurancePolicyTemplates.rejected, (state) => {
        state.templatesLoading = false;
      })
      .addCase(fetchMyOfferSubmissions.fulfilled, (state, action) => {
        state.mySubmissions = action.payload.data;
        state.myPagination = action.payload.pagination;
      })
      .addCase(createOfferSubmission.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(createOfferSubmission.fulfilled, (state, action) => {
        state.loading = false;
        state.submissions.unshift(action.payload);
        state.mySubmissions.unshift(action.payload);
      })
      .addCase(createOfferSubmission.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      })
      .addCase(fetchOfferSubmissions.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchOfferSubmissions.fulfilled, (state, action) => {
        state.loading = false;
        state.submissions = action.payload.data;
        state.pagination = action.payload.pagination;
      })
      .addCase(fetchOfferSubmissions.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      })
      .addCase(updateOfferSubmission.fulfilled, (state, action) => {
        const index = state.submissions.findIndex(
          (s) => s.id === action.payload.id,
        );
        if (index !== -1) {
          state.submissions[index] = {
            ...state.submissions[index],
            ...action.payload,
          };
        }
      })
      .addCase(deleteOfferSubmission.fulfilled, (state, action) => {
        state.submissions = state.submissions.filter(
          (s) => s.id !== action.payload,
        );
        state.pagination.total -= 1;
      });
  },
});

export const { clearError } = offerSubmissionsSlice.actions;
export default offerSubmissionsSlice.reducer;
