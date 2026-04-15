import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import api from "@/redux/api/axiosConfig";

export type InvitationStatus = "sent" | "accepted" | "rejected" | "pending";

export interface CeoEmployeeRow {
  id: string; // customer id
  user_id: string;
  consultant_id: string | null;
  invitation_status: InvitationStatus;
  /**
   * Timestamp when the latest invitation email was sent for this employee
   * (derived from customers.invitation_sent_at). This lets the UI display
   * "Invitation sent" even on deployments where invitation_status is not
   * updated to "sent" for enum-compatibility reasons.
   */
  invitation_sent_at?: string | null;
  invitation_expires_at?: string | null;
  created_at?: string;
  updated_at?: string;
  users: {
    id: string;
    first_name: string | null;
    last_name: string | null;
    email: string | null;
    lead_email: string | null;
    phone: string | null;
    lead_phone: string | null;
    avatar_url: string | null;
    signup: boolean;
    is_active: boolean;
    assigned_company?: string | null;
  };
}

interface ApiError {
  response?: {
    data?: { message?: string; error?: string };
    status?: number;
  };
}

type InviteEmployeePayload = {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
};

interface CeoEmployeesState {
  companyId: string | null;
  employees: CeoEmployeeRow[];
  listLoading: boolean;
  mutateLoading: boolean;
  error: string | null;
}

const initialState: CeoEmployeesState = {
  companyId: null,
  employees: [],
  listLoading: false,
  mutateLoading: false,
  error: null,
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function requestWithRetry(
  method: "post" | "put",
  url: string,
  data: InviteEmployeePayload,
  maxAttempts = 3,
): Promise<void> {
  let attempt = 0;
  let lastError: any;
  while (attempt < maxAttempts) {
    try {
      if (method === "post") {
        await api.post(url, data);
      } else {
        await api.put(url, data);
      }
      return;
    } catch (err: any) {
      const status = err?.response?.status;
      // Retry on network errors or 5xx (e.g., 503 from backend host)
      if (!err.response || (status && status >= 500 && status < 600)) {
        lastError = err;
        attempt += 1;
        if (attempt >= maxAttempts) break;
        const delay = 500 * Math.pow(2, attempt - 1);
        await sleep(delay);
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

export const fetchCompanyEmployees = createAsyncThunk<
  { companyId: string; employees: CeoEmployeeRow[] },
  { companyId: string }
>("ceoEmployees/fetchCompanyEmployees", async ({ companyId }, { rejectWithValue }) => {
  try {
    const res = await api.get(`/business/companies/${companyId}/employees`);
    return { companyId, employees: (res.data || []) as CeoEmployeeRow[] };
  } catch (err: unknown) {
    const e = err as ApiError;
    return rejectWithValue(
      e.response?.data?.message || e.response?.data?.error || "Failed to load employees",
    );
  }
});

export const inviteEmployee = createAsyncThunk<
  { companyId: string },
  { companyId: string; data: InviteEmployeePayload }
>("ceoEmployees/inviteEmployee", async ({ companyId, data }, { rejectWithValue }) => {
  try {
    await requestWithRetry("post", `/business/companies/${companyId}/invite-employee`, data);
    return { companyId };
  } catch (err: unknown) {
    const e = err as ApiError;
    return rejectWithValue(
      e.response?.data?.message || e.response?.data?.error || "Failed to invite employee",
    );
  }
});

export const updateInvitedEmployee = createAsyncThunk<
  { companyId: string },
  { companyId: string; userId: string; data: InviteEmployeePayload }
>("ceoEmployees/updateInvitedEmployee", async ({ companyId, userId, data }, { rejectWithValue }) => {
  try {
    await requestWithRetry("put", `/business/companies/${companyId}/employees/${userId}`, data);
    return { companyId };
  } catch (err: unknown) {
    const e = err as ApiError;
    return rejectWithValue(
      e.response?.data?.message || e.response?.data?.error || "Failed to update employee",
    );
  }
});

export const removeEmployee = createAsyncThunk<
  { companyId: string; userId: string },
  { companyId: string; userId: string }
>("ceoEmployees/removeEmployee", async ({ companyId, userId }, { rejectWithValue }) => {
  try {
    await api.delete(`/business/companies/${companyId}/employees/${userId}`);
    return { companyId, userId };
  } catch (err: unknown) {
    const e = err as ApiError;
    return rejectWithValue(
      e.response?.data?.message || e.response?.data?.error || "Failed to remove employee",
    );
  }
});

const ceoEmployeesSlice = createSlice({
  name: "ceoEmployees",
  initialState,
  reducers: {
    clearCeoEmployeesError: (state) => {
      state.error = null;
    },
    clearEmployees: (state) => {
      state.companyId = null;
      state.employees = [];
      state.error = null;
      state.listLoading = false;
      state.mutateLoading = false;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchCompanyEmployees.pending, (state) => {
        state.listLoading = true;
        state.error = null;
      })
      .addCase(fetchCompanyEmployees.fulfilled, (state, action) => {
        state.listLoading = false;
        state.companyId = action.payload.companyId;
        state.employees = action.payload.employees;
      })
      .addCase(fetchCompanyEmployees.rejected, (state, action) => {
        state.listLoading = false;
        state.error = (action.payload as string) || "Failed to load employees";
      })
      .addCase(inviteEmployee.pending, (state) => {
        state.mutateLoading = true;
        state.error = null;
      })
      .addCase(inviteEmployee.fulfilled, (state) => {
        state.mutateLoading = false;
      })
      .addCase(inviteEmployee.rejected, (state, action) => {
        state.mutateLoading = false;
        state.error = (action.payload as string) || "Failed to invite employee";
      })
      .addCase(updateInvitedEmployee.pending, (state) => {
        state.mutateLoading = true;
        state.error = null;
      })
      .addCase(updateInvitedEmployee.fulfilled, (state) => {
        state.mutateLoading = false;
      })
      .addCase(updateInvitedEmployee.rejected, (state, action) => {
        state.mutateLoading = false;
        state.error = (action.payload as string) || "Failed to update employee";
      })
      .addCase(removeEmployee.pending, (state) => {
        state.mutateLoading = true;
        state.error = null;
      })
      .addCase(removeEmployee.fulfilled, (state, action) => {
        state.mutateLoading = false;
        state.employees = state.employees.filter((e) => e.user_id !== action.payload.userId);
      })
      .addCase(removeEmployee.rejected, (state, action) => {
        state.mutateLoading = false;
        state.error = (action.payload as string) || "Failed to remove employee";
      });
  },
});

export const { clearCeoEmployeesError, clearEmployees } = ceoEmployeesSlice.actions;
export default ceoEmployeesSlice.reducer;
