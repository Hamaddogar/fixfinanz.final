/* eslint-disable  @typescript-eslint/no-explicit-any */
import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import dynamic from "next/dynamic";
import {
  FaUser,
  FaTimes,
  FaCalendarAlt,
  FaClock,
  FaEnvelope,
  FaMapMarkerAlt,
  FaFileAlt,
  FaPhone,
} from "react-icons/fa";
import { HiOutlineViewGridAdd } from "react-icons/hi";
import { ChevronLeft, ChevronRight } from "lucide-react";
import SearchableDropdown from "@/components/dashboard-sections/Dropdown";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "@/redux/store";
import {
  AppointmentData,
  createAppointment,
  updateAppointment,
  fetchAllAppointments,
} from "@/redux/slices/appointmentsSlice";
import { type User } from "@/redux/slices/usersSlice";
import { fetchEventTypes, getEventTypeOwnerId, type EventType } from "@/redux/slices/eventTypesSlice";
import { LocationData } from "./Map";

const Map = dynamic(() => import("./Map"), { ssr: false });
import { fetchPipelines } from "@/redux/slices/pipelineSlice";
import { fetchStagesByPipeline } from "@/redux/slices/stageSlice";
import { fetchUserCalendarSettings, updateCalendarSettings } from "@/redux/slices/calendarSettingsSlice";
import { toast, ToastContainer } from "react-toastify";
import {
  fetchGoogleCalendarEvents,
  mergeAppointments,
  getCalendarDateRange,
  type NormalizedAppointment,
} from "@/utils/googleCalendarUtils";
import { createSyncTracker, saveSyncTracker } from "@/utils/appointmentSyncUtils";
import { fetchAdvisorByUserId } from "@/redux/slices/advisorsSlice";
import api from "@/redux/api/axiosConfig";

interface ConsultationDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onBookAppointment: (appointment: AppointmentData) => void;
  initialData?: AppointmentData | null;
  editMode?: boolean;
  preselectedDate?: string;
}

const ConsultationDialog: React.FC<ConsultationDialogProps> = ({
  isOpen,
  onClose,
  onBookAppointment,
  initialData,
  editMode = false,
  preselectedDate,
}) => {
  const dispatch = useDispatch<AppDispatch>();
  const { userCalendarSettings } = useSelector((state: RootState) => state.calendarSettings);
  const currentUserId = useSelector((state: RootState) => state.auth.user?.id);
  const appointments = useSelector((state: RootState) => state.appointments.allAppointments);
  const isLoadingAppointments = useSelector((state: RootState) => state.appointments.isLoading);
  const [appointmentsLoadError, setAppointmentsLoadError] = useState<string | null>(null);

  // State for merged appointments (FixFinanz + Google Calendar)
  const [mergedAppointments, setMergedAppointments] = useState<NormalizedAppointment[]>([]);
  const [isLoadingGoogleEvents, setIsLoadingGoogleEvents] = useState(false);
  const [currentAdvisor, setCurrentAdvisor] = useState<any>(null);

  // Debug data state
  interface DebugAppointment {
    id: string;
    date: string;
    start_time: string;
    end_time: string;
    title: string;
    source: 'fixfinanz' | 'google';
    status?: string;
    customer_name?: string;
  }
  interface DebugData {
    date: string;
    total_appointments: number;
    fixfinanz_count: number;
    google_count: number;
    appointments: DebugAppointment[];
    google_calendar_connected: boolean;
  }
  const [debugData, setDebugData] = useState<DebugData | null>(null);
  const [isLoadingDebugData, setIsLoadingDebugData] = useState(false);
  const [debugError, setDebugError] = useState<string | null>(null);

  // Calendar state
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedTimeSlot, setSelectedTimeSlot] = useState<string | null>(null);

  // Custom schedule state
  const [useCustomSchedule, setUseCustomSchedule] = useState(false);
  const [isSwitchLoading, setIsSwitchLoading] = useState(false);

  // Helper function to get start of day in local timezone
  const getStartOfDay = (date: Date) => {
    const localDate = new Date(date);
    localDate.setHours(0, 0, 0, 0);
    return localDate;
  };

  // FIXED: Format date for database without timezone issues - MOVED UP
  const formatDateForDB = (date: Date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  // Helper function to convert time to minutes (24-hour format) - MOVED UP
  const convertTimeToMinutes24 = (timeString: string) => {
    const [hours, minutes] = timeString.split(':').map(Number);
    return hours * 60 + minutes;
  };

  // Fetch debug data for selected date
  const fetchDebugData = async (date: Date) => {
    if (!currentUserId) {
      setDebugError('No user ID available');
      return;
    }

    const dateStr = formatDateForDB(date);
    setIsLoadingDebugData(true);
    setDebugError(null);

    try {
      // Try different endpoint paths based on backend routing
      let response;
      try {
        // First try: /api/appointments/debug-appointments (to avoid UUID conflict)
        response = await api.get('/appointments/debug-appointments', {
          params: { date: dateStr }
        });
      } catch (firstError: any) {
        if (firstError?.response?.status === 404) {
          // Second try: /api/debug/appointments
          try {
            response = await api.get('/debug/appointments', {
              params: { date: dateStr }
            });
          } catch (secondError: any) {
            // Third try: /api/appointments with debug flag
            response = await api.get('/appointments', {
              params: { date: dateStr, debug: true }
            });
          }
        } else {
          throw firstError;
        }
      }
      
      setDebugData(response.data);
      setDebugError(null);
    } catch (error: any) {
      const errorMsg = error?.response?.status === 404 
        ? 'Debug endpoint not found (404). Tried multiple paths. Backend may not have debug endpoint yet.'
        : error?.response?.status === 500
        ? `Server error (500): ${error?.response?.data?.message || error?.response?.data?.error || 'Internal server error'}`
        : `Error: ${error?.message || 'Unknown error'}`;
      setDebugError(errorMsg);
      setDebugData(null);
    } finally {
      setIsLoadingDebugData(false);
    }
  };

  // Fetch current advisor profile using user ID
  useEffect(() => {
    if (currentUserId && isOpen) {
      dispatch(fetchAdvisorByUserId(currentUserId))
        .then((result) => {
          if (result.payload) {
            setCurrentAdvisor(result.payload);
          }
        })
        .catch((error) => {
          console.error("Failed to fetch current advisor:", error);
          setCurrentAdvisor(null);
        });
    }
  }, [currentUserId, isOpen, dispatch]);

  // Fetch Google Calendar events and merge with FixFinanz appointments
  useEffect(() => {
    const loadGoogleCalendarEvents = async () => {
      // Use advisor profile ID if available, otherwise use user ID
      const advisorId = currentAdvisor?.id || currentUserId;
      
      if (!advisorId) {
        // No advisor/user, just use FixFinanz appointments
        const normalized = mergeAppointments(appointments || [], []);
        setMergedAppointments(normalized);
        return;
      }

      try {
        setIsLoadingGoogleEvents(true);
        const { startDate, endDate } = getCalendarDateRange();
        // Get appointment duration from calendar settings, default to 30 minutes
        const appointmentDuration = userCalendarSettings?.appointment_duration || 30;
        
        const googleEvents = await fetchGoogleCalendarEvents(
          advisorId,
          startDate,
          endDate,
          appointmentDuration
        );
        
        // Merge FixFinanz appointments with Google Calendar events
        const merged = mergeAppointments(appointments || [], googleEvents);
        setMergedAppointments(merged);
      } catch (error: any) {
        // Silently fall back to just FixFinanz appointments on error
        // This is expected if Google Calendar integration isn't set up yet
        const normalized = mergeAppointments(appointments || [], []);
        setMergedAppointments(normalized);
      } finally {
        setIsLoadingGoogleEvents(false);
      }
    };

    loadGoogleCalendarEvents();
  }, [appointments, currentAdvisor, userCalendarSettings]);


  // Function to check if a time slot is booked (now uses merged appointments from Google Calendar + FixFinanz) - MOVED UP
  const isTimeSlotBooked = (date: Date, timeSlot: string) => {
    if (!mergedAppointments || mergedAppointments.length === 0) return false;

    const [slotStart, slotEnd] = timeSlot.split(" - ");
    const selectedDateStr = formatDateForDB(date);

    // Check if there's any appointment that overlaps with this time slot
    return mergedAppointments.some(appointment => {
      // Skip the current appointment being edited
      if (editMode && initialData && appointment.id === initialData.id) {
        return false;
      }

      if (appointment.date === selectedDateStr && appointment.status !== 'cancelled') {
        const appointmentStart = appointment.start_time;
        const appointmentEnd = appointment.end_time || '23:59';

        // Convert all times to minutes for easy comparison
        const slotStartMinutes = convertTimeToMinutes24(slotStart);
        const slotEndMinutes = convertTimeToMinutes24(slotEnd);
        const appointmentStartMinutes = convertTimeToMinutes24(appointmentStart);
        const appointmentEndMinutes = convertTimeToMinutes24(appointmentEnd);

        // Check for overlap
        return (
          (slotStartMinutes >= appointmentStartMinutes && slotStartMinutes < appointmentEndMinutes) ||
          (slotEndMinutes > appointmentStartMinutes && slotEndMinutes <= appointmentEndMinutes) ||
          (slotStartMinutes <= appointmentStartMinutes && slotEndMinutes >= appointmentEndMinutes)
        );
      }
      return false;
    });
  };

  // Helper functions for calendar and schedule - FIXED: Use local timezone
  const isPastDate = (date: Date) => {
    const today = getStartOfDay(new Date());
    const checkDate = getStartOfDay(date);
    return checkDate < today;
  };

  const isDayOff = (date: Date) => {
    // When custom schedule is OFF, no days are off (all days available)
    if (!useCustomSchedule) return false;

    // When custom schedule is ON, check user's schedule
    if (!userCalendarSettings?.weekly_schedule) return true;

    const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const dayName = weekdays[date.getDay()];
    const schedule = userCalendarSettings.weekly_schedule.find(schedule => schedule.weekday === dayName);

    return !schedule || !schedule.is_available;
  };

  // Default schedule (7 days, 00:00-24:00)
  const defaultSchedule = useMemo(() => [
    { weekday: 'Monday', start: '00:00', end: '24:00', is_available: true },
    { weekday: 'Tuesday', start: '00:00', end: '24:00', is_available: true },
    { weekday: 'Wednesday', start: '00:00', end: '24:00', is_available: true },
    { weekday: 'Thursday', start: '00:00', end: '24:00', is_available: true },
    { weekday: 'Friday', start: '00:00', end: '24:00', is_available: true },
    { weekday: 'Saturday', start: '00:00', end: '24:00', is_available: true },
    { weekday: 'Sunday', start: '00:00', end: '24:00', is_available: true },
  ], []);

  // Find the next available date from today
  const findNextAvailableDate = useMemo(() => {
    const today = new Date();
    const checkDate = new Date(today);

    // Check up to 30 days in the future
    for (let i = 0; i < 30; i++) {
      if (!isPastDate(checkDate) && !isDayOff(checkDate)) {
        return new Date(checkDate);
      }
      checkDate.setDate(checkDate.getDate() + 1);
    }
    return null;
  }, [userCalendarSettings, useCustomSchedule]);
  const loadAppointmentsForAvailability = useCallback(async () => {
    setAppointmentsLoadError(null);
    try {
      await dispatch(fetchAllAppointments()).unwrap();
      return true;
    } catch (error: any) {
      setAppointmentsLoadError(
        String(error || "Termine konnten nicht geladen werden"),
      );
      return false;
    }
  }, [dispatch]);

  // Function to retry loading appointments
  const retryLoadAppointments = () => {
    loadAppointmentsForAvailability();
  };

  // Fetch advisor's own contacts
  useEffect(() => {
    if (!isOpen || !currentUserId) return;

    const loadAdvisorContacts = async () => {
      try {
        const response = await api.get(`/users/by-consultant/${currentUserId}`);
        const raw = Array.isArray(response.data)
          ? response.data
          : response.data?.data || [];

        // Extract user objects from the consultant-contacts response
        const contacts: User[] = raw.map((item: any) => {
          const u = item.users || item.user || item;
          return {
            id: u.id || item.user_id,
            first_name: u.first_name || '',
            last_name: u.last_name || '',
            email: u.email || u.lead_email || '',
            lead_email: u.lead_email || '',
          } as User;
        }).filter((c: User) => c.id);

        setAdvisorContacts(contacts);
      } catch (error) {
        console.error('Failed to fetch advisor contacts:', error);
        setAdvisorContacts([]);
      }
    };

    loadAdvisorContacts();
  }, [isOpen, currentUserId]);

  // Fetch initial data
  useEffect(() => {
    if (isOpen) {
      dispatch(fetchEventTypes());
      dispatch(fetchPipelines());
      loadAppointmentsForAvailability(); // Fetch appointments to check availability

      // Fetch user calendar settings
      if (currentUserId) {
        setIsSwitchLoading(true);
        dispatch(fetchUserCalendarSettings(currentUserId))
          .unwrap()
          .finally(() => {
            setIsSwitchLoading(false);
          });
      }
    }
  }, [dispatch, isOpen, currentUserId, loadAppointmentsForAvailability]);

  // Initialize useCustomSchedule from user settings
  useEffect(() => {
    if (userCalendarSettings && isOpen) {
      setUseCustomSchedule(userCalendarSettings.use_custom_schedule ?? false);
    }
  }, [userCalendarSettings, isOpen]);

  // Handle preselectedDate changes - always update when preselectedDate changes
  useEffect(() => {
    if (preselectedDate && isOpen && userCalendarSettings) {
      try {
        // Parse date string directly to avoid timezone issues
        // preselectedDate format: 'YYYY-MM-DD'
        const [year, month, day] = preselectedDate.split('-').map(Number);
        // Create date at noon to avoid timezone shifting
        const preselected = new Date(year, month - 1, day, 12, 0, 0);
        if (!isPastDate(preselected) && !isDayOff(preselected)) {
          setSelectedDate(preselected);
          setCurrentMonth(new Date(preselected.getFullYear(), preselected.getMonth(), 1));
          fetchDebugData(preselected);
        }
      } catch (error) {
        console.error('Error parsing preselected date:', error);
      }
    }
  }, [preselectedDate, isOpen, userCalendarSettings]);

  // Set initial default date only when dialog opens without a preselectedDate
  useEffect(() => {
    if (userCalendarSettings && isOpen && !preselectedDate && !selectedDate) {
      const today = new Date();
      if (!isPastDate(today) && !isDayOff(today)) {
        setSelectedDate(today);
        setCurrentMonth(new Date(today.getFullYear(), today.getMonth(), 1));
        fetchDebugData(today);
      } else {
        const nextAvailable = findNextAvailableDate;
        if (nextAvailable) {
          setSelectedDate(nextAvailable);
          setCurrentMonth(new Date(nextAvailable.getFullYear(), nextAvailable.getMonth(), 1));
          fetchDebugData(nextAvailable);
        }
      }
    }
  }, [userCalendarSettings, isOpen, preselectedDate]);

  useEffect(() => {
    if (editMode && initialData) {
      setEventName(initialData.title);
      setDescription(initialData.description || "");
      const resolvedMeetingId =
        typeof initialData.meeting_id === "object"
          ? (initialData.meeting_id as any)?.id
          : initialData.meeting_id;
      const resolvedSource =
        String(
          initialData.source ||
            initialData.meetings?.source ||
            "Phone",
        ).trim() || "Phone";
      const normalizedSource = resolvedSource.toLowerCase();
      const canonicalSource =
        normalizedSource.includes("office") || normalizedSource.includes("vor ort")
          ? "Office Location"
          : normalizedSource.includes("phone") || normalizedSource.includes("telefon")
            ? "Phone"
            : normalizedSource.includes("google") && normalizedSource.includes("meet")
              ? "Google Meet"
              : normalizedSource.includes("microsoft") || normalizedSource.includes("teams")
                ? "Microsoft Teams"
                : normalizedSource.includes("zoom")
                  ? "Zoom"
                  : resolvedSource;
      const resolvedLink = String(
        initialData.link || initialData.meeting_link || initialData.meetings?.link || "",
      ).trim();

      if (resolvedMeetingId) {
        setMeeting(String(resolvedMeetingId));
        if (initialData.meetings) {
          setSelectedMeetingData({
            ...initialData.meetings,
            id: String(resolvedMeetingId),
            source: canonicalSource,
            link: resolvedLink || initialData.meetings?.link,
            title: initialData.meetings?.title || initialData.title || "Termin",
          });
        }
      } else {
        setMeeting("__manual__");
      }
      setManualSource(canonicalSource);
      setManualLink(resolvedLink);

      const locationAddress1 = String(initialData.address1 || initialData.meetings?.address1 || "").trim();
      const locationAddress2 = String(initialData.address2 || initialData.meetings?.address2 || "").trim();
      const locationCity = String(initialData.city || initialData.meetings?.city || "").trim();
      const locationState = String(initialData.state || initialData.meetings?.state || "").trim();
      const locationZip = String(initialData.zip || initialData.meetings?.zip || "").trim();
      const locationCountry = String(initialData.country || initialData.meetings?.country || "").trim();
      const latitudeValue = Number(initialData.latitude || 0);
      const longitudeValue = Number(initialData.longitude || 0);

      if (canonicalSource === "Office Location") {
        setManualLocation({
          address1: locationAddress1,
          address2: locationAddress2,
          city: locationCity,
          state: locationState,
          zip: locationZip,
          country: locationCountry,
          latitude: Number.isFinite(latitudeValue) ? latitudeValue : 0,
          longitude: Number.isFinite(longitudeValue) ? longitudeValue : 0,
          formatted_address: locationAddress1,
        });
      } else {
        setManualLocation(null);
      }

      if (initialData.date) {
        // Parse date string directly to avoid timezone issues
        const [year, month, day] = initialData.date.split('-').map(Number);
        // Create date at noon to avoid timezone shifting
        const date = new Date(year, month - 1, day, 12, 0, 0);
        setSelectedDate(date);
        setCurrentMonth(new Date(date.getFullYear(), date.getMonth(), 1));
      }

      if (initialData.start_time && initialData.end_time) {
        // Pre-select the existing time slot so the save button is enabled
        setSelectedTimeSlot(`${initialData.start_time} - ${initialData.end_time}`);

        const startMinutes = convertTimeToMinutes(initialData.start_time);
        const endMinutes = convertTimeToMinutes(initialData.end_time);
        const duration = endMinutes - startMinutes;

        if (duration <= 30) setSelectedDuration(30);
        else if (duration <= 45) setSelectedDuration(45);
        else if (duration <= 60) setSelectedDuration(60);
        else if (duration <= 90) setSelectedDuration(90);
        else setSelectedDuration(120);
      }

      if (initialData.pipeline_id) {
        setSelectedPipeline(initialData.pipeline_id);
      }
      if (initialData.stage_id) {
        setSelectedStage(initialData.stage_id);
      }

      // Pre-populate the existing customer so validation passes
      const customerId =
        typeof initialData.customer_id === 'object'
          ? (initialData.customer_id as any)?.id
          : initialData.customer_id;
      if (customerId) setContact(String(customerId));
    }
  }, [editMode, initialData]);

  const eventTypesState = useSelector((state: RootState) => state.eventTypes);
  const [advisorContacts, setAdvisorContacts] = useState<User[]>([]);
  const { pipelines } = useSelector((state: RootState) => state.pipeline);
  const { stages } = useSelector((state: RootState) => state.stage);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  const [selectedMeetingData, setSelectedMeetingData] = useState<EventType | any | null>(null);

  // Manual event configuration (used when meeting === "__manual__")
  const [manualSource, setManualSource] = useState<string>("Phone");
  const [manualLink, setManualLink] = useState<string>("");
  const [manualLocation, setManualLocation] = useState<LocationData | null>(null);

  // Pipeline and stage state
  const [pipelineOption, setPipelineOption] = useState<'existing' | 'new'>('existing');
  const [selectedPipeline, setSelectedPipeline] = useState<string>("");
  const [selectedStage, setSelectedStage] = useState<string>("");
  const [newPipelineName, setNewPipelineName] = useState<string>("");
  const [newStageName, setNewStageName] = useState<string>("Standard");

  // Duration state
  const [selectedDuration, setSelectedDuration] = useState<number>(30);

  const [contact, setContact] = useState<string>("");
  const [isNewContact, setIsNewContact] = useState(false);

  const [email, setEmail] = useState<string>("");
  const [firstName, setFirstName] = useState<string>("");
  const [lastName, setLastName] = useState<string>("");
  const [phone, setPhone] = useState<string>("");
  const [eventName, setEventName] = useState<string>("Termin");
  const [description, setDescription] = useState<string>("");
  const descriptionEditorRef = useRef<HTMLDivElement>(null);

  // "__manual__" means: manual/custom event (no template)
  const [meeting, setMeeting] = useState<string>("__manual__");
  const isManualSelection = meeting === "__manual__";

  const colors = useMemo(
    () => [
      "#002d51",
      "#E76F51",
      "#F4A261",
      "#E9C46A",
      "#2A9D8F",
      "#264653",
      "#9B5DE5",
    ],
    []
  );
  const [appointmentColor, setAppointmentColor] = useState<string>(colors[0]);

  const getScheduleForDate = (date: Date) => {
    if (!useCustomSchedule) {
      const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      const dayName = weekdays[date.getDay()];
      return defaultSchedule.find(schedule => schedule.weekday === dayName);
    }

    if (!userCalendarSettings?.weekly_schedule) return null;
    const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const dayName = weekdays[date.getDay()];
    return userCalendarSettings.weekly_schedule.find(schedule => schedule.weekday === dayName);
  };

  const generateTimeSlotsForDate = (date: Date) => {
    // When custom schedule is OFF, use default 24/7 schedule
    if (!useCustomSchedule) {
      const slots = [];
      let currentHour = 0;
      let currentMin = 0;

      while (currentHour < 24) {
        const slotStartHour = currentHour;
        const slotStartMin = currentMin;

        // Calculate end time by adding duration
        let endHour = currentHour;
        let endMin = currentMin + selectedDuration;

        if (endMin >= 60) {
          endHour += Math.floor(endMin / 60);
          endMin = endMin % 60;
        }

        // Create time slot string with proper end time (can be 24:00)
        const startStr = `${slotStartHour.toString().padStart(2, '0')}:${slotStartMin.toString().padStart(2, '0')}`;
        const endStr = endHour === 24 && endMin === 0 
          ? '24:00' 
          : `${endHour.toString().padStart(2, '0')}:${endMin.toString().padStart(2, '0')}`;
        const timeSlot = `${startStr} - ${endStr}`;

        // Add all slots (including booked ones - they'll be marked as unavailable in the render)
        slots.push(timeSlot);

        // Move to next slot start time
        currentMin += selectedDuration;
        if (currentMin >= 60) {
          currentHour += Math.floor(currentMin / 60);
          currentMin = currentMin % 60;
        }
      }
      return slots;
    }

    // When custom schedule is ON, use user's schedule
    const schedule = getScheduleForDate(date);

    if (!schedule || !schedule.is_available || !schedule.start || !schedule.end) {
      return [];
    }

    const slots = [];
    const [startHour, startMin] = schedule.start.split(':').map(Number);
    const [endHour, endMin] = schedule.end.split(':').map(Number);

    let currentHour = startHour;
    let currentMin = startMin;

    while (currentHour < endHour || (currentHour === endHour && currentMin < endMin)) {
      const slotStartHour = currentHour;
      const slotStartMin = currentMin;

      // Calculate end time by adding duration
      let slotEndHour = currentHour;
      let slotEndMin = currentMin + selectedDuration;

      if (slotEndMin >= 60) {
        slotEndHour += Math.floor(slotEndMin / 60);
        slotEndMin = slotEndMin % 60;
      }

      // Check if slot end time exceeds schedule end time
      if (slotEndHour > endHour || (slotEndHour === endHour && slotEndMin > endMin)) {
        break;
      }

      const startStr = `${slotStartHour.toString().padStart(2, '0')}:${slotStartMin.toString().padStart(2, '0')}`;
      const endStr = slotEndHour === 24 && slotEndMin === 0 
        ? '24:00' 
        : `${slotEndHour.toString().padStart(2, '0')}:${slotEndMin.toString().padStart(2, '0')}`;
      const timeSlot = `${startStr} - ${endStr}`;

      // Add all slots (including booked ones - they'll be marked as unavailable in the render)
      slots.push(timeSlot);

      // Move to next slot start time
      currentMin += selectedDuration;
      if (currentMin >= 60) {
        currentHour += Math.floor(currentMin / 60);
        currentMin = currentMin % 60;
      }
    }

    return slots;
  };

  const generateCalendarDays = () => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    
    // FIXED: Adjust starting day to start with Monday
    // JavaScript: 0 = Sunday, 1 = Monday, ..., 6 = Saturday
    // We want Monday = 0, Tuesday = 1, ..., Sunday = 6
    let startingDayOfWeek = firstDay.getDay() - 1; // Subtract 1 to make Monday the first day
    if (startingDayOfWeek < 0) startingDayOfWeek = 6; // If negative, it was Sunday, so set to 6
    
    const days = [];

    // Add empty cells for days before the first day of month
    for (let i = 0; i < startingDayOfWeek; i++) {
      days.push(null);
    }
    
    // Add all days of the month
    for (let day = 1; day <= daysInMonth; day++) {
      days.push(new Date(year, month, day));
    }
    return days;
  };

  const calendarDays = generateCalendarDays();
  
  // Memoize time slots to ensure they recompute when appointments or settings change
  const timeSlots = useMemo(() => {
    if (!selectedDate) return [];
    return generateTimeSlotsForDate(selectedDate);
  }, [selectedDate, mergedAppointments, selectedDuration, useCustomSchedule, userCalendarSettings, editMode, initialData]);

  // Handle custom schedule toggle
  const handleCustomScheduleToggle = async (enabled: boolean) => {
    if (isSwitchLoading) return;

    setIsSwitchLoading(true);

    try {
      if (currentUserId) {
        await dispatch(updateCalendarSettings({
          use_custom_schedule: enabled
        })).unwrap();

        // Directly update the local state - don't wait for refetch
        setUseCustomSchedule(enabled);
        toast.success(
          enabled ? "Individueller Kalenderplan aktiviert" : "Individueller Kalenderplan deaktiviert"
        );
      }
    } catch (error) {
      toast.error("Einstellungen konnten nicht gespeichert werden: " + String(error));
    } finally {
      setIsSwitchLoading(false);
    }
  };

  const handleDateSelect = (date: Date) => {
    if (isPastDate(date) || isDayOff(date)) return;
    setSelectedDate(date);
    setSelectedTimeSlot(null);
    fetchDebugData(date);
  };

  const handleTimeSlotSelect = (timeSlot: string) => {
    setSelectedTimeSlot(timeSlot);
  };

  const handlePrevMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1));
  };

  const handleNextMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1));
  };

  // Pipeline options
  const pipelineOptions = useMemo(() => {
    if (!pipelines || !Array.isArray(pipelines)) {
      return [];
    }

    return pipelines.map((pipeline) => ({
      value: pipeline.id.toString(),
      label: pipeline.name,
    }));
  }, [pipelines]);

  // Stage options (filtered by selected pipeline)
  const stageOptions = useMemo(() => {
    if (!stages || !Array.isArray(stages)) {
      return [];
    }

    return stages
      .sort((a, b) => a.position - b.position)
      .map((stage) => ({
        value: stage.id,
        label: stage.name,
        color: stage.color,
      }));
  }, [stages]);

  // Fetch stages when pipeline changes
  useEffect(() => {
    if (selectedPipeline) {
      dispatch(fetchStagesByPipeline(selectedPipeline));
      setSelectedStage(""); // Reset stage when pipeline changes
    }
  }, [selectedPipeline, dispatch]);

  // Check if no pipelines exist and auto-switch to 'new' mode
  useEffect(() => {
    if (pipelines && pipelines.length === 0 && !editMode) {
      setPipelineOption('new');
    }
  }, [pipelines, editMode]);

  const customerOptions = useMemo(() => {
    if (!advisorContacts || advisorContacts.length === 0) {
      return [];
    }

    return advisorContacts.map((contact) => {
      const fullName = `${contact.first_name || ''} ${contact.last_name || ''}`.trim();
      const label = fullName || (contact as any).lead_email || contact.email || contact.id;
      return { value: contact.id, label };
    });
  }, [advisorContacts]);

  const meetingOptions = useMemo(() => {
    const templates = (eventTypesState?.eventTypes || []).filter((et: EventType) => {
      const ownerId = getEventTypeOwnerId(et);
      return ownerId ? ownerId === String(currentUserId || "") : false;
    });

    const templateOptions = templates.map((et: EventType) => {
      const place =
        et.source === "Office Location"
          ? `${et.address1 || ""}${et.city ? `, ${et.city}` : ""}`
          : et.source === "Phone"
            ? "Telefon"
            : et.link || et.source;

      return {
        value: et.id,
        label: `${et.title} • ${et.duration_minutes} Min • ${place}`,
        data: et,
      };
    });

    // Always available even if user has no templates
    const fixedOptions = [{ value: "__manual__", label: "Manuell", data: null }];

    return [...fixedOptions, ...templateOptions];
  }, [eventTypesState?.eventTypes]);


  // Sync selected template → form (duration + manual fields)
  useEffect(() => {
    if (!meeting || isManualSelection) {
      setSelectedMeetingData(null);
      return;
    }

    const selected = (eventTypesState?.eventTypes || []).find((et) => et.id === meeting);
    if (selected) {
      setSelectedMeetingData(selected);
      if (selected.duration_minutes) setSelectedDuration(selected.duration_minutes);
      setManualSource(selected.source || "Phone");
      setManualLink(selected.link ? String(selected.link) : "");
      if (selected.source === "Office Location") {
        setManualLocation({
          address1: String(selected.address1 || ""),
          address2: String(selected.address2 || ""),
          city: String(selected.city || ""),
          state: String(selected.state || ""),
          zip: String(selected.zip || ""),
          country: String(selected.country || ""),
          latitude: Number(selected.latitude || 0),
          longitude: Number(selected.longitude || 0),
          formatted_address: String(selected.address1 || ""),
        });
      } else {
        setManualLocation(null);
      }
    }
  }, [meeting, eventTypesState?.eventTypes, isManualSelection]);

  // Manual/built-in mode: keep selectedMeetingData in sync for detail rendering
  useEffect(() => {
    if (!isManualSelection) return;

    setSelectedMeetingData({
      title: "Manuell",
      source: manualSource,
      link: manualLink,
      ...(manualSource === "Office Location" && manualLocation
        ? {
            address1: manualLocation.address1,
            address2: manualLocation.address2,
            city: manualLocation.city,
            state: manualLocation.state,
            zip: manualLocation.zip,
            country: manualLocation.country,
            latitude: manualLocation.latitude,
            longitude: manualLocation.longitude,
          }
        : {}),
    });
  }, [meeting, isManualSelection, manualSource, manualLink, manualLocation]);

  const convertTimeToMinutes = (timeString: string) => {
    const [time, period] = timeString.split(" ");
    const [hours, minutes] = time.split(":").map(Number);

    let adjustedHours = hours;
    if (period === "PM" && adjustedHours < 12) adjustedHours += 12;
    if (period === "AM" && adjustedHours === 12) adjustedHours = 0;

    return adjustedHours * 60 + minutes;
  };

  useEffect(() => {
    if (isOpen) {
      const originalStyle = window.getComputedStyle(document.body).overflow;
      const scrollY = window.scrollY;

      document.body.style.position = "fixed";
      document.body.style.top = `-${scrollY}px`;
      document.body.style.width = "100%";
      document.body.style.overflow = "hidden";

      return () => {
        document.body.style.position = "";
        document.body.style.top = "";
        document.body.style.width = "";
        document.body.style.overflow = originalStyle;
        window.scrollTo(0, scrollY);
      };
    }
  }, [isOpen]);

  // Reset selectedDate when dialog closes to ensure fresh state on next open
  useEffect(() => {
    if (!isOpen) {
      setSelectedDate(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const editor = descriptionEditorRef.current;
    if (!editor) return;
    const next = description || "";
    if (editor.innerHTML === next) return;
    editor.innerHTML = next;
  }, [isOpen, description]);

  if (!isOpen) return null;

  const handleOverlayClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  const convertTo24HourFormat = (timeString: string) => {
    if (!timeString) return "";

    const [start] = timeString.split(" - ");
    return start;
  };

  const toggleContactMode = (newContactMode: boolean) => {
    setIsNewContact(newContactMode);
    if (newContactMode) {
      setContact("");
    } else {
      setEmail("");
      setFirstName("");
      setLastName("");
      setPhone("");
    }
  };
  const normalizeRichTextDescription = (rawDescription?: string | null) => {
    const html = String(rawDescription ?? "").trim();
    if (!html) return "";

    const plainText = html
      .replace(/<[^>]*>/g, "")
      .replace(/&nbsp;/g, " ")
      .trim();

    return plainText ? html : "";
  };

  const handleMeetingChange = (meetingId: string) => {
    setMeeting(meetingId);

    if (meetingId === "__manual__") return;

    const selectedEventType = (eventTypesState?.eventTypes || []).find(
      (et: EventType) => et.id === meetingId
    );

    if (!selectedEventType) return;
    setDescription(normalizeRichTextDescription(selectedEventType.description));
  };

  const handleBookAppointment = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedDate || !selectedTimeSlot) {
      toast.error('Bitte wählen Sie Datum und Uhrzeit aus');
      return;
    }

    // Validation
    if (pipelineOption === 'existing') {
      if (!selectedPipeline || !selectedStage) {
        toast.error('Bitte wählen Sie eine Pipeline und Stage aus');
        return;
      }
    } else {
      if (!newPipelineName.trim()) {
        toast.error('Bitte geben Sie einen Pipeline-Namen ein');
        return;
      }
    }

    if (!isNewContact && !contact) {
      toast.error('Bitte wählen Sie einen Kontakt aus');
      return;
    }

    if (isNewContact && !email) {
      toast.error('Bitte geben Sie eine E-Mail-Adresse ein');
      return;
    }

    const [startTime, endTime] = selectedTimeSlot.split(" - ");
    const formattedStartTime = convertTo24HourFormat(startTime);
    const formattedEndTime = convertTo24HourFormat(endTime);

    setIsLoading(true);

    // Calculate appointment duration in minutes
    const calculateAppointmentDuration = (): number => {
      const [slotStart, slotEnd] = selectedTimeSlot.split(" - ");
      const [startHour, startMinute] = slotStart.split(':').map(Number);
      const [endHour, endMinute] = slotEnd.split(':').map(Number);
      const startTotalMinutes = startHour * 60 + startMinute;
      const endTotalMinutes = endHour * 60 + endMinute;
      return endTotalMinutes - startTotalMinutes;
    };
    const appointmentDuration = calculateAppointmentDuration();

    const appointmentData = {
      title: eventName || "Termin",
      description: description || "",
      date: formatDateForDB(selectedDate), // FIXED: Use the corrected date formatting
      start_time: formattedStartTime,
      end_time: formattedEndTime,
      meeting_id: !isManualSelection ? meeting : undefined,
      source: isManualSelection ? manualSource : selectedMeetingData?.source,
      link: isManualSelection ? manualLink || undefined : undefined,
      ...(isManualSelection && manualSource === "Office Location" && manualLocation
        ? {
            address1: manualLocation.address1,
            address2: manualLocation.address2,
            city: manualLocation.city,
            state: manualLocation.state,
            zip: manualLocation.zip,
            country: manualLocation.country,
            latitude: String(manualLocation.latitude),
            longitude: String(manualLocation.longitude),
          }
        : {}),
      customer_id: isNewContact ? undefined : contact,
      email: isNewContact ? email : undefined,
      first_name: isNewContact ? firstName : undefined,
      last_name: isNewContact ? lastName : undefined,
      phone: isNewContact ? phone : undefined,
      // Pipeline and stage handling
      ...(pipelineOption === 'existing'
        ? {
          pipeline_id: selectedPipeline,
          stage_id: selectedStage
        }
        : {
          new_pipeline_name: newPipelineName,
          new_stage_name: newStageName || 'Standard',
          pipeline_source: 'Manuell hinzugefügt'
        }
      ),
      // Google Calendar sync fields
      sync_to_google_calendar: true,
      appointment_duration: appointmentDuration,
      calendar_event_title: `${eventName || "Termin"} - Beratung`,
      ...(editMode && initialData && { id: initialData.id }),
    };

    try {
      if (editMode && initialData && initialData.id) {
        // Strip fields that are not DB columns before sending the update
        const {
          sync_to_google_calendar: _s,
          calendar_event_title: _c,
          advisor_user_id: _a,
          new_pipeline_name: _np,
          new_stage_name: _ns,
          pipeline_source: _ps,
          pipeline_id: _pi,
          stage_id: _si,
          company_id: _co,
          id: _id,
          ...editData
        } = appointmentData as any;

        const result = await dispatch(
          updateAppointment({
            id: initialData.id,
            appointmentData: editData as any,
          })
        ).unwrap();

        toast.success("Termin erfolgreich aktualisiert!");

        // Refresh appointments list to update availability
        await loadAppointmentsForAvailability();


        setTimeout(() => {
          onBookAppointment(result);
          resetFormFields();
          onClose();
        }, 100);
      } else {
        const result = await dispatch(createAppointment(appointmentData as any)).unwrap();

        // Track Google Calendar sync status
        if (result?.id || result?.appointment?.id) {
          try {
            const appointmentId = result.id || result.appointment?.id;
            const syncTracker = createSyncTracker(appointmentId, result);
            saveSyncTracker(syncTracker);
          } catch (error) {
            console.error("Failed to track sync status:", error);
          }
        }

        toast.success("Neuer Termin erfolgreich erstellt!");

        // Refresh appointments list to update availability
        await loadAppointmentsForAvailability();

        setTimeout(() => {
          onBookAppointment(result);
          resetFormFields();
          onClose();
        }, 1200);
      }
    } catch (error: any) {
      const errorMessage =
        error ||
        "Fehler beim Erstellen des Termins. Bitte versuchen Sie es erneut.";
      toast.error(errorMessage);
      console.error("Failed to create/update appointment:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const resetFormFields = () => {
    setEmail("");
    setFirstName("");
    setLastName("");
    setPhone("");
    setSelectedTimeSlot(null);
    setSelectedDate(null);
    setMeeting("__manual__");
    setSelectedMeetingData(null);
    setManualSource("Phone");
    setManualLink("");
    setManualLocation(null);
    setEventName("Termin");
    setDescription("");
    setIsNewContact(false);
    setContact("");
    setIsLoading(false);
    setSelectedPipeline("");
    setSelectedStage("");
    setPipelineOption('existing');
    setNewPipelineName("");
    setNewStageName("Standard");
    setSelectedDuration(30);
  };

  const renderMeetingLocationDetails = () => {
    if (!selectedMeetingData) return null;

    if (
      selectedMeetingData.source === "Office Location" &&
      selectedMeetingData
    ) {
      const { address1, address2, city, state, zip, country } = selectedMeetingData;

      // Avoid rendering an "empty" address card (e.g. manual mode before a map location is selected)
      const hasAnyAddress = Boolean(address1 || address2 || city || state || zip || country);
      if (!hasAnyAddress) return null;

      return (
        <div className="mt-3 p-4 bg-gray-50 rounded-xl text-sm border-l-4 border-[#002d51]">
          <div className="flex items-center space-x-2 mb-2">
            <FaMapMarkerAlt className="text-[#002d51]" />
            <p className="font-semibold text-[#002d51]">
              {selectedMeetingData.title}
            </p>
          </div>
          <div className="ml-6 text-gray-600 space-y-1">
            <p>{address1}</p>
            {address2 && <p>{address2}</p>}
            <p>
              {city}, {state} {zip}
            </p>
            <p>{country}</p>
          </div>
        </div>
      );
    } else if (selectedMeetingData.link) {
      return (
        <div className="mt-3 p-4 bg-gray-50 rounded-xl text-sm border-l-4 border-[#002d51]">
          <div className="flex items-center space-x-2 mb-2">
            <FaEnvelope className="text-[#002d51]" />
            <p className="font-semibold text-[#002d51]">
              {selectedMeetingData.title}
            </p>
          </div>
          <p className="ml-6 text-blue-600 truncate">
            {selectedMeetingData.link}
          </p>
        </div>
      );
    }

    return null;
  };

  return (
    <>
      <ToastContainer
        position="top-right"
        autoClose={3000}
        hideProgressBar={false}
        newestOnTop
        closeOnClick
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
        theme="light"
      />
      <div
        className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"
        onClick={handleOverlayClick}
      >
        {/* Reduced modal width from max-w-5xl to max-w-4xl */}
        <div
          className="bg-white rounded-3xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="bg-[#002d51] p-6 relative">
            <button
              onClick={onClose}
              className="absolute top-4 right-4 text-white hover:text-gray-300 transition-colors"
            >
              <FaTimes size={20} />
            </button>

            <div className="text-center">
              <div className="bg-white bg-opacity-20 rounded-full w-12 h-12 flex items-center justify-center mx-auto mb-3">
                <FaCalendarAlt size={24} className="text-white" />
              </div>
              <h2 className="text-xl font-semibold text-white">
                {editMode ? "Beratung bearbeiten" : "Beratung erstellen"}
              </h2>
            </div>
          </div>

          {/* Form Content */}
          <form
            onSubmit={handleBookAppointment}
            className="p-6 overflow-y-auto max-h-[calc(90vh-120px)]"
          >
            {/* Appointments Loading Error Warning */}
            {appointmentsLoadError && (
              <div className="mb-6 bg-red-50 border border-red-300 rounded-xl p-4">
                <div className="flex items-start gap-3">
                  <div className="flex-shrink-0 text-red-600 text-xl">⚠️</div>
                  <div className="flex-1">
                    <h3 className="font-bold text-red-800 text-sm mb-1">
                      Appointments Failed to Load
                    </h3>
                    <p className="text-red-700 text-xs mb-2">
                      The system could not load existing appointments from the backend.
                    </p>
                    <p className="text-red-600 text-xs font-semibold mb-3">
                      ⚠️ Warning: Time slot filtering is disabled. You may accidentally create double-bookings!
                    </p>
                    <div className="bg-red-100 border border-red-200 rounded p-2 mb-3">
                      <p className="text-xs text-red-800">
                        <strong>Error Details:</strong> {appointmentsLoadError}
                      </p>
                      <p className="text-xs text-red-700 mt-1">
                        <strong>Loaded Appointments:</strong> {appointments?.length || 0} (should be more than 0 if appointments exist)
                      </p>
                      <p className="text-xs text-red-700 mt-1">
                        <strong>Merged Appointments:</strong> {mergedAppointments.length}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={retryLoadAppointments}
                      disabled={isLoadingAppointments}
                      className="bg-red-600 hover:bg-red-700 text-white text-xs font-medium px-4 py-2 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isLoadingAppointments ? '🔄 Loading...' : '🔄 Retry Loading Appointments'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Contact Mode Toggle */}
            {!editMode && (
              <div className="flex gap-3 mb-6">
                <button
                  type="button"
                  className={`flex-1 py-3 px-4 font-medium transition-colors rounded-xl ${
                    !isNewContact
                      ? "bg-[#002d51] text-white"
                      : "bg-gray-50 text-gray-600 hover:bg-gray-100 border border-gray-200"
                  }`}
                  onClick={() => toggleContactMode(false)}
                >
                  Bestehende Kontakte
                </button>
                <button
                  type="button"
                  className={`flex-1 py-3 px-4 font-medium transition-colors flex items-center justify-center space-x-2 rounded-xl ${
                    isNewContact
                      ? "bg-[#002d51] text-white"
                      : "bg-gray-50 text-gray-600 hover:bg-gray-100 border border-gray-200"
                  }`}
                  onClick={() => toggleContactMode(true)}
                >
                  <FaUser size={14} />
                  <span>Neuer Kontakt</span>
                </button>
              </div>
            )}

            <div className="space-y-6">
              {/* Event Type (move to top) */}
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700 flex items-center space-x-2">
                  <FaMapMarkerAlt className="text-[#002d51]" />
                  <span>Ereignistyp</span>
                </label>
                <SearchableDropdown
                  showSearchbar={true}
                  label=""
                  options={meetingOptions}
                  value={meeting}
                  onChange={handleMeetingChange}
                  placeholder="Ereignistyp auswählen"
                />
                {renderMeetingLocationDetails()}
              </div>

              {/* Event Name */}
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700">Terminname</label>
                <input
                  type="text"
                  placeholder="Terminbestätigung"
                  value={eventName}
                  onChange={(e) => setEventName(e.target.value)}
                  className="w-full border border-gray-300 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-[#002d51] focus:border-transparent"
                />
              </div>

              {/* Pipeline & Stage Selection - SINGLE LINE */}
              <div className="space-y-2 p-4 bg-blue-50 rounded-xl border border-blue-200">
                <label className="text-sm font-medium text-gray-700 flex items-center space-x-2">
                  <HiOutlineViewGridAdd className="text-[#002d51]" />
                  <span>Pipeline & Stage</span>
                </label>

                {/* Pipeline Option Selection */}
                <div className="flex gap-4 mb-4">
                  <label className="flex items-center cursor-pointer">
                    <input
                      type="radio"
                      value="existing"
                      checked={pipelineOption === 'existing'}
                      onChange={(e) => setPipelineOption(e.target.value as 'existing' | 'new')}
                      disabled={pipelineOptions.length === 0}
                      className="mr-2"
                    />
                    <span className={pipelineOptions.length === 0 ? 'text-gray-400' : 'text-gray-700'}>
                      Bestehende Pipeline verwenden
                    </span>
                  </label>
                  <label className="flex items-center cursor-pointer">
                    <input
                      type="radio"
                      value="new"
                      checked={pipelineOption === 'new'}
                      onChange={(e) => setPipelineOption(e.target.value as 'existing' | 'new')}
                      className="mr-2"
                    />
                    <span className="text-gray-700">Neue Pipeline erstellen</span>
                  </label>
                </div>

                {pipelineOptions.length === 0 && pipelineOption === 'existing' && (
                  <div className="bg-yellow-50 border border-yellow-200 rounded-md p-3 mb-4">
                    <div className="flex items-center gap-2">
                      <span className="text-yellow-800 text-sm">
                        Keine Pipelines vorhanden. Bitte erstellen Sie eine neue Pipeline.
                      </span>
                    </div>
                  </div>
                )}

                {pipelineOption === 'existing' ? (
                  <div className="flex gap-3 items-end">
                    {/* Pipeline Selection */}
                    <div className="flex-1 space-y-1">
                      <SearchableDropdown
                        showSearchbar={true}
                        label=""
                        options={pipelineOptions}
                        value={selectedPipeline}
                        onChange={setSelectedPipeline}
                        placeholder="Pipeline wählen..."
                      />
                    </div>

                    {/* Stage Selection */}
                    <div className="flex-1 space-y-1">
                      <SearchableDropdown
                        showSearchbar={true}
                        label=""
                        options={stageOptions}
                        value={selectedStage}
                        onChange={setSelectedStage}
                        placeholder={
                          selectedPipeline
                            ? "Stage wählen..."
                            : "Erst Pipeline wählen"
                        }
                        disabled={!selectedPipeline || stageOptions.length === 0}
                      />
                    </div>
                  </div>
                ) : (
                    <div className="flex gap-3 items-end">
                    {/* New Pipeline Name */}
                      <div className="flex-1">
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Pipeline Name *
                      </label>
                      <input
                        type="text"
                        value={newPipelineName}
                        onChange={(e) => setNewPipelineName(e.target.value)}
                        placeholder="Pipeline-Name eingeben"
                        className="w-full border border-gray-300 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-[#002d51] focus:border-transparent"
                      />
                    </div>

                    {/* New Stage Name */}
                      <div className="flex-1">
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Stage Name *
                      </label>
                      <input
                        type="text"
                        value={newStageName}
                        onChange={(e) => setNewStageName(e.target.value)}
                        placeholder="Stage-Name eingeben"
                        className="w-full border border-gray-300 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-[#002d51] focus:border-transparent"
                      />
                    </div>
                  </div>
                )}

                {selectedPipeline && stageOptions.length === 0 && pipelineOption === 'existing' && (
                  <p className="text-xs text-gray-500 mt-1">
                    Keine Stages für diese Pipeline verfügbar
                  </p>
                )}
              </div>

              {/* Contact Selection */}
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700 flex items-center space-x-2">
                  <FaUser className="text-[#002d51]" />
                  <span>
                    {editMode
                      ? "Kontaktname"
                      : isNewContact
                        ? "Neue Kontaktinformationen"
                        : "Kontakt auswählen"}
                  </span>
                </label>
                {isNewContact ? (
                  <div className="space-y-3">
                    {/* Email and Phone in SINGLE LINE */}
                    <div className="flex gap-3">
                      <div className="flex-1">
                        <div className="flex items-center space-x-2 mb-1">
                          <FaEnvelope className="text-gray-400" size={14} />
                          <label className="text-sm text-gray-600">E-Mail *</label>
                        </div>
                        <input
                          type="email"
                          placeholder="E-Mail-Adresse eingeben"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="w-full border border-gray-300 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-[#002d51] focus:border-transparent"
                        />
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center space-x-2 mb-1">
                          <FaPhone className="text-gray-400" size={14} />
                          <label className="text-sm text-gray-600">Telefon</label>
                        </div>
                        <input
                          type="tel"
                          placeholder="Telefonnummer"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          className="w-full border border-gray-300 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-[#002d51] focus:border-transparent"
                        />
                      </div>
                    </div>

                    {/* First Name and Last Name in SINGLE LINE */}
                    <div className="flex gap-3">
                      <div className="flex-1">
                        <input
                          type="text"
                          placeholder="Vorname"
                          value={firstName}
                          onChange={(e) => setFirstName(e.target.value)}
                          className="w-full border border-gray-300 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-[#002d51] focus:border-transparent"
                        />
                      </div>
                      <div className="flex-1">
                        <input
                          type="text"
                          placeholder="Nachname"
                          value={lastName}
                          onChange={(e) => setLastName(e.target.value)}
                          className="w-full border border-gray-300 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-[#002d51] focus:border-transparent"
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <SearchableDropdown
                    showSearchbar={false}
                    label=""
                    options={customerOptions}
                    value={contact}
                    onChange={setContact}
                    placeholder="Kontakt auswählen"
                  />
                )}
              </div>

              {/* Duration Selection */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium text-gray-700 flex items-center gap-2">
                    <FaClock size={16} />
                    Dauer
                  </label>
                </div>
                {isManualSelection ? (
                  <div className="flex gap-2 flex-wrap">
                    {[30, 45, 60, 90, 120].map((mins) => (
                      <button
                        key={mins}
                        type="button"
                        onClick={() => setSelectedDuration(mins)}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                          selectedDuration === mins
                            ? "bg-[#002d51] text-white"
                            : "bg-white border border-gray-300 text-gray-700 hover:bg-gray-50"
                        }`}
                      >
                        {mins} Min
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="text-sm text-gray-700">{selectedDuration} Min</div>
                )}
              </div>

              {/* Calendar and Time Slots Section */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Calendar Section */}
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-700">Datum auswählen</label>

                  <div className="p-3 bg-white shadow-sm border border-gray-200 rounded-xl">
                    {/* Month Navigation */}
                    <div className="flex items-center justify-between mb-2">
                      <button
                        type="button"
                        onClick={handlePrevMonth}
                        className="p-1.5 hover:bg-gray-100 rounded-full transition-colors"
                      >
                        <ChevronLeft size={18} />
                      </button>
                      <h3 className="text-sm font-semibold text-[#002d51]">
                        {currentMonth.toLocaleDateString("de-DE", {
                          month: "long",
                          year: "numeric",
                        })}
                      </h3>
                      <button
                        type="button"
                        onClick={handleNextMonth}
                        className="p-1.5 hover:bg-gray-100 rounded-full transition-colors"
                      >
                        <ChevronRight size={18} />
                      </button>
                    </div>

                    {/* Calendar Grid - FIXED: Week starts with Monday */}
                    <div className="grid grid-cols-7 gap-1">
                      {["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map((day) => (
                        <div
                          key={day}
                          className="text-center text-[11px] font-medium text-gray-600 py-1"
                        >
                          {day}
                        </div>
                      ))}

                      {calendarDays.map((day, index) => {
                        if (!day)
                          return <div key={`empty-${index}`} className="aspect-square" />;

                        const isSelected =
                          selectedDate?.toDateString() === day.toDateString();
                        const isPast = isPastDate(day);
                        const isOff = isDayOff(day);
                        const isDisabled = isPast || isOff;

                        return (
                          <button
                            key={index}
                            type="button"
                            onClick={() => handleDateSelect(day)}
                            disabled={isDisabled}
                            className={`aspect-square rounded-full text-[11px] font-medium transition-colors focus:outline-none focus:ring-0 border-0
                                  ${isSelected
                                ? "bg-[#002d51] text-white"
                                : isDisabled
                                  ? "bg-white text-gray-300 cursor-not-allowed"
                                  : "bg-white text-[#002d51] hover:bg-gray-100"
                              }`}
                          >
                            {day.getDate()}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Time Slot Section */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-medium text-gray-700">
                      Verfügbare Zeitslots
                    </label>
                    <button
                      type="button"
                      onClick={() => !isSwitchLoading && handleCustomScheduleToggle(!useCustomSchedule)}
                      disabled={isSwitchLoading}
                      className={`relative h-8 w-16 rounded-lg transition-colors duration-200 focus:outline-none ${useCustomSchedule ? 'bg-[#002d51]' : 'bg-gray-300'
                        } ${isSwitchLoading ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
                    >
                      <div className={`absolute top-1 h-6 w-7 bg-white rounded-md shadow-lg transition-all duration-200 flex items-center justify-center text-xs font-medium ${useCustomSchedule ? 'left-9 text-[#002d51]' : 'left-1 text-gray-600'
                        }`}>
                        {isSwitchLoading ? '...' : useCustomSchedule ? 'AN' : 'AUS'}
                      </div>
                    </button>
                  </div>

                  {(isLoadingGoogleEvents || isLoadingAppointments) ? (
                    <div className="border border-gray-200 rounded-xl p-6 bg-white flex items-center justify-center min-h-[380px]">
                      <div className="text-center">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#002d51] mx-auto mb-2"></div>
                        <p className="text-gray-500 text-sm">Lade verfügbare Termine...</p>
                      </div>
                    </div>
                  ) : selectedDate ? (
                    timeSlots.length > 0 ? (
                      <div className="border border-gray-200 rounded-xl p-6 max-h-[380px] overflow-y-auto bg-white">
                        <div className="text-xs text-gray-600 mb-3 font-medium">
                          {selectedDate.toLocaleDateString("de-DE", {
                            weekday: "long",
                            day: "numeric",
                            month: "long",
                          })}
                          {!useCustomSchedule && (
                            <span className="ml-2 text-green-600">(24/7 verfügbar)</span>
                          )}
                        </div>
                        <div className="space-y-2">
                          {timeSlots
                            .filter((timeSlot) => !isTimeSlotBooked(selectedDate, timeSlot))
                            .length > 0 ? (
                            timeSlots
                              .filter((timeSlot) => !isTimeSlotBooked(selectedDate, timeSlot))
                              .map((timeSlot) => (
                                <button
                                  key={timeSlot}
                                  type="button"
                                  onClick={() => handleTimeSlotSelect(timeSlot)}
                                  className={`w-full px-3 py-2.5 text-sm font-medium rounded-lg transition-colors text-left ${
                                    selectedTimeSlot === timeSlot
                                      ? "bg-[#002d51] text-white"
                                      : "bg-gray-50 text-gray-700 hover:bg-blue-50"
                                  }`}
                                >
                                  {timeSlot.split(" - ")[0]}
                                </button>
                              ))
                          ) : (
                            <p className="text-gray-500 text-sm text-center py-4">Keine Zeitslots verfügbar</p>
                          )}
                        </div>
                      </div>
                    ) : timeSlots.length === 0 ? (
                      <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4">
                        <p className="text-yellow-800 text-sm">
                          Dieser Tag ist vollständig gebucht. Bitte wählen Sie einen anderen Tag.
                        </p>
                      </div>
                    ) : (
                      <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4">
                        <p className="text-yellow-800 text-sm">
                          Dieser Tag ist nicht verfügbar. Bitte wählen Sie einen anderen Tag.
                        </p>
                      </div>
                    )
                  ) : (
                    <div className="border border-gray-200 rounded-xl p-4 bg-gray-50 flex items-center justify-center min-h-[380px]">
                      <p className="text-gray-500 text-sm text-center">
                        Lade verfügbare Termine...
                      </p>
                    </div>
                  )}
                </div>

              </div>


              {/* Manual configuration */}
              {isManualSelection && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-700">Ort / Kanal</label>
                    <select
                      value={manualSource}
                      onChange={(e) => setManualSource(e.target.value)}
                      className="w-full border border-gray-300 rounded-xl px-4 py-3"
                    >
                      <option value="Phone">Telefon</option>
                      <option value="Zoom">Zoom</option>
                      <option value="Google Meet">Google Meet</option>
                      <option value="Microsoft Teams">Microsoft Teams</option>
                      <option value="Office Location">Vor Ort</option>
                    </select>
                  </div>

                  {(manualSource === "Zoom" || manualSource === "Google Meet" || manualSource === "Microsoft Teams") && (
                    <div className="space-y-2">
                      <label className="text-sm font-medium text-gray-700">Link</label>
                      <input
                        type="url"
                        value={manualLink}
                        onChange={(e) => setManualLink(e.target.value)}
                        className="w-full border border-gray-300 rounded-xl px-4 py-3"
                        placeholder="https://..."
                      />
                    </div>
                  )}

                  {manualSource === "Office Location" && (
                    <div className="lg:col-span-2 space-y-2">
                      <label className="text-sm font-medium text-gray-700">Vor Ort</label>
                      <div className="h-72 border border-gray-200 rounded-xl overflow-hidden">
                        <Map
                          onSelectLocation={(loc: LocationData) => setManualLocation(loc)}
                          initialLocation={manualLocation || undefined}
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Description */}
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700 flex items-center space-x-2">
                  <FaFileAlt className="text-[#002d51]" />
                  <span>Terminbeschreibung</span>
                </label>
                <div className="relative">
                  {!description
                    .replace(/<[^>]*>/g, "")
                    .replace(/&nbsp;/g, " ")
                    .trim() && (
                    <div className="absolute top-3 left-4 text-gray-400 pointer-events-none text-sm">
                      Schreiben Sie eine benutzerdefinierte Einladung...
                    </div>
                  )}
                  <div
                    ref={descriptionEditorRef}
                    contentEditable
                    suppressContentEditableWarning
                    onInput={(e) => {
                      const html = (e.currentTarget as HTMLDivElement).innerHTML;
                      setDescription(normalizeRichTextDescription(html));
                    }}
                    className="w-full border border-gray-300 rounded-xl px-4 py-3 min-h-24 focus:outline-none focus:ring-2 focus:ring-[#002d51] focus:border-transparent leading-relaxed [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:ml-1"
                  />
                </div>
              </div>

              {/* Color Selection */}
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700">
                  Terminfarbe
                </label>
                <div className="flex flex-wrap gap-3">
                  {colors.map((color) => (
                    <button
                      type="button"
                      key={color}
                      onClick={() => setAppointmentColor(color)}
                      className={`w-8 h-8 rounded-full transition-transform ${
                        appointmentColor === color
                          ? "ring-2 ring-offset-2 ring-gray-400 scale-110"
                          : "hover:scale-105"
                      }`}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
              </div>

              {/* Selected Appointment Summary */}
              {selectedDate && selectedTimeSlot && (
                <div className="bg-blue-50 border-l-4 border-[#002d51] rounded-lg p-4">
                  <div className="flex items-start gap-3">
                    <FaCalendarAlt className="text-[#002d51] mt-0.5 flex-shrink-0" size={20} />
                    <div className="flex-1">
                      <h4 className="font-semibold text-gray-900 mb-2">Ausgewählter Termin</h4>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-sm">
                        <div>
                          <span className="text-gray-600">Datum:</span>
                          <p className="font-medium text-gray-900">{selectedDate.toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' })}</p>
                        </div>
                        <div>
                          <span className="text-gray-600">Startzeit:</span>
                          <p className="font-medium text-gray-900">{selectedTimeSlot.split(" - ")[0]} Uhr</p>
                        </div>
                        <div>
                          <span className="text-gray-600">Endzeit:</span>
                          <p className="font-medium text-gray-900">{selectedTimeSlot.split(" - ")[1]} Uhr</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex space-x-3 mt-8 pt-6 border-t border-gray-200">
              <button
                type="button"
                onClick={onClose}
                disabled={isLoading}
                className={`flex-1 py-3 px-4 bg-gray-100 text-gray-700 rounded-xl font-medium hover:bg-gray-200 transition-colors ${
                  isLoading ? "opacity-50 cursor-not-allowed" : ""
                }`}
              >
                Schließen
              </button>
              <button
                type="submit"
                disabled={!selectedDate || !selectedTimeSlot || isLoading}
                className={`flex-1 py-3 px-4 bg-[#002d51] text-white rounded-xl font-medium hover:bg-[#003d61] transition-colors flex items-center justify-center space-x-2 ${
                  !selectedDate || !selectedTimeSlot || isLoading
                    ? "opacity-50 cursor-not-allowed"
                    : ""
                }`}
              >
                {isLoading ? (
                  <>
                    <svg
                      className="animate-spin h-4 w-4 text-white"
                      xmlns="http://www.w3.org/2000/svg"
                      fill="none"
                      viewBox="0 0 24 24"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      ></circle>
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                      ></path>
                    </svg>
                    <span>{editMode ? "Speichern..." : "Erstellen..."}</span>
                  </>
                ) : (
                  <span>
                    {editMode ? "Änderungen speichern" : "Termin buchen"}
                  </span>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </>
  );
};

export default ConsultationDialog;