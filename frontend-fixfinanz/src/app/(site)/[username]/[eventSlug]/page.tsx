"use client";
import React, { useState, useEffect, useMemo, useRef } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useDispatch, useSelector } from "react-redux";
import { fetchPublicAdvisorProfile } from "@/redux/slices/advisorsSlice";
import {
  fetchAppointmentsByAdvisorId,
  createPublicAppointment,
  selectAppointmentsLoading,
} from "@/redux/slices/appointmentsSlice";
import { fetchUserCalendarSettings } from "@/redux/slices/calendarSettingsSlice";
import { AppDispatch, RootState } from "@/redux/store";
import { ChevronLeft, ChevronRight, Clock3 } from "lucide-react";
import { FaStar, FaStarHalfAlt, FaLock, FaCheck } from "react-icons/fa";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import {
  fetchGoogleCalendarEvents,
  mergeAppointments,
  getCalendarDateRange,
  type NormalizedAppointment,
  GoogleCalendarEvent,
} from "@/utils/googleCalendarUtils";
import api from "@/redux/api/axiosConfig";
import { Calendar } from "@/components/ui/calendar";
import { Card, CardContent } from "@/components/ui/card";

// ─── Interfaces ──────────────────────────────────────────────────────────────

interface WeeklySchedule {
  weekday: string;
  start: string;
  end: string;
  is_available: boolean;
}

interface CalendarSettings {
  weekly_schedule: WeeklySchedule[];
  appointment_duration: number;
}

interface CalendarDay {
  day: number;
  month: number;
  year: number;
  isCurrentMonth: boolean;
  isSelected: boolean;
  isAvailable: boolean;
  hasAvailableSlots: boolean;
  isPast: boolean;
  hasAppointments?: boolean;
  display: number;
}

interface PublicEventType {
  id: string;
  user_id?: string | null;
  title: string;
  duration_minutes: number;
  source: string;
  link?: string | null;
  description?: string | null;
  slug?: string | null;
  pipeline_id?: string | null;
  stage_id?: string | null;
  address1?: string | null;
  city?: string | null;
  state?: string | null;
  zip?: string | null;
  country?: string | null;
}

const sanitizeRichHtml = (html: string): string =>
  String(html || "")
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/\son\w+="[^"]*"/gi, "")
    .replace(/\son\w+='[^']*'/gi, "")
    .replace(/\s(href|src)=["']\s*javascript:[^"']*["']/gi, "");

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

// ─── Date helpers ─────────────────────────────────────────────────────────────

const WEEKDAY_NAMES = [
  "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday",
] as const;

const isoDateToLocalDate = (isoDate: string): Date => {
  const [y, m, d] = String(isoDate).split("-").map((p) => Number(p));
  if (Number.isFinite(y) && Number.isFinite(m) && Number.isFinite(d)) {
    return new Date(y, m - 1, d);
  }
  return new Date(isoDate);
};

const toLocalISODate = (date: Date): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const getWeekdayNameFromISODate = (isoDate: string): string => {
  const date = isoDateToLocalDate(isoDate);
  return WEEKDAY_NAMES[date.getDay()];
};

const roundToNearestHalf = (value: number): number =>
  Math.round((Number.isFinite(value) ? value : 0) * 2) / 2;

const RatingStars = ({ rating, totalReviews = 0 }: { rating: number; totalReviews?: number }) => {
  const safeTotalReviews = Number.isFinite(totalReviews) ? Number(totalReviews) : 0;
  const safeRating = safeTotalReviews > 0 && Number.isFinite(rating)
    ? Number(rating)
    : 0;
  const roundedRating = roundToNearestHalf(safeRating);
  const fullStars = Math.floor(roundedRating);
  const hasHalfStar = roundedRating - fullStars === 0.5;

  return (
    <>
      {Array.from({ length: 5 }).map((_, index) => {
        const starNumber = index + 1;

        if (starNumber <= fullStars) {
          return <FaStar key={starNumber} className="w-4 h-4 text-yellow-400" />;
        }

        if (hasHalfStar && starNumber === fullStars + 1) {
          return (
            <FaStarHalfAlt key={starNumber} className="w-4 h-4 text-yellow-400" />
          );
        }

        return <FaStar key={starNumber} className="w-4 h-4 text-gray-400" />;
      })}
    </>
  );
};

// ─── StepIndicator ───────────────────────────────────────────────────────────

const StepIndicator = ({
  currentStep,
  setCurrentStep,
  selectedDate,
  selectedTime,
}: {
  currentStep: number;
  setCurrentStep: (step: number) => void;
  selectedDate: string | null;
  selectedTime: string | null;
}) => (
  <div className="flex justify-center items-center max-w-3xl mx-auto mb-8">
    <div className="flex flex-col items-center">
      <div
        className={`flex items-center cursor-pointer w-[200px] ${
          currentStep === 1 ? "text-[#27AD5F]" : "text-gray-600"
        }`}
        onClick={() => setCurrentStep(1)}
      >
        <div
          className={`rounded-full h-12 w-12 flex items-center justify-center text-white ${
            currentStep === 1 ? "bg-[#27AD5F]" : "bg-gray-500"
          }`}
        >
          <span>1</span>
        </div>
        <span className="ml-2">Termin auswählen</span>
      </div>
      <div
        className={`h-[1px] w-full mt-2 ${
          currentStep === 1 ? "bg-[#27AD5F]" : "bg-transparent"
        }`}
      />
    </div>

    <div className="flex flex-col items-center">
      <div
        className={`flex cursor-pointer items-center w-[200px] ${
          selectedDate && selectedTime ? "opacity-100" : "opacity-50"
        } ${currentStep === 2 ? "text-[#27AD5F]" : "text-gray-600"}`}
        onClick={() => {
          if (selectedDate && selectedTime) setCurrentStep(2);
        }}
      >
        <div
          className={`rounded-full h-12 w-12 flex items-center justify-center text-white ${
            currentStep === 2 ? "bg-[#27AD5F]" : "bg-gray-500"
          }`}
        >
          <span>2</span>
        </div>
        <span className="ml-2">Daten überprüfen</span>
      </div>
      <div
        className={`h-[1px] w-full mt-2 ${
          currentStep === 2 ? "bg-[#27AD5F]" : "bg-transparent"
        }`}
      />
    </div>
  </div>
);

// ─── AppointmentCalendar ─────────────────────────────────────────────────────

const AppointmentCalendar = ({
  selectedDate,
  setSelectedDate,
  userCalendarSettings,
  advisorAppointments = [],
}: {
  selectedDate: string | null;
  setSelectedDate: (date: string) => void;
  userCalendarSettings: CalendarSettings | null;
  advisorAppointments?: any[];
}) => {
  // Locale defaults to German.
  // Switches to English when Google Translate translates the page
  // (detected via the "translated-ltr" class Google Translate adds to <html>).
  const [locale, setLocale] = useState<string>("de-DE");
  useEffect(() => {
    const resolveLocale = (): string => {
      try {
        const stored = window.localStorage.getItem("language") || window.localStorage.getItem("locale");
        if (stored) return stored;
      } catch { /* ignore */ }
      // Google Translate adds "translated-ltr" class to <html> when active
      const el = document.documentElement;
      const isTranslated = el.classList.contains("translated-ltr") || el.classList.contains("translated-rtl");
      if (isTranslated) {
        const lang = (el.getAttribute("lang") || "").toLowerCase();
        if (lang.startsWith("en")) return "en-US";
      }
      return "de-DE";
    };

    setLocale(resolveLocale());

    // Re-evaluate when Google Translate changes <html class> or <html lang>
    const observer = new MutationObserver(() => setLocale(resolveLocale()));
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["lang", "class"],
    });
    return () => observer.disconnect();
  }, []);

  // Dedicated display month — fully independent of selected date so navigation never resets
  const [displayMonth, setDisplayMonth] = useState<Date>(new Date());

  const isDateInPast = (date: Date): boolean => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return date < today;
  };

  const isDateAvailable = (date: Date): boolean => {
    if (!userCalendarSettings?.weekly_schedule) return false;
    const weekdayName = WEEKDAY_NAMES[date.getDay()];
    const schedule = userCalendarSettings.weekly_schedule.find((s) => s.weekday === weekdayName);
    return schedule?.is_available ?? false;
  };

  const hasAppointmentsOnDate = (date: Date): boolean => {
    const dateStr = toLocalISODate(date);
    return advisorAppointments.some((a: any) => a.date === dateStr);
  };

  const findNextAvailableDate = (): Date | null => {
    if (!userCalendarSettings?.weekly_schedule) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    for (let i = 0; i < 60; i++) {
      const checkDate = new Date(today);
      checkDate.setDate(today.getDate() + i);
      const weekdayName = WEEKDAY_NAMES[checkDate.getDay()];
      const schedule = userCalendarSettings.weekly_schedule.find((s) => s.weekday === weekdayName);
      if (schedule?.is_available) {
        if (i === 0) {
          if (!schedule.end) continue;
          const now = new Date();
          const [endHour, endMin] = schedule.end.split(":").map(Number);
          const endTime = new Date();
          endTime.setHours(endHour, endMin, 0, 0);
          if (now < endTime) return checkDate;
        } else {
          return checkDate;
        }
      }
    }
    return null;
  };

  // Auto-select next available date on load — also jump display to that month
  useEffect(() => {
    if (!selectedDate && userCalendarSettings?.weekly_schedule) {
      const next = findNextAvailableDate();
      if (next) {
        setSelectedDate(toLocalISODate(next));
        setDisplayMonth(next);
      }
    }
  }, [userCalendarSettings, selectedDate]);

  const selectedDateObj = selectedDate ? isoDateToLocalDate(selectedDate) : undefined;

  const monthLabel = `${displayMonth.toLocaleString(locale, { month: "long" })} ${displayMonth.getFullYear()}`;

  const handlePrevMonth = () => {
    setDisplayMonth((prev) => {
      const d = new Date(prev);
      d.setMonth(d.getMonth() - 1);
      return d;
    });
  };

  const handleNextMonth = () => {
    setDisplayMonth((prev) => {
      const d = new Date(prev);
      d.setMonth(d.getMonth() + 1);
      return d;
    });
  };

  return (
    <Card className="mx-auto w-fit mb-6">
      <CardContent className="p-3 pt-4">
      {/* ── Custom month navigation ───────────────────────────────── */}
      <div className="flex items-center justify-between mb-2">
        <button
          type="button"
          onClick={handlePrevMonth}
          className="cursor-pointer text-gray-500 hover:text-gray-800"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="text-sm font-semibold text-gray-700">{monthLabel}</span>
        <button
          type="button"
          onClick={handleNextMonth}
          className="cursor-pointer text-gray-500 hover:text-gray-800"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* ── Calendar — internal nav + caption hidden (we own those) ── */}
      <Calendar
        mode="single"
        weekStartsOn={1}
        month={displayMonth}
        onMonthChange={setDisplayMonth}
        selected={selectedDateObj}
        onSelect={(date) => {
          if (!date || isDateInPast(date) || !isDateAvailable(date)) return;
          setSelectedDate(toLocalISODate(date));
          setDisplayMonth(date);
        }}
        disabled={(date) => isDateInPast(date) || !isDateAvailable(date)}
        classNames={{ nav: "hidden", month_caption: "hidden" }}
        formatters={{
          formatWeekdayName: (date: Date) => {
            const isGerman = locale.toLowerCase().startsWith("de");
            const de = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
            const en = ["Sun", "Mon", "Tu", "Wed", "Thu", "Fri", "Sat"];
            return (isGerman ? de : en)[date.getDay()];
          },
        } as any}
        showOutsideDays
      />
      </CardContent>
    </Card>
  );
};

// ─── TimeSlots ────────────────────────────────────────────────────────────────

const TimeSlots = ({
  selectedTime,
  setSelectedTime,
  selectedDate,
  userCalendarSettings,
  advisorAppointments,
  advisorId,
}: {
  selectedTime: string | null;
  setSelectedTime: (time: string) => void;
  selectedDate: string | null;
  userCalendarSettings: CalendarSettings | null;
  advisorAppointments: any[];
  advisorId: string | null;
}) => {
  const [mergedAppointments, setMergedAppointments] = useState<NormalizedAppointment[]>([]);
  const [isLoadingGoogleEvents, setIsLoadingGoogleEvents] = useState(false);
  const [googleCalendarEvents, setGoogleCalendarEvents] = useState<GoogleCalendarEvent[]>([]);

  useEffect(() => {
    const loadGoogleCalendarEvents = async () => {
      if (!advisorId) { setGoogleCalendarEvents([]); return; }
      try {
        setIsLoadingGoogleEvents(true);
        const { startDate, endDate } = getCalendarDateRange();
        const appointmentDuration = userCalendarSettings?.appointment_duration || 30;
        const googleEvents = await fetchGoogleCalendarEvents(advisorId, startDate, endDate, appointmentDuration);
        setGoogleCalendarEvents(googleEvents);
      } catch {
        setGoogleCalendarEvents([]);
      } finally {
        setIsLoadingGoogleEvents(false);
      }
    };
    loadGoogleCalendarEvents();
  }, [advisorId, userCalendarSettings]);

  useEffect(() => {
    const merged = mergeAppointments(advisorAppointments, googleCalendarEvents);
    setMergedAppointments(merged);
  }, [advisorAppointments, googleCalendarEvents]);

  const toMinutes = (t: string) => {
    const [h, m] = t.split(":").map(Number);
    return h * 60 + m;
  };

  const toTimeString = (minutes: number): string => {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  };

  const isTimeSlotBooked = (timeSlot: string): boolean => {
    if (!selectedDate || !mergedAppointments || mergedAppointments.length === 0) return false;
    const [slotStart, slotEnd] = timeSlot.split(" - ");
    return mergedAppointments.some((appointment) => {
      if (appointment.date === selectedDate && appointment.status !== "cancelled") {
        const slotStartMinutes = toMinutes(slotStart);
        const slotEndMinutes = toMinutes(slotEnd);
        const appointmentStartMinutes = toMinutes(appointment.start_time);
        const appointmentEndMinutes = toMinutes(appointment.end_time || "23:59");
        return (
          (slotStartMinutes >= appointmentStartMinutes && slotStartMinutes < appointmentEndMinutes) ||
          (slotEndMinutes > appointmentStartMinutes && slotEndMinutes <= appointmentEndMinutes) ||
          (slotStartMinutes <= appointmentStartMinutes && slotEndMinutes >= appointmentEndMinutes)
        );
      }
      return false;
    });
  };

  const generateTimeSlots = (): { time: string; isBooked: boolean }[] => {
    if (!selectedDate || !userCalendarSettings?.weekly_schedule) return [];
    const dayOfWeek = getWeekdayNameFromISODate(selectedDate);
    const scheduleForDay = userCalendarSettings.weekly_schedule.find((s) => s.weekday === dayOfWeek);
    if (!scheduleForDay || !scheduleForDay.is_available) return [];
    if (!scheduleForDay.start || !scheduleForDay.end) return [];

    const startMinutes = toMinutes(scheduleForDay.start);
    const endMinutes = toMinutes(scheduleForDay.end);
    const slotDuration = userCalendarSettings.appointment_duration || 30;

    const slots: { time: string; isBooked: boolean }[] = [];
    const now = new Date();
    const isToday = isoDateToLocalDate(selectedDate).toDateString() === now.toDateString();

    for (let minutes = startMinutes; minutes < endMinutes; minutes += slotDuration) {
      const slotTime = toTimeString(minutes);
      const slotEndTime = toTimeString(minutes + slotDuration);
      if (isToday) {
        const [slotHour, slotMin] = slotTime.split(":").map(Number);
        const slotDateTime = new Date();
        slotDateTime.setHours(slotHour, slotMin, 0, 0);
        if (slotDateTime < now) continue;
      }
      const displayTime = `${slotTime} - ${slotEndTime}`;
      slots.push({ time: displayTime, isBooked: isTimeSlotBooked(displayTime) });
    }
    return slots;
  };

  // Only show available (non-booked) slots
  const timeSlots = generateTimeSlots().filter((s) => !s.isBooked);

  return (
    <div className="mb-6">
      <h3 className="text-lg font-semibold mb-3">Verfügbare Termine</h3>
      {isLoadingGoogleEvents && (
        <p className="text-xs text-gray-500 mb-2">Lädt Google Calendar Termine...</p>
      )}
      {timeSlots.length > 0 ? (
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-2 w-fit">
          {timeSlots.map(({ time: slot }) => {
            const isSelected = selectedTime === slot;
            return (
              <button
                key={slot}
                type="button"
                onClick={() => setSelectedTime(slot)}
                className={`w-[170px] rounded-xl border px-4 py-2 text-sm transition-all flex items-center gap-2 group ${
                  isSelected
                    ? "bg-[#002B4E] border-[#002B4E] text-white"
                    : "bg-gray-50 border-gray-200 text-gray-700 hover:bg-[#002D51] hover:border-[#002D51] hover:text-white"
                }`}
              >
                <Clock3 className={`h-4 w-4 ${isSelected ? "text-white" : "text-gray-400 group-hover:text-white"}`} />
                <span className="font-medium tabular-nums">{slot}</span>
              </button>
            );
          })}
        </div>
      ) : (
        <p className="text-gray-500">Keine verfügbaren Termine für das ausgewählte Datum</p>
      )}
    </div>
  );
};

// ─── ConfirmationForm ─────────────────────────────────────────────────────────

const ConfirmationForm = ({
  selectedDate,
  selectedTime,
  advisorId,
  advisorUserId,
  advisorName,
  advisorEmail,
  advisorAvatar,
  advisorRating,
  advisorTotalReviews,
  meetingId,
  eventType,
  loggedInUserEmail,
  setCurrentStep,
}: {
  selectedDate: string | null;
  selectedTime: string | null;
  advisorId: string | null;
  advisorUserId: string;
  advisorName: string;
  advisorEmail: string;
  advisorAvatar: string;
  advisorRating?: number;
  advisorTotalReviews?: number;
  meetingId: string;
  eventType: PublicEventType;
  loggedInUserEmail?: string;
  setCurrentStep: (step: number) => void;
}) => {
  const dispatch = useDispatch<AppDispatch>();
  const isLoading = useSelector(selectAppointmentsLoading);
  const [selfBookingError, setSelfBookingError] = useState(false);
  const normalizedAdvisorRating = Number.isFinite(advisorRating)
    ? Number(advisorRating)
    : 0;
  const normalizedAdvisorTotalReviews = Number.isFinite(advisorTotalReviews)
    ? Number(advisorTotalReviews)
    : 0;
  // Uncontrolled honeypot — keeps it out of React state so browser autofill can't trigger it
  const honeypotRef = useRef<HTMLInputElement>(null);

  const [formData, setFormData] = useState({
    firstName: "",
    surname: "",
    email: "",
    phone: "",
    message: "",
  });

  // Immediately detect self-booking for logged-in users (before they type anything)
  useEffect(() => {
    if (loggedInUserEmail && advisorEmail &&
        loggedInUserEmail.toLowerCase() === advisorEmail.toLowerCase()) {
      setSelfBookingError(true);
    }
  }, [loggedInUserEmail, advisorEmail]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (name === "email" && advisorEmail) {
      setSelfBookingError(value.toLowerCase() === advisorEmail.toLowerCase());
    }
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString) return "00.00.0000";
    const date = isoDateToLocalDate(dateString);
    return `${String(date.getDate()).padStart(2, "0")}.${String(date.getMonth() + 1).padStart(2, "0")}.${date.getFullYear()}`;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Honeypot spam detection (uncontrolled ref — immune to browser autofill)
    if (honeypotRef.current?.value) {
      toast.error("Unable to book appointment. Please try again.");
      return;
    }

    if (!selectedDate || !selectedTime) {
      toast.error("Bitte wählen Sie ein Datum und eine Uhrzeit aus");
      return;
    }

    // The backend accepts advisor_id as either advisor profile ID or user_id
    const resolvedAdvisorId = advisorId || advisorUserId;
    if (!resolvedAdvisorId) {
      toast.error("Berater konnte nicht gefunden werden");
      return;
    }

    if (!formData.phone || formData.phone.trim() === "") {
      toast.error("Telefonnummer ist erforderlich");
      return;
    }

    if (advisorEmail && formData.email.toLowerCase() === advisorEmail.toLowerCase()) {
      toast.error("Sie können keinen Termin bei sich selbst buchen", {
        position: "top-center",
        autoClose: 5000,
      });
      return;
    }

    const [startTime, endTime] = selectedTime.split(" - ");
    const toMinutes = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
    const appointmentDuration = toMinutes(endTime) - toMinutes(startTime);

    try {
      const publicAppointmentData: any = {
        advisor_id: resolvedAdvisorId,
        meeting_id: meetingId,
        date: selectedDate,
        start_time: startTime,
        end_time: endTime,
        title: `Termin mit ${formData.firstName} ${formData.surname}`.trim(),
        description: formData.message,
        type: eventType.source === "Phone" ? "phone" : "video",
        source: eventType.source,
        link: eventType.link || undefined,
        first_name: formData.firstName,
        last_name: formData.surname,
        email: formData.email,
        phone: formData.phone,
        message: formData.message,
        advisor_user_id: advisorUserId,
        appointment_duration: appointmentDuration,
        sync_to_google_calendar: true,
        calendar_event_title: `Termin - ${formData.firstName} ${formData.surname}`,
      };

      // Include address fields if event type has a physical location
      if (eventType.address1) {
        publicAppointmentData.address1 = eventType.address1;
        publicAppointmentData.city = eventType.city;
        publicAppointmentData.state = eventType.state;
        publicAppointmentData.zip = eventType.zip;
        publicAppointmentData.country = eventType.country;
      }

      const result = await dispatch(createPublicAppointment(publicAppointmentData)).unwrap();

      if (result.is_new_user) {
        toast.success("Termin gebucht! Prüfen Sie Ihre E-Mail für die Anmeldedaten.");
      } else {
        toast.success("Termin erfolgreich gebucht!");
      }

      setFormData({ firstName: "", surname: "", email: "", phone: "", message: "" });

      setTimeout(() => {
        window.location.href = "/";
      }, 3000);
    } catch (error: any) {
      // RTK rejectWithValue passes the server message as a plain string when unwrap() throws.
      // Must check typeof string FIRST before .payload / .message.
      const errorMessage =
        typeof error === "string"
          ? error
          : error?.payload || error?.message || "Termin konnte nicht gebucht werden";
      toast.error(errorMessage, { position: "top-center", autoClose: 5000 });
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Advisor Profile Section */}
      <div className="mb-6 p-6 bg-[#002D51] rounded-lg">
        <div className="flex items-start gap-4">
          <img
            src={advisorAvatar || "/images/agent-2.jpg"}
            alt={advisorName}
            className="w-20 h-20 rounded-full object-cover border-2 border-white"
            onError={(e) => { e.currentTarget.src = "/images/agent-2.jpg"; }}
          />
          <div className="flex-1">
            <h2 className="text-xl font-bold font-roboto text-white">{advisorName}</h2>
            <div className="flex items-center gap-1 my-2">
              <RatingStars
                rating={normalizedAdvisorRating}
                totalReviews={normalizedAdvisorTotalReviews}
              />
              <span className="ml-1 text-sm text-white">
                {normalizedAdvisorRating.toFixed(1)} ({normalizedAdvisorTotalReviews})
              </span>
            </div>
            <p className="text-sm text-white font-roboto">
              Auf Fixfinanz sind alle Termine 100% kostenlos und unverbindlich.
            </p>
          </div>
        </div>
      </div>

      {/* Self-Booking Error */}
      {selfBookingError && (
        <div className="mb-4 p-4 bg-red-50 border-l-4 border-red-500 rounded-lg">
          <h3 className="text-sm font-semibold text-red-800">Selbstbuchung nicht erlaubt</h3>
          <p className="text-sm text-red-700 mt-1">
            Du kannst keinen Termin bei dir selbst buchen.
          </p>
        </div>
      )}

      {/* Event title & location summary */}
      <div className="mb-6 p-4 bg-gray-50 rounded-lg border border-gray-200">
        <h3 className="text-base font-semibold text-gray-800 mb-2">{eventType.title}</h3>
        <div className="flex flex-wrap items-center gap-3 text-sm text-gray-600">
          <span>⏱ {eventType.duration_minutes} Minuten</span>
          {eventType.source === "Office Location" ? (
            <span>
              📍{" "}
              {[eventType.address1, eventType.city, eventType.zip]
                .filter(Boolean)
                .join(", ")}
            </span>
          ) : eventType.source === "Phone" ? (
            <span>📞 Telefon</span>
          ) : null}
        </div>
      </div>

      {/* Date & Time Summary */}
      <div className="grid grid-cols-2 gap-8 mb-6">
        <div>
          <h4 className="font-medium mb-1 text-gray-700">Datum</h4>
          <p className="text-lg font-semibold">{formatDate(selectedDate)}</p>
        </div>
        <div>
          <h4 className="font-medium mb-1 text-gray-700">Zeit</h4>
          <p className="text-lg font-semibold">{selectedTime || "00.00 - 00.00"}</p>
        </div>
      </div>

      {/* Name fields */}
      <div className="grid grid-cols-2 xsm:grid-cols-1 gap-8">
        <div>
          <label htmlFor="firstName" className="block mb-1 text-gray-700">
            Vorname<span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            id="firstName"
            name="firstName"
            value={formData.firstName}
            onChange={handleChange}
            className="w-full border border-gray-300 rounded p-3"
            placeholder="John"
            required
            disabled={selfBookingError}
          />
        </div>
        <div>
          <label htmlFor="surname" className="block mb-1 text-gray-700">
            Nachname<span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            id="surname"
            name="surname"
            value={formData.surname}
            onChange={handleChange}
            className="w-full border border-gray-300 rounded p-3"
            placeholder="Doe"
            required
            disabled={selfBookingError}
          />
        </div>
      </div>

      {/* Email & Phone */}
      <div className="grid grid-cols-2 gap-8">
        <div>
          <label htmlFor="email" className="block mb-1 text-gray-700">
            E-Mail-Adresse<span className="text-red-500">*</span>
          </label>
          <input
            type="email"
            id="email"
            name="email"
            value={formData.email}
            onChange={handleChange}
            className={`w-full border rounded p-3 ${selfBookingError ? "border-red-500 bg-red-50" : "border-gray-300"}`}
            placeholder="john.doe@example.com"
            required
            disabled={selfBookingError}
          />
          {selfBookingError && (
            <p className="text-xs text-red-600 mt-1">
              Diese E-Mail-Adresse stimmt mit der des Beraters überein
            </p>
          )}
        </div>
        <div>
          <label htmlFor="phone" className="block mb-1 text-gray-700">
            Telefon-Nr.<span className="text-red-500">*</span>
          </label>
          <input
            type="tel"
            id="phone"
            name="phone"
            value={formData.phone}
            onChange={handleChange}
            className="w-full border border-gray-300 rounded p-3"
            placeholder="+1234567890"
            required
            disabled={selfBookingError}
          />
        </div>
      </div>

      {/* Message */}
      <div>
        <label htmlFor="message" className="block mb-1 text-gray-700">
          Deine Nachricht (Optional)
        </label>
        <textarea
          id="message"
          name="message"
          value={formData.message}
          onChange={handleChange}
          rows={6}
          className="w-full border border-gray-300 rounded p-3"
          placeholder="Was möchtest du dem Berater mitteilen?"
          disabled={selfBookingError}
        />
        <p className="text-sm text-gray-500 mt-1">
          Teile dem Berater deine spezifischen Bedürfnisse oder Fragen mit.
        </p>
      </div>

      {/* Honeypot — uncontrolled, named to avoid browser autofill keywords */}
      <div style={{ position: "absolute", left: "-9999px", width: "1px", height: "1px" }} aria-hidden="true">
        <label htmlFor="_bf_">Leave blank</label>
        <input
          ref={honeypotRef}
          type="text"
          id="_bf_"
          name="_bf_"
          tabIndex={-1}
          autoComplete="new-password"
        />
      </div>

      {/* Privacy Notice */}
      <div className="mb-4">
        <p className="text-xs text-gray-600 leading-relaxed">
          Dies ist ein Service von Fixfinanz im Auftrag von {advisorName}. Mit Klick auf den Button bestätige ich, die{" "}
          <Link href="/datenschutz" className="text-blue-600 hover:underline" target="_blank">
            Datenschutzerklärung
          </Link>{" "}
          von Fixfinanz zur Kenntnis genommen zu haben.
        </p>
      </div>

      {/* Submit */}
      <div className="pt-4">
        <div className="flex items-center justify-between gap-4 mb-2">
          <div className="flex items-center gap-2 text-xs text-gray-600">
            <FaLock className="text-gray-500 flex-shrink-0" size={12} />
            <p>
              Deine Daten werden vertraulich behandelt – mehr Infos zum{" "}
              <Link href="/datenschutz" className="text-blue-600 hover:underline" target="_blank">
                Datenschutz
              </Link>
            </p>
          </div>
          <button
            type="submit"
            disabled={isLoading || selfBookingError}
            className={`px-8 py-3 bg-[#157347] text-white rounded font-medium ${
              isLoading || selfBookingError ? "opacity-50 cursor-not-allowed" : "hover:bg-[#0d4527]"
            }`}
          >
            {isLoading ? (
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Wird gebucht...
              </div>
            ) : selfBookingError ? (
              "Selbstbuchung nicht erlaubt"
            ) : (
              "Buchung bestätigen"
            )}
          </button>
        </div>
        <div className="flex items-center gap-2 text-xs text-gray-600">
          <FaCheck className="text-green-600 flex-shrink-0" size={12} />
          <p>Deine Nachricht wird verschlüsselt übertragen</p>
        </div>
      </div>
    </form>
  );
};

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function EventTypeBookingPage() {
  const params = useParams();
  const username = params.username as string;   // advisor user_id
  const eventSlug = params.eventSlug as string; // event type slug

  const dispatch = useDispatch<AppDispatch>();

  const [currentStep, setCurrentStep] = useState(1);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);

  const [eventType, setEventType] = useState<PublicEventType | null>(null);
  const [eventTypeLoading, setEventTypeLoading] = useState(true);
  const [eventTypeError, setEventTypeError] = useState<string | null>(null);
  // Resolved UUID of the advisor (extracted from event type after fetch, not from URL)
  const [advisorUserId, setAdvisorUserId] = useState<string | null>(null);

  const { currentAdvisor } = useSelector((state: RootState) => state.advisors);
  const advisorAppointments = useSelector(
    (state: RootState) => state.appointments.advisorAppointments || []
  );
  const { userCalendarSettings } = useSelector(
    (state: RootState) => state.calendarSettings
  );
  // Logged-in user — used to detect self-booking
  const authUser = useSelector((state: RootState) => state.auth.user);

  const detailedProfile = currentAdvisor as any;
  const advisorProfileId: string | null = detailedProfile?.id || null;
  const readableUsernameFallback = (() => {
    const raw = decodeURIComponent(username || "").trim();
    if (!raw) return "";
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(raw);
    if (isUuid) return "";
    return raw
      .replace(/[-_.]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .replace(/\b\w/g, (ch) => ch.toUpperCase());
  })();
  const advisorDisplayName =
    `${detailedProfile?.first_name || ""} ${detailedProfile?.last_name || ""}`.trim() ||
    readableUsernameFallback ||
    "Berater";
  const advisorDisplayAvatar = (() => {
    const raw = detailedProfile?.avatar_url;
    if (typeof raw !== "string") return "/images/agent-2.jpg";
    const cleaned = raw.trim();
    if (
      !cleaned ||
      cleaned.toLowerCase() === "null" ||
      cleaned.toLowerCase() === "undefined"
    ) {
      return "/images/agent-2.jpg";
    }
    return cleaned;
  })();
  const advisorDisplayRating =
    typeof detailedProfile?.average_rating === "number" ? detailedProfile.average_rating : 0;
  const advisorDisplayTotalReviews =
    typeof detailedProfile?.total_reviews === "number" ? detailedProfile.total_reviews : 0;
  const rawDescription = String(eventType?.description || "");
  const decodedDescription = decodeHtmlEntitiesDeep(rawDescription);
  const descriptionSource = decodedDescription;
  const descriptionHtml = sanitizeRichHtml(descriptionSource);
  const hasDescriptionHtml = /<\/?[a-z][\s\S]*>/i.test(descriptionHtml);

  // Self-booking: true when the logged-in user IS the advisor who owns this page
  const isSelfBooking = Boolean(
    authUser && advisorUserId &&
    (
      authUser.id === advisorUserId ||
      (authUser.email && detailedProfile?.email &&
       authUser.email.toLowerCase() === detailedProfile.email.toLowerCase())
    )
  );

  // Override appointment_duration with event type's duration
  const effectiveCalendarSettings = useMemo<CalendarSettings | null>(() => {
    if (!userCalendarSettings) return null;
    return {
      ...(userCalendarSettings as CalendarSettings),
      appointment_duration: eventType?.duration_minutes || (userCalendarSettings as any).appointment_duration || 30,
    };
  }, [userCalendarSettings, eventType]);

  // 1. Fetch event type via public endpoint (no auth required)
  useEffect(() => {
    const fetchEventType = async () => {
      setEventTypeLoading(true);
      setEventTypeError(null);
      try {
        const response = await api.get(`/public/event-types/${username}/${encodeURIComponent(eventSlug)}`);
        setEventType(response.data);
        if (response.data?.user_id) setAdvisorUserId(response.data.user_id);
      } catch {
        setEventTypeError("Event type not found");
      } finally {
        setEventTypeLoading(false);
      }
    };
    if (username && eventSlug) fetchEventType();
  }, [username, eventSlug]);

  // 2. Fetch advisor profile (for display: name, avatar, rating) — wait for resolved UUID
  // Do NOT fall back to username — it may not be a valid backend ID, causing 404
  useEffect(() => {
    if (advisorUserId) dispatch(fetchPublicAdvisorProfile(advisorUserId));
  }, [advisorUserId, dispatch]);

  // 3. Fetch calendar settings for the advisor — wait for resolved UUID
  useEffect(() => {
    if (advisorUserId) dispatch(fetchUserCalendarSettings(advisorUserId));
  }, [advisorUserId, dispatch]);

  // 4. Fetch booked appointments (for time-slot availability).
  // advisorUserId === event_type.user_id === appointments.created_by, so it works
  // directly with the DB query without needing profile-ID resolution.
  useEffect(() => {
    const id = advisorUserId || advisorProfileId;
    if (id) dispatch(fetchAppointmentsByAdvisorId(id));
  }, [advisorUserId, advisorProfileId, dispatch]);

  // Loading state
  if (eventTypeLoading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto" />
          <p className="mt-4 text-gray-600">Lädt...</p>
        </div>
      </div>
    );
  }

  // Not found state
  if (eventTypeError || !eventType) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-800 mb-2">Buchungsseite nicht gefunden</h2>
          <p className="text-gray-600 mb-4">
            Dieser Buchungslink ist nicht mehr gültig oder existiert nicht.
          </p>
          <Link href="/" className="text-blue-600 hover:underline">
            Zurück zur Startseite
          </Link>
        </div>
      </div>
    );
  }

  return (
    <>
      <ToastContainer />
      <main className="min-h-screen bg-gray-50">
        <div className="container max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8 mt-[125px]">
          <div className="bg-white shadow-lg rounded-lg overflow-hidden">

            {/* Header */}
            <div className="bg-[#002D51] text-white p-6">
              <h1 className="text-3xl font-bold">{eventType.title}</h1>
              {eventType.description && (
                hasDescriptionHtml ? (
                  <div
                    className="mt-2 text-blue-200 leading-relaxed [&_ol]:list-decimal [&_ul]:list-disc [&_ol]:pl-6 [&_ul]:pl-6 [&_li]:my-1 [&_p]:mb-2 [&_b]:text-white [&_strong]:text-white"
                    dangerouslySetInnerHTML={{ __html: descriptionHtml }}
                  />
                ) : (
                  <p className="mt-2 text-blue-200 whitespace-pre-wrap">{decodedDescription}</p>
                )
              )}
              {advisorDisplayName && (
                <p className="mt-2 text-blue-100">
                  mit {advisorDisplayName}
                </p>
              )}
              <div className="flex items-center gap-4 mt-3 text-sm text-blue-200">
                <span>⏱ {eventType.duration_minutes} Minuten</span>
                {(eventType.source === "Office Location" || eventType.source === "Phone") && (
                  <>
                    <span>·</span>
                    <span>{eventType.source === "Office Location" ? "Vor Ort" : "Telefon"}</span>
                  </>
                )}
              </div>
            </div>

            {/* Content */}
            <div className="p-6">
              <StepIndicator
                currentStep={currentStep}
                setCurrentStep={setCurrentStep}
                selectedDate={selectedDate}
                selectedTime={selectedTime}
              />

              {/* Step 1: Calendar + Time */}
              {currentStep === 1 && (
                <>
                  {/* Self-booking warning banner — shown to the advisor viewing their own page */}
                  {isSelfBooking && (
                    <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-lg flex items-start gap-3">
                      <svg className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                      </svg>
                      <div>
                        <p className="text-sm font-semibold text-amber-800">Dies ist Ihre eigene Buchungsseite</p>
                        <p className="text-sm text-amber-700 mt-1">
                          Sie können keinen Termin bei sich selbst buchen. Teilen Sie diesen Link mit Kunden, die einen Termin vereinbaren möchten.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Advisor info card */}
                  <div className="mb-8 p-6 bg-[#002D51] rounded-lg">
                    <div className="flex items-start gap-4">
                      <img
                        src={advisorDisplayAvatar}
                        alt={advisorDisplayName}
                        className="w-20 h-20 rounded-full object-cover border-2 border-white"
                        onError={(e) => { e.currentTarget.src = "/images/agent-2.jpg"; }}
                      />
                      <div className="flex-1">
                        <h2 className="text-xl font-bold font-roboto text-white">
                          {advisorDisplayName}
                        </h2>
                        <div className="flex items-center gap-1 my-2">
                          <RatingStars
                            rating={advisorDisplayRating}
                            totalReviews={advisorDisplayTotalReviews}
                          />
                          <span className="ml-1 text-sm text-white">
                            {advisorDisplayRating.toFixed(1)} ({advisorDisplayTotalReviews})
                          </span>
                        </div>
                        <p className="text-sm text-white font-roboto">
                          Auf Fixfinanz sind alle Termine 100% kostenlos und unverbindlich.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="grid lg:grid-cols-2 gap-8">
                    <div>
                      <div className="mx-auto w-fit">
                        <h3 className="text-lg font-semibold mb-3">Datum auswählen</h3>
                        <AppointmentCalendar
                          selectedDate={selectedDate}
                          setSelectedDate={setSelectedDate}
                          userCalendarSettings={effectiveCalendarSettings}
                          advisorAppointments={advisorAppointments}
                        />
                      </div>
                    </div>
                    <div>
                      {selectedDate && effectiveCalendarSettings && (
                        <TimeSlots
                          selectedTime={selectedTime}
                          setSelectedTime={setSelectedTime}
                          selectedDate={selectedDate}
                          userCalendarSettings={effectiveCalendarSettings}
                          advisorAppointments={advisorAppointments}
                          advisorId={advisorProfileId}
                        />
                      )}
                      {selectedDate && selectedTime && (
                        <div className="mt-6">
                          <button
                            onClick={() => { if (!isSelfBooking) setCurrentStep(2); }}
                            disabled={isSelfBooking}
                            className={`w-full py-3 rounded-lg font-medium transition-colors ${
                              isSelfBooking
                                ? "bg-gray-200 text-gray-400 cursor-not-allowed"
                                : "bg-[#002D51] text-white hover:bg-[#001a2e]"
                            }`}
                          >
                            {isSelfBooking ? "Selbstbuchung nicht möglich" : "Weiter zur Bestätigung"}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}

              {/* Step 2: Booking Form */}
              {currentStep === 2 && (
                isSelfBooking ? (
                  /* Hard block for self-booking — no form rendered at all */
                  <div className="flex flex-col items-center justify-center py-16 text-center">
                    <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mb-6">
                      <svg className="w-8 h-8 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                          d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                      </svg>
                    </div>
                    <h2 className="text-2xl font-bold text-gray-800 mb-3">Buchung nicht möglich</h2>
                    <p className="text-gray-600 max-w-md leading-relaxed mb-2">
                      Sie können keinen Termin bei sich selbst buchen.
                    </p>
                    <p className="text-gray-500 text-sm max-w-md leading-relaxed mb-8">
                      Teilen Sie Ihren Buchungslink mit Kunden, Interessenten oder anderen Personen,
                      damit diese einen Termin mit Ihnen vereinbaren können.
                    </p>
                    <button
                      onClick={() => setCurrentStep(1)}
                      className="px-6 py-3 bg-[#002D51] text-white rounded-lg font-medium hover:bg-[#001a2e] transition-colors"
                    >
                      ← Zurück zur Terminauswahl
                    </button>
                  </div>
                ) : (
                  <ConfirmationForm
                    selectedDate={selectedDate}
                    selectedTime={selectedTime}
                    advisorId={advisorProfileId}
                    advisorUserId={advisorUserId || username}
                    advisorName={advisorDisplayName}
                    advisorEmail={detailedProfile?.email || ""}
                    advisorAvatar={advisorDisplayAvatar}
                    advisorRating={advisorDisplayRating}
                    advisorTotalReviews={advisorDisplayTotalReviews}
                    meetingId={eventType.id}
                    eventType={eventType}
                    loggedInUserEmail={authUser?.email || ""}
                    setCurrentStep={setCurrentStep}
                  />
                )
              )}
            </div>
          </div>
        </div>
      </main>
    </>
  );
}
