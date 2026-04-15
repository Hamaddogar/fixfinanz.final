import { createSlice, createAsyncThunk, PayloadAction } from "@reduxjs/toolkit";
import api from "../api/axiosConfig";

export type LegalDocumentType =
  | "terms_and_conditions"
  | "privacy_policy"
  | "data_processing_agreement";

export interface LegalDocumentVersion {
  id: string;
  type: LegalDocumentType;
  version: string;
  content: string;
  is_active: boolean;
  published_at: string | null;
  created_at: string;
}

interface LegalDocumentsState {
  byType: Record<LegalDocumentType, LegalDocumentVersion[]>;
  isLoading: boolean;
  error: string | null;
  downloadUrl: string | null;
}

const initialState: LegalDocumentsState = {
  byType: {
    terms_and_conditions: [],
    privacy_policy: [],
    data_processing_agreement: [],
  },
  isLoading: false,
  error: null,
  downloadUrl: null,
};

interface ApiError {
  response?: {
    data?: {
      message?: string;
      error?: string;
    };
    status: number;
  };
}

export const fetchLegalDocumentsByType = createAsyncThunk(
  "legalDocuments/fetchByType",
  async (type: LegalDocumentType, { rejectWithValue }) => {
    try {
      const response = await api.get("/legal-documents", {
        params: { type },
      });
      return { type, documents: response.data as LegalDocumentVersion[] };
    } catch (error: unknown) {
      const err = error as ApiError;
      return rejectWithValue(
        err.response?.data?.message || "Failed to fetch legal documents",
      );
    }
  },
);

export const createLegalDocumentVersion = createAsyncThunk(
  "legalDocuments/createVersion",
  async (
    data: { type: LegalDocumentType; content: string },
    { rejectWithValue },
  ) => {
    try {
      const response = await api.post("/legal-documents", data);
      return response.data as LegalDocumentVersion;
    } catch (error: unknown) {
      const err = error as ApiError;
      return rejectWithValue(
        err.response?.data?.message || "Failed to create legal document version",
      );
    }
  },
);

export const downloadLegalDocumentPdf = createAsyncThunk(
  "legalDocuments/downloadPdf",
  async (id: string, { rejectWithValue }) => {
    try {
      const response = await api.get(`/legal-documents/${id}/pdf`, {
        responseType: "blob",
      });

      const blob = new Blob([response.data], { type: "application/pdf" });
      const url = window.URL.createObjectURL(blob);
      return url;
    } catch (error: unknown) {
      const err = error as ApiError;
      return rejectWithValue(
        err.response?.data?.message || "Failed to download legal document PDF",
      );
    }
  },
);

const legalDocumentsSlice = createSlice({
  name: "legalDocuments",
  initialState,
  reducers: {
    clearLegalDocumentsError: (state) => {
      state.error = null;
    },
    clearLegalDocumentDownloadUrl: (state) => {
      if (state.downloadUrl) {
        window.URL.revokeObjectURL(state.downloadUrl);
        state.downloadUrl = null;
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchLegalDocumentsByType.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(
        fetchLegalDocumentsByType.fulfilled,
        (
          state,
          action: PayloadAction<{
            type: LegalDocumentType;
            documents: LegalDocumentVersion[];
          }>,
        ) => {
          state.isLoading = false;
          const { type, documents } = action.payload;
          state.byType[type] = documents;
        },
      )
      .addCase(fetchLegalDocumentsByType.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })
      .addCase(createLegalDocumentVersion.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(
        createLegalDocumentVersion.fulfilled,
        (state, action: PayloadAction<LegalDocumentVersion>) => {
          state.isLoading = false;
          const doc = action.payload;
          const current = state.byType[doc.type] || [];

          // Insert new active version at the top and mark any previous active as inactive locally
          const updated = current.map((d) =>
            d.is_active ? { ...d, is_active: false } : d,
          );
          state.byType[doc.type] = [doc, ...updated];
        },
      )
      .addCase(createLegalDocumentVersion.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })
      .addCase(downloadLegalDocumentPdf.pending, (state) => {
        state.isLoading = true;
        state.error = null;
        if (state.downloadUrl) {
          window.URL.revokeObjectURL(state.downloadUrl);
          state.downloadUrl = null;
        }
      })
      .addCase(downloadLegalDocumentPdf.fulfilled, (state, action) => {
        state.isLoading = false;
        state.downloadUrl = action.payload as string;
      })
      .addCase(downloadLegalDocumentPdf.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      });
  },
});

export const {
  clearLegalDocumentsError,
  clearLegalDocumentDownloadUrl,
} = legalDocumentsSlice.actions;

export default legalDocumentsSlice.reducer;
