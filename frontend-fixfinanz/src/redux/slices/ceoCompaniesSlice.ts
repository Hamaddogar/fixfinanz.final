import { createSlice, createAsyncThunk, PayloadAction } from "@reduxjs/toolkit";
import api from "@/redux/api/axiosConfig";

export interface CeoCompany {
  id: string;
  name: string;
  address?: string | null;
  number_of_employees?: number | null;
  created_by: string;
  status?: string;
  created_at?: string;
  updated_at?: string;
  is_deleted?: boolean;
}

interface ApiError {
  response?: {
    data?: { message?: string; error?: string };
    status?: number;
  };
}

interface CeoCompaniesState {
  companies: CeoCompany[];
  selectedCompanyId: string | null;
  loading: boolean;
  error: string | null;
}

const initialState: CeoCompaniesState = {
  companies: [],
  selectedCompanyId: null,
  loading: false,
  error: null,
};

export const fetchMyCompanies = createAsyncThunk<CeoCompany[], void>(
  "ceoCompanies/fetchMyCompanies",
  async (_, { rejectWithValue }) => {
    try {
      const res = await api.get("/business/my-companies");
      return Array.isArray(res.data) ? (res.data as CeoCompany[]) : [];
    } catch (err: unknown) {
      const e = err as ApiError;
      return rejectWithValue(
        e.response?.data?.message || e.response?.data?.error || "Failed to fetch companies",
      );
    }
  },
);

export const createMyCompany = createAsyncThunk<CeoCompany, Partial<CeoCompany>>(
  "ceoCompanies/createMyCompany",
  async (data, { rejectWithValue }) => {
    try {
      // Backend uses /business/companies for creation and derives created_by from token
      const res = await api.post("/business/companies", {
        name: data.name,
        address: data.address,
        number_of_employees: data.number_of_employees,
        status: data.status || "active",
      });
      return res.data as CeoCompany;
    } catch (err: unknown) {
      const e = err as ApiError;
      return rejectWithValue(
        e.response?.data?.message || e.response?.data?.error || "Failed to create company",
      );
    }
  },
);

export const updateMyCompany = createAsyncThunk<
  CeoCompany,
  { id: string; data: Partial<CeoCompany> }
>("ceoCompanies/updateMyCompany", async ({ id, data }, { rejectWithValue }) => {
  try {
    const res = await api.put(`/business/companies/${id}`, {
      name: data.name,
      address: data.address,
      number_of_employees: data.number_of_employees,
      status: data.status,
    });
    return res.data as CeoCompany;
  } catch (err: unknown) {
    const e = err as ApiError;
    return rejectWithValue(
      e.response?.data?.message || e.response?.data?.error || "Failed to update company",
    );
  }
});

const ceoCompaniesSlice = createSlice({
  name: "ceoCompanies",
  initialState,
  reducers: {
    setSelectedCompanyId: (state, action: PayloadAction<string | null>) => {
      state.selectedCompanyId = action.payload;
    },
    clearCeoCompaniesError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchMyCompanies.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchMyCompanies.fulfilled, (state, action) => {
        state.loading = false;
        state.companies = action.payload;
        if (!state.selectedCompanyId && action.payload.length > 0) {
          state.selectedCompanyId = action.payload[0].id;
        }
      })
      .addCase(fetchMyCompanies.rejected, (state, action) => {
        state.loading = false;
        state.error = (action.payload as string) || "Failed to fetch companies";
      })
      .addCase(createMyCompany.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(createMyCompany.fulfilled, (state, action) => {
        state.loading = false;
        state.companies = [action.payload, ...state.companies];
        state.selectedCompanyId = action.payload.id;
      })
      .addCase(createMyCompany.rejected, (state, action) => {
        state.loading = false;
        state.error = (action.payload as string) || "Failed to create company";
      })
      .addCase(updateMyCompany.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(updateMyCompany.fulfilled, (state, action) => {
        state.loading = false;
        const idx = state.companies.findIndex((c) => c.id === action.payload.id);
        if (idx !== -1) state.companies[idx] = action.payload;
      })
      .addCase(updateMyCompany.rejected, (state, action) => {
        state.loading = false;
        state.error = (action.payload as string) || "Failed to update company";
      });
  },
});

export const { setSelectedCompanyId, clearCeoCompaniesError } = ceoCompaniesSlice.actions;
export default ceoCompaniesSlice.reducer;
