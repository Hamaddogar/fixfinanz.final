import api from "@/redux/api/axiosConfig";

/**
 * Interface for Google Calendar event from API
 */
export interface GoogleCalendarEvent {
  id: string;
  summary: string;
  // Backend may return simplified format (direct ISO strings) or standard format (objects)
  start: string | {
    dateTime?: string;
    date?: string;
    timeZone?: string;
  };
  end: string | {
    dateTime?: string;
    date?: string;
    timeZone?: string;
  };
  status?: string;
}

/**
 * Normalized appointment format for unified handling
 */
export interface NormalizedAppointment {
  id: string;
  date: string; // YYYY-MM-DD
  start_time: string; // HH:MM:SS or HH:MM
  end_time: string; // HH:MM:SS or HH:MM
  title: string;
  source: "fixfinanz" | "google";
  status?: string;
}

/**
 * Converts a booked slot (from public calendar endpoint) to GoogleCalendarEvent format
 * Booked slots come as {date, time} and need to be converted to Google Calendar event format
 */
function convertBookedSlotToGoogleEvent(slot: any, defaultDurationMinutes: number = 30): GoogleCalendarEvent {
  // slot format variants:
  // { date: "2026-02-20", time: "08:30", end_time?: "09:00" } - snake_case
  // { date: "2026-02-20", start_time: "08:30", end_time: "09:00" } - snake_case
  // { date: "2026-02-20", startTime: "08:30", endTime: "09:00" } - camelCase
  
  // Extract start time (try camelCase first, then snake_case)
  const startTime = slot.startTime || slot.start_time || slot.time;
  
  // Extract end time (try camelCase first, then snake_case)
  let endTimeStr = slot.endTime || slot.end_time;
  
  // If end_time is not provided, calculate it from duration
  if (!endTimeStr) {
    const [hours, minutes] = startTime.split(':').map(Number);
    const endTime = new Date(0, 0, 0, hours, minutes + defaultDurationMinutes);
    endTimeStr = `${String(endTime.getHours()).padStart(2, '0')}:${String(endTime.getMinutes()).padStart(2, '0')}`;
  }
  
  // Ensure time format is HH:MM or HH:MM:SS (add :00 if only HH:MM)
  const formatTime = (timeStr: string): string => {
    const parts = timeStr.split(':');
    if (parts.length === 2) {
      return `${timeStr}:00`;
    }
    return timeStr;
  };

  const startDateTime = `${slot.date}T${formatTime(startTime)}`;
  const endDateTime = `${slot.date}T${formatTime(endTimeStr)}`;

  return {
    id: `booked_${slot.date}_${startTime}`,
    summary: 'Booked Slot',
    start: startDateTime,
    end: endDateTime,
    status: 'confirmed'
  };
}

/**
 * Fetches Google Calendar events for a specific date range
 * @param advisorId - The advisor's advisor ID (profile ID)
 * @param startDate - ISO date string (YYYY-MM-DD)
 * @param endDate - ISO date string (YYYY-MM-DD)
 * @param appointmentDurationMinutes - Duration of each appointment in minutes (default: 30)
 * @returns Array of Google Calendar events
 */
export async function fetchGoogleCalendarEvents(
  advisorId: string,
  startDate: string,
  endDate: string,
  appointmentDurationMinutes: number = 30
): Promise<GoogleCalendarEvent[]> {
  try {
    const response = await api.get(
      `/google-integrations/public/calendar/events`,
      {
        params: {
          advisor_id: advisorId,
          start_date: startDate,
          end_date: endDate,
          t: Date.now(), // Cache buster
        },
      }
    );
    
    // API returns bookedSlots in simplified format: [{date, startTime/start_time, endTime/end_time}, ...]
    const bookedSlots = response.data?.bookedSlots || [];
    
    // Convert booked slots to Google Calendar event format with real end times
    const events = bookedSlots.map((slot: any) => convertBookedSlotToGoogleEvent(slot, appointmentDurationMinutes));
    
    return events;
  } catch (error: any) {
    // Silently handle errors - if Google Calendar integration isn't available,
    // the booking will still work with just FixFinanz appointments
    console.debug("Google Calendar events unavailable for advisor:", advisorId);
    // Return empty array on error to not break booking flow
    return [];
  }
}

/**
 * Converts a Google Calendar event to normalized appointment format
 * Correctly handles timezone-aware datetimes without UTC conversion
 */
export function normalizeGoogleEvent(
  event: GoogleCalendarEvent
): NormalizedAppointment | null {
  try {
    // Skip cancelled events
    if (event.status === "cancelled") {
      return null;
    }

    // Handle different formats of start/end times
    // Format 1: { dateTime: "...", date: "..." } (standard Google Calendar API)
    // Format 2: "2026-02-20T08:30:00+01:00" (simplified format from backend)
    let startDateTime: string | undefined;
    let endDateTime: string | undefined;

    if (typeof event.start === 'string') {
      // Backend returns ISO string directly
      startDateTime = event.start;
      endDateTime = typeof event.end === 'string' ? event.end : undefined;
    } else if (event.start && typeof event.start === 'object') {
      // Standard Google Calendar API format
      if (event.start.date && !event.start.dateTime) {
        return null;
      }
      startDateTime = event.start.dateTime;
      endDateTime = typeof event.end === 'object' ? event.end.dateTime : undefined;
    }

    if (!startDateTime || !endDateTime) {
      return null;
    }

    // Parse ISO datetime strings
    const startDate = new Date(startDateTime);
    const endDate = new Date(endDateTime);

    // Format date as YYYY-MM-DD in LOCAL timezone (not UTC)
    // This prevents timezone conversion from shifting the date
    const year = startDate.getFullYear();
    const month = String(startDate.getMonth() + 1).padStart(2, '0');
    const day = String(startDate.getDate()).padStart(2, '0');
    const date = `${year}-${month}-${day}`;

    // Format times as HH:MM:SS in LOCAL timezone
    const hours = String(startDate.getHours()).padStart(2, '0');
    const minutes = String(startDate.getMinutes()).padStart(2, '0');
    const seconds = String(startDate.getSeconds()).padStart(2, '0');
    const start_time = `${hours}:${minutes}:${seconds}`;

    const endHours = String(endDate.getHours()).padStart(2, '0');
    const endMinutes = String(endDate.getMinutes()).padStart(2, '0');
    const endSeconds = String(endDate.getSeconds()).padStart(2, '0');
    const end_time = `${endHours}:${endMinutes}:${endSeconds}`;

    return {
      id: `google_${event.id}`,
      date,
      start_time,
      end_time,
      title: event.summary || "Google Calendar Event",
      source: "google" as const,
      status: "confirmed",
    };
  } catch (error) {
    console.error("Error normalizing Google event:", event, error);
    return null;
  }
}

/**
 * Merges FixFinanz appointments with Google Calendar events
 * @param fixfinanzAppointments - Array of FixFinanz appointments
 * @param googleEvents - Array of Google Calendar events
 * @returns Combined and deduplicated array of normalized appointments
 */
export function mergeAppointments(
  fixfinanzAppointments: any[],
  googleEvents: GoogleCalendarEvent[]
): NormalizedAppointment[] {
  const normalized: NormalizedAppointment[] = [];

  // Normalize FixFinanz appointments
  fixfinanzAppointments.forEach((appt) => {
    // Skip cancelled appointments
    if (appt.status === "cancelled") {
      return;
    }

    normalized.push({
      id: appt.id || appt.appointment_id || String(Math.random()),
      date: appt.date,
      start_time: appt.start_time || "00:00:00",
      end_time: appt.end_time || appt.start_time || "23:59:59",
      title: appt.title || "Appointment",
      source: "fixfinanz",
      status: appt.status || "confirmed",
    });
  });

  // Normalize Google Calendar events
  googleEvents.forEach((event) => {
    const normalizedEvent = normalizeGoogleEvent(event);
    if (normalizedEvent) {
      normalized.push(normalizedEvent);
    }
  });

  return normalized;
}

/**
 * Checks if a time slot overlaps with any appointment
 * @param timeSlot - Time slot string in format "HH:MM - HH:MM"
 * @param date - Date string in format YYYY-MM-DD
 * @param appointments - Array of normalized appointments
 * @returns true if the slot is booked, false if available
 */
export function isTimeSlotBooked(
  timeSlot: string,
  date: string,
  appointments: NormalizedAppointment[]
): boolean {
  const [slotStart, slotEnd] = timeSlot.split(" - ");
  if (!slotStart || !slotEnd) return false;

  const toMinutes = (time: string): number => {
    const [h, m] = time.split(":").map(Number);
    return h * 60 + m;
  };

  const slotStartMinutes = toMinutes(slotStart);
  const slotEndMinutes = toMinutes(slotEnd);

  return appointments.some((appointment) => {
    if (appointment.date !== date) return false;
    if (appointment.status === "cancelled") return false;

    const appointmentStart = appointment.start_time;
    const appointmentEnd = appointment.end_time || "23:59";

    const appointmentStartMinutes = toMinutes(appointmentStart);
    const appointmentEndMinutes = toMinutes(appointmentEnd);

    // Check for overlap
    return (
      (slotStartMinutes >= appointmentStartMinutes &&
        slotStartMinutes < appointmentEndMinutes) ||
      (slotEndMinutes > appointmentStartMinutes &&
        slotEndMinutes <= appointmentEndMinutes) ||
      (slotStartMinutes <= appointmentStartMinutes &&
        slotEndMinutes >= appointmentEndMinutes)
    );
  });
}

/**
 * Fetches Google Calendar events using the authenticated endpoint.
 * Returns ONLY actual Google Calendar events (not combined FixFinanz+Google slots).
 * Use this for the admin calendar to properly distinguish event sources.
 */
export async function fetchAdminGoogleCalendarEvents(
  startDate: string,
  endDate: string,
): Promise<GoogleCalendarEvent[]> {
  try {
    const response = await api.get(
      `/google-integrations/calendar/events`,
      {
        params: {
          start_date: startDate,
          end_date: endDate,
        },
      }
    );

    const connected = response.data?.connected;
    if (!connected) {
      return [];
    }

    const events = (response.data?.events || []).map((event: any) => ({
      id: event.id,
      summary: event.summary || '',
      start: event.start,
      end: event.end,
      status: event.status || 'confirmed',
    }));

    return events;
  } catch (error: any) {
    console.debug("Authenticated Google Calendar events unavailable:", error?.message);
    return [];
  }
}

/**
 * Gets date range for fetching calendar events (current month + next month)
 */
export function getCalendarDateRange(): { startDate: string; endDate: string } {
  const now = new Date();
  const startDate = new Date(now.getFullYear(), now.getMonth(), 1);
  const endDate = new Date(now.getFullYear(), now.getMonth() + 2, 0); // Last day of next month

  return {
    startDate: startDate.toISOString().split("T")[0],
    endDate: endDate.toISOString().split("T")[0],
  };
}
