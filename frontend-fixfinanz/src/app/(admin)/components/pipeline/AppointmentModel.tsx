/* eslint-disable  @typescript-eslint/no-explicit-any */
import React, { useState, useEffect, useMemo, useRef } from "react";
import dynamic from "next/dynamic";
import { X, Phone, Video, ChevronLeft, ChevronRight, Calendar, Clock, MapPin } from "lucide-react";
import { useDispatch, useSelector } from "react-redux";
import type { AppDispatch, RootState } from "@/redux/store";
import { createAppointment, fetchAllAppointments } from "@/redux/slices/appointmentsSlice";
import { fetchUserCalendarSettings } from "@/redux/slices/calendarSettingsSlice";
import { fetchPipelineNotificationTemplates } from "@/redux/slices/notificationTemplateSlice";
import { updateCalendarSettings } from "@/redux/slices/calendarSettingsSlice";
import { fetchEventTypeById, fetchEventTypes, getEventTypeOwnerId, type EventType } from "@/redux/slices/eventTypesSlice";
import SearchableDropdown from "@/components/dashboard-sections/Dropdown";
import { LocationData } from "../Map";

const Map = dynamic(() => import("../Map"), { ssr: false });
import { toast } from "react-toastify";
import {
  fetchGoogleCalendarEvents,
  mergeAppointments,
  getCalendarDateRange,
  type NormalizedAppointment,
} from "@/utils/googleCalendarUtils";
import { createSyncTracker, saveSyncTracker } from "@/utils/appointmentSyncUtils";
import { fetchAdvisorByUserId } from "@/redux/slices/advisorsSlice";

interface AppointmentModelProps {
  isOpen: boolean;
  onClose: () => void;
  emailContact: string;
  nameContact: string;
  idContact: string;
  pipelineId: string;
  stageId: string;
  userId: string;
}

const AppointmentModel: React.FC<AppointmentModelProps> = ({
  isOpen,
  onClose,
  emailContact,
  nameContact,
  idContact,
  pipelineId,
  stageId,
  userId,
}) => {
  const dispatch = useDispatch<AppDispatch>();
  const { userCalendarSettings } = useSelector((state: RootState) => state.calendarSettings);
  const { pipelineTemplates } = useSelector((state: RootState) => state.notificationTemplateFilters);
  const eventTypesState = useSelector((state: RootState) => state.eventTypes);
  const appointments = useSelector((state: RootState) => state.appointments.allAppointments);
  const currentUserId = userId; // Use the userId prop

  // State for merged appointments (FixFinanz + Google Calendar)
  const [mergedAppointments, setMergedAppointments] = useState<NormalizedAppointment[]>([]);
  const [isLoadingGoogleEvents, setIsLoadingGoogleEvents] = useState(false);
  const [currentAdvisor, setCurrentAdvisor] = useState<any>(null);

  const [appointmentType, setAppointmentType] = useState<"Telefonisch" | "Video-Call" | "Vor Ort">("Video-Call");
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [selectedTimeSlot, setSelectedTimeSlot] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [email, setEmail] = useState(emailContact);
  const [subject, setSubject] = useState(`${nameContact} - Deal`);
  const [description, setDescription] = useState("");
  const descriptionEditorRef = useRef<HTMLDivElement>(null);
  const [eventName, setEventName] = useState(nameContact);
  const [isLoading, setIsLoading] = useState(false);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [duration, setDuration] = useState(30);
  const [useCustomSchedule, setUseCustomSchedule] = useState(false);
  const [isSwitchLoading, setIsSwitchLoading] = useState(false);
  // Event type selection
  // - "__manual__" means: manual/custom event (no template)
  const [meeting, setMeeting] = useState("__manual__");
  const [selectedMeetingData, setSelectedMeetingData] = useState<any>(null);

  // Manual event configuration (used when meeting === "__manual__")
  const [manualSource, setManualSource] = useState<string>("Phone");
  const [manualLink, setManualLink] = useState<string>("");
  const [manualLocation, setManualLocation] = useState<LocationData | null>(null);
  const decodeHtmlEntities = (html: string): string => {
    if (typeof window === "undefined") return String(html || "");
    const textarea = document.createElement("textarea");
    textarea.innerHTML = String(html || "");
    return textarea.value;
  };
  const decodeHtmlEntitiesDeep = (html: string, maxPasses: number = 3): string => {
    let current = String(html || "");
    for (let i = 0; i < maxPasses; i++) {
      const decoded = decodeHtmlEntities(current);
      if (decoded === current) break;
      current = decoded;
    }
    return current;
  };
  const sanitizeRichHtml = (html: string): string =>
    String(html || "")
      .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
      .replace(/\son\w+="[^"]*"/gi, "")
      .replace(/\son\w+='[^']*'/gi, "")
      .replace(/\s(href|src)=["']\s*javascript:[^"']*["']/gi, "");
  const normalizeRichTextDescription = (rawDescription?: string | null): string => {
    const decoded = decodeHtmlEntitiesDeep(String(rawDescription ?? ""));
    const safeHtml = sanitizeRichHtml(decoded).trim();
    if (!safeHtml) return "";

    const plainText = safeHtml
      .replace(/<[^>]*>/g, " ")
      .replace(/&nbsp;/gi, " ")
      .replace(/\u00a0/g, " ")
      .trim();

    return plainText ? safeHtml : "";
  };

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
      } catch (error) {
        console.error("Error loading Google Calendar events:", error);
        // Fall back to just FixFinanz appointments on error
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

  // Helper function to replace placeholders with actual data
  const replacePlaceholders = (text: string) => {
    if (!text) return text;

    const replacements: Record<string, string> = {
      '[customer_name]': nameContact,
      '[customer_email]': emailContact,
      '[appointment_date]': selectedDate ? selectedDate.toLocaleDateString('de-DE', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      }) : '[Datum wird nach Auswahl angezeigt]',
      '[appointment_time]': startTime && endTime ? `${startTime} - ${endTime} Uhr` : '[Zeit wird nach Auswahl angezeigt]',
      '[appointment_start_time]': startTime || '[Startzeit wird nach Auswahl angezeigt]',
      '[appointment_end_time]': endTime || '[Endzeit wird nach Auswahl angezeigt]',
      '[appointment_type]': appointmentType === "Video-Call" ? "Video-Beratung" : appointmentType === "Vor Ort" ? "Vor Ort" : "Telefontermin",
      '[appointment_duration]': `${duration} Minuten`,
      '[meeting_link]': selectedMeetingData?.link || manualLink || '[Link wird nach Auswahl angezeigt]',
      '[meeting_location]': selectedMeetingData?.title || '[Ereignistyp wird nach Auswahl angezeigt]',
    };

    let result = text;
    Object.keys(replacements).forEach(placeholder => {
      const regex = new RegExp(placeholder.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
      result = result.replace(regex, replacements[placeholder]);
    });

    return result;
  };

  // Define helper functions first - FIXED: Use local timezone for date comparisons
  const isPastDate = (date: Date) => {
    const today = getStartOfDay(new Date());
    const checkDate = getStartOfDay(date);
    return checkDate < today;
  };

  const isDayOff = (date: Date) => {
    if (!useCustomSchedule) return false; // Always available when custom schedule is off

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

  // Set initial selected date when settings are loaded
  useEffect(() => {
    if (userCalendarSettings && isOpen && !selectedDate) {
      const today = new Date();
      if (!isPastDate(today) && !isDayOff(today)) {
        setSelectedDate(today);
        setCurrentMonth(new Date(today.getFullYear(), today.getMonth(), 1));
      } else {
        const nextAvailable = findNextAvailableDate;
        if (nextAvailable) {
          setSelectedDate(nextAvailable);
          setCurrentMonth(new Date(nextAvailable.getFullYear(), nextAvailable.getMonth(), 1));
        }
      }
    }
  }, [userCalendarSettings, isOpen, selectedDate, findNextAvailableDate]);

  const isManualSelection = meeting === "__manual__";
  const selectedMeetingDescription = useMemo(() => {
    const raw = String(selectedMeetingData?.description || "").trim();
    if (!raw) return "";
    return sanitizeRichHtml(decodeHtmlEntitiesDeep(raw));
  }, [selectedMeetingData]);
  const selectedMeetingDescriptionHasMarkup = /<\/?[a-z][\s\S]*>/i.test(
    selectedMeetingDescription,
  );

  // Event type options (templates + manual + built-in choices)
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

  // Handle meeting change
  const handleMeetingChange = (meetingId: string) => {
    setMeeting(meetingId);
  };


  // Update selected event type data when selection changes (template)
  useEffect(() => {
    if (!meeting || isManualSelection) {
      setSelectedMeetingData(null);
      return;
    }

    const selected = (eventTypesState?.eventTypes || []).find((et) => et.id === meeting);
    if (selected) {
      setSelectedMeetingData(selected);
      setSubject(selected.title ? String(selected.title) : `${nameContact} - Deal`);
      const selectedDescription = normalizeRichTextDescription(
        String((selected as any).description || ""),
      );
      if (selectedDescription) {
        setDescription(selectedDescription);
      }
      // Prefill duration + manual fields
      if (selected.duration_minutes) setDuration(selected.duration_minutes);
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

      if (selected.source === "Phone") setAppointmentType("Telefonisch");
      else if (selected.source === "Office Location") setAppointmentType("Vor Ort");
      else setAppointmentType("Video-Call");
    }
  }, [meeting, eventTypesState?.eventTypes, isManualSelection, nameContact]);

  // Ensure selected template has full description/details even when list payload is partial
  useEffect(() => {
    if (!meeting || isManualSelection) return;
    let isCancelled = false;

    dispatch(fetchEventTypeById(meeting))
      .unwrap()
      .then((fullEventType: any) => {
        if (isCancelled || !fullEventType?.id) return;
        setSelectedMeetingData((prev: any) => {
          if (!prev || String(prev.id) !== String(fullEventType.id)) return prev;
          return { ...prev, ...fullEventType };
        });
      })
      .catch(() => null);

    return () => {
      isCancelled = true;
    };
  }, [dispatch, meeting, isManualSelection]);

  // When using manual/built-in mode, keep selectedMeetingData in sync for placeholders/details
  useEffect(() => {
    if (!isManualSelection) return;

    const data: any = {
      id: null,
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
    };

    setSelectedMeetingData(data);

    if (manualSource === "Phone") setAppointmentType("Telefonisch");
    else if (manualSource === "Office Location") setAppointmentType("Vor Ort");
    else setAppointmentType("Video-Call");
  }, [meeting, isManualSelection, manualSource, manualLink, manualLocation]);

  useEffect(() => {
    if (isOpen && userId) {
      setIsSwitchLoading(true);
      // Always fetch fresh data when modal opens
      dispatch(fetchUserCalendarSettings(userId))
        .finally(() => {
          setIsSwitchLoading(false);
        });

      dispatch(fetchPipelineNotificationTemplates({
        pipelineId: pipelineId,
        limit: 100,
      }));

      // Fetch event types when modal opens
      dispatch(fetchEventTypes());
      
      // Fetch appointments to check availability
      dispatch(fetchAllAppointments());
    }
  }, [isOpen, userId, pipelineId, dispatch]);

  // Reset state when modal closes
  useEffect(() => {
    if (!isOpen) {
      // Reset local state when modal closes
      setUseCustomSchedule(false);
      setMeeting("__manual__");
      setSelectedMeetingData(null);
      setManualSource("Phone");
      setManualLink("");
      setManualLocation(null);
      // Don't reset selectedDate so it remembers the selection when reopening
    }
  }, [isOpen]);

  // Initialize useCustomSchedule from user settings
  useEffect(() => {
    if (userCalendarSettings && isOpen) {
      setUseCustomSchedule(userCalendarSettings.use_custom_schedule ?? false);
    }
  }, [userCalendarSettings, isOpen]);

  // Initialize useCustomSchedule from user settings
  useEffect(() => {
    if (userCalendarSettings) {
      setUseCustomSchedule(userCalendarSettings.use_custom_schedule ?? false);
    }
  }, [userCalendarSettings]);

  // Force refresh when modal opens
  useEffect(() => {
    if (isOpen && userId) {
      dispatch(fetchUserCalendarSettings(userId));
    }
  }, [isOpen, userId, dispatch]);

  useEffect(() => {
    setEmail(emailContact);
  }, [emailContact]);

  useEffect(() => {
    if (!isOpen) return;
    const editor = descriptionEditorRef.current;
    if (!editor) return;
    const next = description || "";
    if (editor.innerHTML === next) return;
    editor.innerHTML = next;
  }, [isOpen, description]);

  // Handle switch toggle
  const handleCustomScheduleToggle = async (enabled: boolean) => {
    if (isSwitchLoading) return;

    setIsSwitchLoading(true);

    try {
      await dispatch(updateCalendarSettings({
        use_custom_schedule: enabled
      })).unwrap();

      setUseCustomSchedule(enabled);
      toast.success(
        enabled ? "Individueller Kalenderplan aktiviert" : "Individueller Kalenderplan deaktiviert"
      );
    } catch (error) {
      console.error('Failed to update custom schedule setting:', error);
      toast.error("Einstellungen konnten nicht gespeichert werden");
    } finally {
      setIsSwitchLoading(false);
    }
  };

  // Automatically load the first available template when appointment type changes
  useEffect(() => {
    if (!pipelineTemplates || pipelineTemplates.length === 0) return;

    const category = appointmentType === "Video-Call" ? "video_consultation" : "telephone_appointments";
    const selectedEventTypeDescription =
      !isManualSelection && selectedMeetingData?.description
        ? normalizeRichTextDescription(String(selectedMeetingData.description))
        : "";

    const availableTemplate = pipelineTemplates.find(template =>
      template.category === category &&
      template.type === "appointment_confirmation" &&
      template.is_enabled
    );

    if (availableTemplate) {
      const processedTitle = replacePlaceholders(availableTemplate.title || `${nameContact} - Deal`);
      const processedBody = replacePlaceholders(availableTemplate.body || "");
      const resolvedSubject =
        !isManualSelection && selectedMeetingData?.title
          ? String(selectedMeetingData.title)
          : processedTitle;

      setSubject(resolvedSubject);
      setDescription(selectedEventTypeDescription || processedBody);
    } else {
      const fallbackSubject =
        !isManualSelection && selectedMeetingData?.title
          ? String(selectedMeetingData.title)
          : `${nameContact} - Deal`;
      setSubject(fallbackSubject);
      setDescription(selectedEventTypeDescription || "");
    }
  }, [appointmentType, pipelineTemplates, nameContact, emailContact, selectedDate, startTime, endTime, duration, selectedMeetingData, isManualSelection]);

  // Update placeholders when date or time changes
  useEffect(() => {
    if (selectedDate || startTime || endTime || selectedMeetingData) {
      const processedDescription = replacePlaceholders(description);
      if (processedDescription !== description) {
        setDescription(processedDescription);
      }
    }
  }, [selectedDate, startTime, endTime, selectedMeetingData]);

  // Update getScheduleForDate to use default schedule when custom schedule is off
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

        currentMin += duration;

        if (currentMin >= 60) {
          currentHour += Math.floor(currentMin / 60);
          currentMin = currentMin % 60;
        }

        if (currentHour >= 24) {
          break;
        }

        const startStr = `${slotStartHour.toString().padStart(2, '0')}:${slotStartMin.toString().padStart(2, '0')}`;
        const endStr = `${currentHour.toString().padStart(2, '0')}:${currentMin.toString().padStart(2, '0')}`;
        const timeSlot = `${startStr} - ${endStr}`;

        // Add all slots (including booked ones - they'll be marked as unavailable in the render)
        slots.push(timeSlot);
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

      currentMin += duration;

      if (currentMin >= 60) {
        currentHour += Math.floor(currentMin / 60);
        currentMin = currentMin % 60;
      }

      if (currentHour > endHour || (currentHour === endHour && currentMin > endMin)) {
        break;
      }

      const startStr = `${slotStartHour.toString().padStart(2, '0')}:${slotStartMin.toString().padStart(2, '0')}`;
      const endStr = `${currentHour.toString().padStart(2, '0')}:${currentMin.toString().padStart(2, '0')}`;
      const timeSlot = `${startStr} - ${endStr}`;

      // Add all slots (including booked ones - they'll be marked as unavailable in the render)
      slots.push(timeSlot);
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
  const timeSlots = selectedDate ? generateTimeSlotsForDate(selectedDate) : [];

  const handleDateSelect = (date: Date) => {
    if (isPastDate(date) || isDayOff(date)) return;
    setSelectedDate(date);
    setSelectedTimeSlot("");
    setStartTime("");
    setEndTime("");
  };

  const handleTimeSlotSelect = (timeSlot: string) => {
    setSelectedTimeSlot(timeSlot);
    const [start, end] = timeSlot.split(" - ");
    setStartTime(start);
    setEndTime(end);
  };

  const handlePrevMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1));
  };

  const handleNextMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1));
  };

  // Render meeting location details
  const renderMeetingLocationDetails = () => {
    if (!selectedMeetingData) return null;

    if (
      selectedMeetingData.source === "Office Location" &&
      selectedMeetingData
    ) {
      const { address1, address2, city, state, zip, country } =
        selectedMeetingData;
      return (
        <div className="mt-3 p-4 bg-gray-50 rounded-xl text-sm border-l-4 border-[#002d51]">
          <div className="flex items-center space-x-2 mb-2">
            <MapPin className="text-[#002d51]" size={16} />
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
            <Video className="text-[#002d51]" size={16} />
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

  const handleBookAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDate || !startTime || !endTime) {
      toast.error("Bitte wählen Sie Datum und Uhrzeit aus");
      return;
    }
    const resolvedPipelineId = String(pipelineId || "").trim();
    const resolvedStageId = String(stageId || "").trim();
    if (!resolvedPipelineId || !resolvedStageId) {
      toast.error("Pipeline oder Stage fehlt. Bitte Lead neu öffnen und erneut versuchen.");
      return;
    }

    const effectiveSource = isManualSelection ? manualSource : selectedMeetingData?.source;

    // Validation for manual mode
    if (isManualSelection) {
      if (
        (effectiveSource === "Zoom" ||
          effectiveSource === "Google Meet" ||
          effectiveSource === "Microsoft Teams") &&
        !manualLink
      ) {
        toast.error("Bitte Link eingeben");
        return;
      }
      if (effectiveSource === "Office Location" && !manualLocation) {
        toast.error("Bitte Standort auswählen");
        return;
      }
    } else {
      // Template selected
      if (!meeting) {
        toast.error("Bitte Ereignistyp auswählen");
        return;
      }
    }

    setIsLoading(true);

    // Calculate appointment duration in minutes
    const calculateDuration = (): number => {
      const [startHour, startMinute] = startTime.split(':').map(Number);
      const [endHour, endMinute] = endTime.split(':').map(Number);
      const startTotalMinutes = startHour * 60 + startMinute;
      const endTotalMinutes = endHour * 60 + endMinute;
      return endTotalMinutes - startTotalMinutes;
    };
    const appointmentDuration = calculateDuration();

    const normalizedType =
      effectiveSource === "Phone"
        ? "telephone"
        : effectiveSource === "Office Location"
          ? "office_location"
          : "video";

    const appointmentPayload: any = {
      type: normalizedType,
      customer_id: idContact,
      date: formatDateForDB(selectedDate), // FIXED: Use the corrected date formatting
      start_time: startTime,
      end_time: endTime,
      description,
      title: subject,
      pipeline_id: resolvedPipelineId,
      stage_id: resolvedStageId,
      meeting_id: !isManualSelection ? meeting : undefined,
      // Location fields for manual mode (backend also denormalizes template into appointment)
      source: effectiveSource,
      link: isManualSelection ? manualLink || undefined : undefined,
      ...(isManualSelection && effectiveSource === "Office Location" && manualLocation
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
      // Google Calendar sync fields
      sync_to_google_calendar: true,
      appointment_duration: appointmentDuration,
      calendar_event_title: `${subject} - ${normalizedType}`,
    };

    try {
      const result = await dispatch(createAppointment(appointmentPayload)).unwrap();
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
      
      // Refresh appointments list to update availability
      await dispatch(fetchAllAppointments());
      
      toast.success("Termin erfolgreich erstellt!");
      setTimeout(() => { onClose(); }, 1200);
    } catch (error: any) {
      toast.error(error || "Fehler beim Erstellen des Termins");
      console.error("Failed to create appointment:", error);
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center overflow-y-auto justify-center z-[60] p-4" onClick={onClose}>
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-5xl max-h-[90vh] overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <div className="bg-[#002d51] p-6 relative">
          <button onClick={onClose} className="absolute top-4 right-4 text-white hover:text-gray-300 transition-colors">
            <X size={20} />
          </button>
          <div className="text-center">
            <div className="bg-white bg-opacity-20 rounded-full w-12 h-12 flex items-center justify-center mx-auto mb-3">
              <Calendar size={24} className="text-white" />
            </div>
            <h2 className="text-xl font-semibold text-white">Termin erstellen</h2>
          </div>
        </div>

        <div className="p-6 overflow-y-auto max-h-[calc(90vh-120px)]">
          <div className="space-y-6">
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700">Terminart</label>
              <p className="text-xs text-gray-500">
                Wird automatisch aus dem Ereignistyp / Ort gewählt.
              </p>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700 flex items-center space-x-2">
                <MapPin className="text-[#002d51]" size={16} />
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
              {!isManualSelection && renderMeetingLocationDetails()}
              {!isManualSelection && selectedMeetingDescription && (
                <div className="mt-3 rounded-xl border border-blue-100 bg-blue-50 p-4">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#002d51]">
                    Beschreibung
                  </p>
                  {selectedMeetingDescriptionHasMarkup ? (
                    <div
                      className="text-sm text-gray-700 leading-relaxed [&_ol]:list-decimal [&_ul]:list-disc [&_ol]:pl-6 [&_ul]:pl-6 [&_li]:my-1 [&_p]:mb-2"
                      dangerouslySetInnerHTML={{ __html: selectedMeetingDescription }}
                    />
                  ) : (
                    <p className="whitespace-pre-wrap text-sm text-gray-700 leading-relaxed">
                      {selectedMeetingDescription}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700">Kontaktname</label>
                <input type="text" value={eventName} onChange={(e) => setEventName(e.target.value)} className="w-full border border-gray-300 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-[#002d51] focus:border-transparent" />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700">Kontakt - E-Mail</label>
                <input type="email" value={email} readOnly className="w-full border border-gray-300 rounded-xl px-4 py-3 bg-gray-50 text-gray-700" />
              </div>
            </div>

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

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium text-gray-700 flex items-center gap-2">
                  <Clock size={16} />
                  Dauer
                </label>
              </div>
              {isManualSelection ? (
                <div className="flex gap-2 flex-wrap">
                  {[30, 45, 60, 90, 120].map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => setDuration(mins)}
                      className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                        duration === mins
                          ? "bg-[#002d51] text-white"
                          : "bg-white border border-gray-300 text-gray-700 hover:bg-gray-50"
                      }`}
                    >
                      {mins} Min
                    </button>
                  ))}
                </div>
              ) : (
                <div className="text-sm text-gray-700">{duration} Min</div>
              )}
            </div>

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

                {selectedDate ? (
                  timeSlots.length > 0 ? (
                    <div className="border border-gray-200 rounded-xl p-6 max-h-[380px] overflow-y-auto bg-white">
                      <div className="text-xs text-gray-600 mb-2 font-medium">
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
                          ))}
                      </div>
                    </div>
                  ) : (
                    <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4">
                      <p className="text-yellow-800 text-sm">
                        Dieser Tag ist vollständig gebucht oder nicht verfügbar. Bitte wählen Sie einen anderen Tag.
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

            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700">Betreff</label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full border border-gray-300 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-[#002d51] focus:border-transparent"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700">Terminbeschreibung</label>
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
                  className="w-full border border-gray-300 rounded-xl px-4 py-3 min-h-32 focus:outline-none focus:ring-2 focus:ring-[#002d51] focus:border-transparent leading-relaxed [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:ml-1 [&_strong]:font-semibold [&_b]:font-semibold"
                />
              </div>
            </div>

            {selectedDate && startTime && endTime && (
              <div className="bg-blue-50 border-l-4 border-[#002d51] rounded-lg p-4">
                <div className="flex items-start gap-3">
                  <Calendar className="text-[#002d51] mt-0.5 flex-shrink-0" size={20} />
                  <div className="flex-1">
                    <h4 className="font-semibold text-gray-900 mb-2">Ausgewählter Termin</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-sm">
                      <div>
                        <span className="text-gray-600">Datum:</span>
                        <p className="font-medium text-gray-900">{selectedDate.toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' })}</p>
                      </div>
                      <div>
                        <span className="text-gray-600">Startzeit:</span>
                        <p className="font-medium text-gray-900">{startTime} Uhr</p>
                      </div>
                      <div>
                        <span className="text-gray-600">Endzeit:</span>
                        <p className="font-medium text-gray-900">{endTime} Uhr</p>
                      </div>
                      {appointmentType === "Video-Call" && selectedMeetingData && (
                        <div className="sm:col-span-3">
                          <span className="text-gray-600">Ereignistyp:</span>
                          <p className="font-medium text-gray-900">{selectedMeetingData.title}</p>
                          {selectedMeetingData.link && (
                            <p className="text-blue-600 text-sm truncate">{selectedMeetingData.link}</p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="flex space-x-3 mt-8 pt-6 border-t border-gray-200">
            <button type="button" onClick={onClose} disabled={isLoading} className={`flex-1 py-3 px-4 bg-gray-100 text-gray-700 rounded-xl font-medium hover:bg-gray-200 transition-colors ${isLoading ? "opacity-50 cursor-not-allowed" : ""}`}>
              Schließen
            </button>
            <button type="button" onClick={handleBookAppointment} disabled={!selectedDate || !startTime || !endTime || (appointmentType === "Video-Call" && !meeting) || isLoading} className={`flex-1 py-3 px-4 bg-[#002d51] text-white rounded-xl font-medium hover:bg-[#003d61] transition-colors flex items-center justify-center space-x-2 ${!selectedDate || !startTime || !endTime || (appointmentType === "Video-Call" && !meeting) || isLoading ? "opacity-50 cursor-not-allowed" : ""}`}>
              {isLoading ? (
                <>
                  <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  <span>Erstellen...</span>
                </>
              ) : (
                <span>Termin buchen</span>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AppointmentModel;