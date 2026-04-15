import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import api from "../api/axiosConfig";
import { RootState } from "../store";

// Types
export interface CompletedAppointmentsParams {
  startDate?: string; // YYYY-MM-DD format
  endDate?: string; // YYYY-MM-DD format
}

export interface AppointmentCustomer {
  last_name: string | null;
  avatar_url: string | null;
  first_name: string | null;
  lead_email?: string | null;
  lead_phone?: string | null;
  is_active?: boolean;
}

export interface Appointment {
  id?: string;
  meeting_id?: string;
  email?: string;
  customer_id?: string | AppointmentCustomer;
  created_by?: {
    last_name: string | null;
    avatar_url: string | null;
    first_name: string | null;
  };
  sent_remainder_email?: string;
  google_event_id?: string;
  date: string;
  start_time: string;
  end_time?: string;
  title: string;
  description?: string;
  source?: string;
  link?: string;
  meeting_link?: string;
  type?: string;
  address1?: string;
  address2?: string;
  state?: string;
  city?: string;
  country?: string;
  zip?: string;
  longitude?: string;
  latitude?: string;
  status?: string;
  created_at?: string;
  updated_at?: string;
  pipeline_id?: string;
  stage_id?: string;
  new_pipeline_name?: string;
  new_stage_name?: string;
  first_name?: string;
  last_name?: string;
  phone?: string;
  company_id?: string;
  pipelines?: {
    id: string;
    name: string;
    source: string;
    type?: string;
    stages: Array<{
      id: string;
      name: string;
      color: string | null;
      position: number;
    }>;
  };
  meetings?: {
    id: string;
    link?: string;
    title?: string;
    source?: string;
    address1?: string;
    address2?: string;
    state?: string;
    city?: string;
    zip?: string;
    country?: string;
  };
}

export type AppointmentData = Omit<Appointment, "id"> & { id?: string };

// Interface for public appointment data that matches backend DTO
export interface PublicAppointmentData {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  message?: string;
  advisor_id: string;
  meeting_id?: string;
  date: string;
  start_time: string;
  end_time: string;
  title?: string;
  description?: string;
  type?: string;
  source?: string;
  link?: string;
  address1?: string;
  address2?: string;
  state?: string;
  city?: string;
  country?: string;
  zip?: string;
  longitude?: string;
  latitude?: string;
}

interface ApiError {
  response?: {
    data?: {
      message?: string;
      error?: string;
    };
    status: number;
  };
}

interface AppointmentState {
  allAppointments: Appointment[];
  futureAppointments: Appointment[];
  completedAppointments: Appointment[];
  currentAppointment: Appointment | null;
  advisorAppointments: Appointment[];
  isLoading: boolean;
  error: string | null;
  success: string | null;
}

const initialState: AppointmentState = {
  allAppointments: [],
  futureAppointments: [],
  completedAppointments: [],
  currentAppointment: null,
  advisorAppointments: [],
  isLoading: false,
  error: null,
  success: null,
};

// Helper function to normalize appointment data
const normalizeAppointmentsData = (payload: any): Appointment[] => {
  if (Array.isArray(payload)) {
    return payload;
  } else if (payload && Array.isArray(payload.appointments)) {
    return payload.appointments;
  } else if (payload && Array.isArray(payload.data)) {
    return payload.data;
  } else if (payload && Array.isArray(payload.booked_slots)) {
    return payload.booked_slots;
  } else {
    console.warn("Unexpected appointments response format:", payload);
    return [];
  }
};

// Fetch all appointments
export const fetchAllAppointments = createAsyncThunk(
  "appointments/fetchAll",
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.get("/appointments");
      return response.data;
    } catch (error: unknown) {
      const err = error as ApiError;
      return rejectWithValue(
        err.response?.data?.message || "Termine konnten nicht geladen werden"
      );
    }
  }
);

// Fetch a specific appointment by ID
export const fetchAppointmentById = createAsyncThunk(
  "appointments/fetchById",
  async (id: string, { rejectWithValue }) => {
    try {
      const response = await api.get(`/appointments/${id}`);
      return response.data;
    } catch (error: unknown) {
      const err = error as ApiError;
      return rejectWithValue(
        err.response?.data?.message || "Termin konnte nicht geladen werden"
      );
    }
  }
);

// Create a new appointment (for authenticated users)
export const createAppointment = createAsyncThunk(
  "appointments/create",
  async (appointmentData: Appointment, { rejectWithValue }) => {
    try {
      // Log appointment data for debugging
      console.log('Creating appointment with data:', appointmentData);
      
      const response = await api.post("/appointments", appointmentData);
      return response.data;
    } catch (error: unknown) {
      const err = error as ApiError;
      console.error('Appointment creation error:', {
        message: err.response?.data?.message,
        status: err.response?.status,
        fullResponse: err.response?.data,
      });
      
      // Return detailed error message
      const errorMsg = err.response?.data?.message || "Termin konnte nicht erstellt werden";
      return rejectWithValue(errorMsg);
    }
  }
);

// Create a new public appointment (no authentication required)
export const createPublicAppointment = createAsyncThunk(
  "appointments/createPublic",
  async (appointmentData: PublicAppointmentData, { rejectWithValue }) => {
    try {
      console.log('Sending public appointment data:', appointmentData);

      const response = await api.post(
        "/public-appointments/create-public-appointment",
        appointmentData
      );

      console.log('Public appointment response:', response.data);
      return response.data;
    } catch (error: unknown) {
      const err = error as ApiError;
      console.error('Public appointment error:', {
        message: err.response?.data?.message,
        status: err.response?.status,
        fullResponse: err.response?.data
      });

      return rejectWithValue(
        err.response?.data?.message || "Öffentlicher Termin konnte nicht erstellt werden"
      );
    }
  }
);


// Update an existing appointment
export const updateAppointment = createAsyncThunk(
  "appointments/update",
  async (
    {
      id,
      appointmentData,
    }: {
      id: string;
      appointmentData: Appointment;
    },
    { rejectWithValue }
  ) => {
    try {
      const response = await api.put(`/appointments/${id}`, appointmentData);
      return response.data;
    } catch (error: unknown) {
      const err = error as ApiError;
      return rejectWithValue(
        err.response?.data?.message || "Termin konnte nicht aktualisiert werden"
      );
    }
  }
);

// Delete an appointment
export const deleteAppointment = createAsyncThunk(
  "appointments/delete",
  async (id: string, { rejectWithValue }) => {
    try {
      await api.delete(`/appointments/${id}`);
      return id;
    } catch (error: unknown) {
      console.error("Delete appointment error:", error);

      if (error instanceof Error) {
        return rejectWithValue(error.message);
      }
      return rejectWithValue("Termin konnte nicht gelöscht werden");
    }
  }
);

// Fetch future appointments
export const fetchFutureAppointments = createAsyncThunk(
  "appointments/fetchFuture",
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.get("/appointments/future");
      return response.data;
    } catch (error: unknown) {
      const err = error as ApiError;
      return rejectWithValue(
        err.response?.data?.message || "Zukünftige Termine konnten nicht geladen werden"
      );
    }
  }
);

// Fetch completed appointments
export const fetchCompletedAppointments = createAsyncThunk(
  "appointments/fetchCompleted",
  async (params: CompletedAppointmentsParams = {}, { rejectWithValue }) => {
    try {
      const queryParams = new URLSearchParams();

      if (params.startDate) {
        queryParams.append("startDate", params.startDate);
      }

      if (params.endDate) {
        queryParams.append("endDate", params.endDate);
      }

      const url = `/appointments/completed${queryParams.toString() ? `?${queryParams.toString()}` : ""}`;

      const response = await api.get(url);
      return response.data;
    } catch (error: unknown) {
      const err = error as ApiError;
      return rejectWithValue(
        err.response?.data?.message || "Failed to fetch completed appointments"
      );
    }
  }
);

export const fetchAppointmentsByAdvisorId = createAsyncThunk(
  "public-appointments/fetchByAdvisorId",
  async (advisorId: string, { rejectWithValue }) => {
    try {
      const response = await api.get(`/public-appointments/advisor/${advisorId}?t=${Date.now()}`);
      return response.data;
    } catch (error: unknown) {
      const err = error as ApiError;
      return rejectWithValue(
        err.response?.data?.message || "Failed to fetch advisor appointments"
      );
    }
  }
);

// Create the appointments slice
const appointmentsSlice = createSlice({
  name: "appointments",
  initialState,
  reducers: {
    clearAppointmentMessages: (state) => {
      state.error = null;
      state.success = null;
    },
    setCurrentAppointment: (state, action) => {
      state.currentAppointment = action.payload;
    },
    clearCurrentAppointment: (state) => {
      state.currentAppointment = null;
    },
    clearAppointments: (state) => {
      state.allAppointments = [];
      state.futureAppointments = [];
      state.completedAppointments = [];
      state.isLoading = false;
      state.error = null;
      state.success = null;
    },
    clearAllAppointments: (state) => {
      state.allAppointments = [];
    },
    clearFutureAppointments: (state) => {
      state.futureAppointments = [];
    },
    clearCompletedAppointments: (state) => {
      state.completedAppointments = [];
    },
    addAppointment: (state, action) => {
      const newAppointment = action.payload;
      state.allAppointments.unshift(newAppointment);

      // Also add to future appointments if it's a future date
      const appointmentDate = new Date(newAppointment.date);
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      if (appointmentDate >= today) {
        state.futureAppointments.unshift(newAppointment);
      }
    },
    updateAppointmentInState: (state, action) => {
      const updatedAppointment = action.payload;

      // Update in all appointments
      const allIndex = state.allAppointments.findIndex(
        (appt) => appt.id === updatedAppointment.id
      );
      if (allIndex !== -1) {
        state.allAppointments[allIndex] = updatedAppointment;
      }

      // Update in future appointments
      const futureIndex = state.futureAppointments.findIndex(
        (appt) => appt.id === updatedAppointment.id
      );
      if (futureIndex !== -1) {
        state.futureAppointments[futureIndex] = updatedAppointment;
      }

      // Update in completed appointments
      const completedIndex = state.completedAppointments.findIndex(
        (appt) => appt.id === updatedAppointment.id
      );
      if (completedIndex !== -1) {
        state.completedAppointments[completedIndex] = updatedAppointment;
      }

      // Update current appointment if it's the same one
      if (state.currentAppointment && state.currentAppointment.id === updatedAppointment.id) {
        state.currentAppointment = updatedAppointment;
      }
    },
    removeAppointment: (state, action) => {
      const appointmentId = action.payload;

      // Remove from all appointments
      state.allAppointments = state.allAppointments.filter(
        (appt) => appt.id !== appointmentId
      );

      // Remove from future appointments
      state.futureAppointments = state.futureAppointments.filter(
        (appt) => appt.id !== appointmentId
      );

      // Remove from completed appointments
      state.completedAppointments = state.completedAppointments.filter(
        (appt) => appt.id !== appointmentId
      );

      // Clear current appointment if it's the one that was deleted
      if (state.currentAppointment && state.currentAppointment.id === appointmentId) {
        state.currentAppointment = null;
      }
    },
  },
  extraReducers: (builder) => {
    builder
      // Fetch all appointments
      .addCase(fetchAllAppointments.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchAllAppointments.fulfilled, (state, action) => {
        state.isLoading = false;
        state.allAppointments = normalizeAppointmentsData(action.payload);
        state.error = null;
      })
      .addCase(fetchAllAppointments.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })

      // Fetch appointment by ID
      .addCase(fetchAppointmentById.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchAppointmentById.fulfilled, (state, action) => {
        state.isLoading = false;
        state.currentAppointment = action.payload;
        state.error = null;
      })
      .addCase(fetchAppointmentById.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })

      // Create appointment
      .addCase(createAppointment.pending, (state) => {
        state.isLoading = true;
        state.error = null;
        state.success = null;
      })
      .addCase(createAppointment.fulfilled, (state, action) => {
        state.isLoading = false;
        state.success = "Termin erfolgreich erstellt";
        state.allAppointments.unshift(action.payload);

        // Also add to future appointments if it's a future date
        const appointmentDate = new Date(action.payload.date);
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        if (appointmentDate >= today) {
          state.futureAppointments.unshift(action.payload);
        }

        state.currentAppointment = action.payload;
        state.error = null;
      })
      .addCase(createAppointment.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
        state.success = null;
      })

      // Create public appointment
      .addCase(createPublicAppointment.pending, (state) => {
        state.isLoading = true;
        state.error = null;
        state.success = null;
      })
      .addCase(createPublicAppointment.fulfilled, (state, action) => {
        state.isLoading = false;
        state.success = action.payload.is_new_user
          ? "Termin gebucht! Bitte E-Mail prüfen (Login-Daten)."
          : "Termin erfolgreich gebucht!";

        // Add the appointment to the lists if it exists
        if (action.payload.id) {
          state.allAppointments.unshift(action.payload);

          // Also add to future appointments if it's a future date
          const appointmentDate = new Date(action.payload.date);
          const today = new Date();
          today.setHours(0, 0, 0, 0);

          if (appointmentDate >= today) {
            state.futureAppointments.unshift(action.payload);
          }

          state.currentAppointment = action.payload;
        }
        state.error = null;
      })
      .addCase(createPublicAppointment.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
        state.success = null;
      })

      // Update appointment
      .addCase(updateAppointment.pending, (state) => {
        state.isLoading = true;
        state.error = null;
        state.success = null;
      })
      .addCase(updateAppointment.fulfilled, (state, action) => {
        state.isLoading = false;
        state.success = "Termin erfolgreich aktualisiert";

        const updatedAppointment = action.payload;

        // Update in all appointments
        const allIndex = state.allAppointments.findIndex(
          (appointment) => appointment.id === updatedAppointment.id
        );
        if (allIndex !== -1) {
          state.allAppointments[allIndex] = updatedAppointment;
        }

        // Update in future appointments
        const futureIndex = state.futureAppointments.findIndex(
          (appointment) => appointment.id === updatedAppointment.id
        );
        if (futureIndex !== -1) {
          state.futureAppointments[futureIndex] = updatedAppointment;
        } else {
          // If it wasn't in future appointments but now should be, add it
          const appointmentDate = new Date(updatedAppointment.date);
          const today = new Date();
          today.setHours(0, 0, 0, 0);

          if (appointmentDate >= today) {
            state.futureAppointments.unshift(updatedAppointment);
          }
        }

        // Remove from future appointments if it's now in the past
        if (futureIndex !== -1) {
          const appointmentDate = new Date(updatedAppointment.date);
          const today = new Date();
          today.setHours(0, 0, 0, 0);

          if (appointmentDate < today) {
            state.futureAppointments = state.futureAppointments.filter(
              (appt) => appt.id !== updatedAppointment.id
            );
          }
        }

        // Update current appointment if it's the same one
        if (
          state.currentAppointment &&
          state.currentAppointment.id === updatedAppointment.id
        ) {
          state.currentAppointment = updatedAppointment;
        }
        state.error = null;
      })
      .addCase(updateAppointment.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
        state.success = null;
      })

      // Delete appointment
      .addCase(deleteAppointment.pending, (state) => {
        state.isLoading = true;
        state.error = null;
        state.success = null;
      })
      .addCase(deleteAppointment.fulfilled, (state, action) => {
        state.isLoading = false;
        state.success = "Appointment deleted successfully";

        const appointmentId = action.payload;

        // Remove from all appointments array
        state.allAppointments = state.allAppointments.filter(
          (appointment) => appointment.id !== appointmentId
        );

        // Remove from future appointments
        state.futureAppointments = state.futureAppointments.filter(
          (appointment) => appointment.id !== appointmentId
        );

        // Remove from completed appointments
        state.completedAppointments = state.completedAppointments.filter(
          (appointment) => appointment.id !== appointmentId
        );

        // Clear current appointment if it's the one that was deleted
        if (
          state.currentAppointment &&
          state.currentAppointment.id === appointmentId
        ) {
          state.currentAppointment = null;
        }
        state.error = null;
      })
      .addCase(deleteAppointment.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
        state.success = null;
      })

      // Fetch future appointments
      .addCase(fetchFutureAppointments.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchFutureAppointments.fulfilled, (state, action) => {
        state.isLoading = false;
        state.futureAppointments = normalizeAppointmentsData(action.payload);
        state.error = null;
      })
      .addCase(fetchFutureAppointments.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })

      // Fetch completed appointments
      .addCase(fetchCompletedAppointments.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchCompletedAppointments.fulfilled, (state, action) => {
        state.isLoading = false;
        state.completedAppointments = normalizeAppointmentsData(action.payload);
        state.error = null;
      })
      .addCase(fetchCompletedAppointments.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })
      .addCase(fetchAppointmentsByAdvisorId.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchAppointmentsByAdvisorId.fulfilled, (state, action) => {
        state.isLoading = false;
        state.advisorAppointments = normalizeAppointmentsData(action.payload);
        state.error = null;
      })
      .addCase(fetchAppointmentsByAdvisorId.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      });
  },
});

// Selectors
export const selectAllAppointments = (state: RootState) =>
  state.appointments.allAppointments;

export const selectFutureAppointments = (state: RootState) =>
  state.appointments.futureAppointments;

export const selectCompletedAppointments = (state: RootState) =>
  state.appointments.completedAppointments;

export const selectCurrentAppointment = (state: RootState) =>
  state.appointments.currentAppointment;

export const selectAppointmentsLoading = (state: RootState) =>
  state.appointments.isLoading;

export const selectAppointmentsError = (state: RootState) =>
  state.appointments.error;

export const selectAppointmentsSuccess = (state: RootState) =>
  state.appointments.success;

export const selectAdvisorAppointments = (state: RootState) =>
  state.appointments.advisorAppointments;


// Selector for appointments by status
export const selectAppointmentsByStatus = (status: string) => (state: RootState) =>
  state.appointments.allAppointments.filter(
    (appointment) => appointment.status === status
  );

// Selector for today's appointments
export const selectTodaysAppointments = (state: RootState) => {
  const today = new Date().toISOString().split('T')[0];
  return state.appointments.allAppointments.filter(
    (appointment) => appointment.date === today
  );
};

// Selector for appointments by date range
export const selectAppointmentsByDateRange = (startDate: string, endDate: string) =>
  (state: RootState) => {
    return state.appointments.allAppointments.filter(
      (appointment) =>
        appointment.date >= startDate && appointment.date <= endDate
    );
  };

// Export actions and reducer
export const {
  clearAppointmentMessages,
  setCurrentAppointment,
  clearCurrentAppointment,
  clearAppointments,
  clearAllAppointments,
  clearFutureAppointments,
  clearCompletedAppointments,
  addAppointment,
  updateAppointmentInState,
  removeAppointment,
} = appointmentsSlice.actions;

export default appointmentsSlice.reducer;