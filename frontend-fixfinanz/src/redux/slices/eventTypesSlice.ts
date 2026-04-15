import api from "../api/axiosConfig";
import axios from "axios";
import { createSlice, createAsyncThunk, PayloadAction } from "@reduxjs/toolkit";

const getApiErrorMessage = (error: unknown, fallback: string) => {
  if (axios.isAxiosError(error)) {
    const data: any = error.response?.data;
    return (
      data?.message ||
      data?.error ||
      (typeof data === "string" ? data : null) ||
      error.message ||
      fallback
    );
  }

  if (error instanceof Error) return error.message;
  return fallback;
};

export interface EventTypeLocation {
  address1: string;
  address2?: string;
  city: string;
  state: string;
  zip: string;
  country: string;
  latitude: number;
  longitude: number;
}

export interface EventType {
  id: string;
  title: string;
  duration_minutes: number;
  source: string; // Phone | Zoom | Google Meet | Microsoft Teams | Office Location
  link?: string | null;
  address1?: string | null;
  address2?: string | null;
  city?: string | null;
  state?: string | null;
  zip?: string | null;
  country?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  is_default?: boolean;
  created_at?: string;
  updated_at?: string;
  location?: EventTypeLocation;
  // Extended fields
  description?: string | null;
  slug?: string | null;
  pipeline_id?: string | null;
  stage_id?: string | null;

  // Owner fields (backend may return one of these)
  user_id?: string | number | null;
  owner_id?: string | number | null;
  created_by?: string | number | null;
  advisor_id?: string | number | null;
  consultant_id?: string | number | null;
  user?: { id?: string | number | null } | null;
}

interface EventTypesState {
  eventTypes: EventType[];
  eventType: EventType | null;
  loading: boolean;
  error: string | null;
}

export const getEventTypeOwnerId = (et: EventType): string | null => {
  const anyEt: any = et as any;

  const candidates = [
    anyEt?.user_id,
    anyEt?.owner_id,
    anyEt?.created_by,
    anyEt?.advisor_id,
    anyEt?.consultant_id,
    anyEt?.user?.id,
  ];

  for (const c of candidates) {
    if (c === null || c === undefined) continue;
    const s = String(c).trim();
    if (s) return s;
  }

  return null;
};

const initialState: EventTypesState = {
  eventTypes: [],
  eventType: null,
  loading: false,
  error: null,
};

export const fetchEventTypes = createAsyncThunk(
  "eventTypes/fetchAll",
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.get("/event-types");
      return response.data;
    } catch (error: unknown) {
      return rejectWithValue(getApiErrorMessage(error, "Ereignistypen konnten nicht geladen werden"));
    }
  }
);

export const fetchEventTypeById = createAsyncThunk(
  "eventTypes/fetchById",
  async (id: string, { rejectWithValue }) => {
    try {
      const response = await api.get(`/event-types/${id}`);
      return response.data;
    } catch (error: unknown) {
      return rejectWithValue(getApiErrorMessage(error, "Ereignistyp konnte nicht geladen werden"));
    }
  }
);

export const createEventType = createAsyncThunk(
  "eventTypes/create",
  async (data: Omit<EventType, "id">, { rejectWithValue }) => {
    try {
      const response = await api.post("/event-types", data);
      return response.data;
    } catch (error: unknown) {
      return rejectWithValue(getApiErrorMessage(error, "Ereignistyp konnte nicht erstellt werden"));
    }
  }
);

export const updateEventType = createAsyncThunk(
  "eventTypes/update",
  async (
    { id, data }: { id: string; data: Partial<EventType> },
    { rejectWithValue }
  ) => {
    try {
      const response = await api.put(`/event-types/${id}`, data);
      return response.data;
    } catch (error: unknown) {
      return rejectWithValue(getApiErrorMessage(error, "Ereignistyp konnte nicht gespeichert werden"));
    }
  }
);

export const deleteEventType = createAsyncThunk(
  "eventTypes/delete",
  async (id: string, { rejectWithValue }) => {
    try {
      await api.delete(`/event-types/${id}`);
      return id;
    } catch (error: unknown) {
      return rejectWithValue(getApiErrorMessage(error, "Ereignistyp konnte nicht gelöscht werden"));
    }
  }
);

// Fetch event-type notification settings
export const fetchEventTypeNotificationSettings = createAsyncThunk(
  "eventTypes/fetchNotifSettings",
  async (eventTypeId: string, { rejectWithValue }) => {
    try {
      const response = await api.get(`/notifications/event-types/${eventTypeId}/settings`);
      return { eventTypeId, settings: response.data as Record<string, boolean> };
    } catch (error: unknown) {
      return rejectWithValue(getApiErrorMessage(error, "Benachrichtigungseinstellungen konnten nicht geladen werden"));
    }
  }
);

// Update a single event-type notification setting
export const updateEventTypeNotificationSetting = createAsyncThunk(
  "eventTypes/updateNotifSetting",
  async (
    { eventTypeId, type, is_enabled }: { eventTypeId: string; type: string; is_enabled: boolean },
    { rejectWithValue }
  ) => {
    try {
      await api.put(`/notifications/event-types/${eventTypeId}/settings/${type}`, { is_enabled });
      return { eventTypeId, type, is_enabled };
    } catch (error: unknown) {
      return rejectWithValue(getApiErrorMessage(error, "Einstellung konnte nicht gespeichert werden"));
    }
  }
);

const eventTypesSlice = createSlice({
  name: "eventTypes",
  initialState,
  reducers: {
    clearEventTypeState: (state) => {
      state.eventType = null;
      state.error = null;
    },
    clearEventTypesError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchEventTypes.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(
        fetchEventTypes.fulfilled,
        (state, action: PayloadAction<EventType[]>) => {
          state.loading = false;
          state.eventTypes = action.payload;
        }
      )
      .addCase(fetchEventTypes.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      })

      .addCase(fetchEventTypeById.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(
        fetchEventTypeById.fulfilled,
        (state, action: PayloadAction<EventType>) => {
          state.loading = false;
          state.eventType = action.payload;
        }
      )
      .addCase(fetchEventTypeById.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      })

      .addCase(createEventType.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(
        createEventType.fulfilled,
        (state, action: PayloadAction<EventType>) => {
          state.loading = false;
          state.eventTypes.push(action.payload);
          state.eventType = action.payload;
        }
      )
      .addCase(createEventType.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      })

      .addCase(updateEventType.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(
        updateEventType.fulfilled,
        (state, action: PayloadAction<EventType>) => {
          state.loading = false;
          state.eventTypes = state.eventTypes.map((et) =>
            et.id === action.payload.id ? action.payload : et
          );
          state.eventType = action.payload;
        }
      )
      .addCase(updateEventType.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      })

      .addCase(deleteEventType.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(
        deleteEventType.fulfilled,
        (state, action: PayloadAction<string>) => {
          state.loading = false;
          state.eventTypes = state.eventTypes.filter((et) => et.id !== action.payload);
          if (state.eventType && state.eventType.id === action.payload) {
            state.eventType = null;
          }
        }
      )
      .addCase(deleteEventType.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      });
  },
});

export const { clearEventTypeState, clearEventTypesError } = eventTypesSlice.actions;
export default eventTypesSlice.reducer;
