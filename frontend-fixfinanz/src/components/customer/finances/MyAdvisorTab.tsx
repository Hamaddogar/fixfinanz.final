"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "@/redux/store";
import { fetchCustomersProfileData, updateCustomerAdditionalData } from "@/redux/slices/customersSlice";
import { fetchPublicAdvisorProfile } from "@/redux/slices/advisorsSlice";
import { fetchUserCalendarSettings } from "@/redux/slices/calendarSettingsSlice";
import {
  fetchAppointmentsByAdvisorId,
  fetchAllAppointments,
  createAppointment,
  createPublicAppointment,
} from "@/redux/slices/appointmentsSlice";
import ContactDialog from "@/app/(site)/finanzberater/ContactDialouge";
import { FaStar, FaCog, FaArrowRight } from "react-icons/fa";
import { FaMessage } from "react-icons/fa6";
import { LiaTimesSolid } from "react-icons/lia";
import { ChevronLeft, ChevronRight, Clock3 } from "lucide-react";
import { generateAdvisorSlug } from "@/utils/slugUtils";
import { toast } from "react-toastify";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Calendar } from "@/components/ui/calendar";
import { Card, CardContent } from "@/components/ui/card";
import {
  fetchGoogleCalendarEvents,
  mergeAppointments,
  getCalendarDateRange,
  type NormalizedAppointment,
} from "@/utils/googleCalendarUtils";

// --- Types for embedded calendar/time-slot view ---
interface BookedSlot {
  start_time: string;
  end_time: string;
  status: string;
  appointment_id: string;
}

interface WeeklySchedule {
  weekday: string;
  start: string;
  end: string;
  is_available: boolean;
  booked_slots?: BookedSlot[];
}

interface CalendarSettings {
  weekly_schedule: WeeklySchedule[];
  appointment_duration: number;
}

const WEEKDAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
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
const AppointmentCalendar: React.FC<{
  selectedDate: string | null;
  setSelectedDate: (date: string) => void;
  userCalendarSettings: CalendarSettings | null;
}> = ({ selectedDate, setSelectedDate, userCalendarSettings }) => {
  const [locale, setLocale] = useState<string>("de-DE");
  const [displayMonth, setDisplayMonth] = useState<Date>(new Date());

  useEffect(() => {
    const resolveLocale = (): string => {
      try {
        const stored =
          window.localStorage.getItem("language") ||
          window.localStorage.getItem("locale");
        if (stored) return stored;
      } catch {
        // ignore
      }
      return "de-DE";
    };

    setLocale(resolveLocale());
  }, []);

  const isDateInPast = (date: Date): boolean => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return date < today;
  };

  const isDateAvailable = (date: Date): boolean => {
    if (!userCalendarSettings?.weekly_schedule) return false;
    const weekdayName = WEEKDAY_NAMES[date.getDay()];
    const schedule = userCalendarSettings.weekly_schedule.find(
      (s) => s.weekday === weekdayName,
    );
    return schedule?.is_available ?? false;
  };

  const findNextAvailableDate = (): Date | null => {
    if (!userCalendarSettings?.weekly_schedule) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    for (let i = 0; i < 60; i++) {
      const checkDate = new Date(today);
      checkDate.setDate(today.getDate() + i);
      const weekdayName = WEEKDAY_NAMES[checkDate.getDay()];
      const schedule = userCalendarSettings.weekly_schedule.find(
        (s) => s.weekday === weekdayName,
      );
      if (schedule?.is_available) {
        return checkDate;
      }
    }
    return null;
  };

  useEffect(() => {
    if (!selectedDate && userCalendarSettings?.weekly_schedule) {
      const next = findNextAvailableDate();
      if (next) {
        setSelectedDate(toLocalISODate(next));
        setDisplayMonth(next);
      }
    }
  }, [selectedDate, userCalendarSettings]);

  const selectedDateObj = selectedDate ? isoDateToLocalDate(selectedDate) : undefined;
  const monthLabel = `${displayMonth.toLocaleString(locale, {
    month: "long",
  })} ${displayMonth.getFullYear()}`;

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
    <Card className="w-fit border border-slate-200 shadow-sm">
      <CardContent className="p-4">
        <div className="mb-2 flex items-center justify-between">
          <button
            type="button"
            onClick={handlePrevMonth}
            className="cursor-pointer text-gray-500 hover:text-gray-800"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="text-sm font-semibold text-gray-700 capitalize">
            {monthLabel}
          </span>
          <button
            type="button"
            onClick={handleNextMonth}
            className="cursor-pointer text-gray-500 hover:text-gray-800"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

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

// Time slot list for a selected day
const TimeSlots: React.FC<{
  selectedTime: string | null;
  setSelectedTime: (time: string) => void;
  selectedDate: string | null;
  userCalendarSettings: CalendarSettings | null;
  advisorAppointments: any[];
  advisorId: string | undefined;
}> = ({
  selectedTime,
  setSelectedTime,
  selectedDate,
  userCalendarSettings,
  advisorAppointments,
  advisorId,
}) => {
  // State for merged appointments (FixFinanz + Google Calendar)
  const [mergedAppointments, setMergedAppointments] = useState<NormalizedAppointment[]>([]);
  const [isLoadingGoogleEvents, setIsLoadingGoogleEvents] = useState(false);

  // Fetch Google Calendar events and merge with FixFinanz appointments
  useEffect(() => {
    const loadGoogleCalendarEvents = async () => {
      if (!advisorId) {
        // No advisor, just use FixFinanz appointments
        const normalized = mergeAppointments(advisorAppointments, []);
        setMergedAppointments(normalized);
        return;
      }

      try {
        setIsLoadingGoogleEvents(true);
        const { startDate, endDate } = getCalendarDateRange();
        const googleEvents = await fetchGoogleCalendarEvents(
          advisorId,
          startDate,
          endDate
        );
        
        // Merge FixFinanz appointments with Google Calendar events
        const merged = mergeAppointments(advisorAppointments, googleEvents);
        setMergedAppointments(merged);
      } catch (error) {
        console.error("Error loading Google Calendar events:", error);
        // Fall back to just FixFinanz appointments on error
        const normalized = mergeAppointments(advisorAppointments, []);
        setMergedAppointments(normalized);
      } finally {
        setIsLoadingGoogleEvents(false);
      }
    };

    loadGoogleCalendarEvents();
  }, [advisorAppointments, advisorId]);

  const toMinutes = (t: string) => {
    const [h, m] = t.split(":").map(Number);
    return h * 60 + m;
  };

  const toTimeString = (minutes: number): string => {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  };

  const getDayOfWeek = (dateString: string): string => {
    return getWeekdayNameFromISODate(dateString);
  };

  const isTimeSlotBooked = (timeSlot: string): boolean => {
    if (!selectedDate || !mergedAppointments || mergedAppointments.length === 0) return false;

    const [slotStart, slotEnd] = timeSlot.split(" - ");

    return mergedAppointments.some((appointment) => {
      if (appointment.date === selectedDate && appointment.status !== "cancelled") {
        const appointmentStart = appointment.start_time;
        const appointmentEnd = appointment.end_time || "23:59";

        const slotStartMinutes = toMinutes(slotStart);
        const slotEndMinutes = toMinutes(slotEnd);
        const appointmentStartMinutes = toMinutes(appointmentStart);
        const appointmentEndMinutes = toMinutes(appointmentEnd);

        return (
          (slotStartMinutes >= appointmentStartMinutes &&
            slotStartMinutes < appointmentEndMinutes) ||
          (slotEndMinutes > appointmentStartMinutes &&
            slotEndMinutes <= appointmentEndMinutes) ||
          (slotStartMinutes <= appointmentStartMinutes &&
            slotEndMinutes >= appointmentEndMinutes)
        );
      }
      return false;
    });
  };

  const generateTimeSlots = (): string[] => {
    if (!selectedDate || !userCalendarSettings?.weekly_schedule) return [];

    const dayOfWeek = getDayOfWeek(selectedDate);
    const scheduleForDay = userCalendarSettings.weekly_schedule.find(
      (s) => s.weekday === dayOfWeek,
    );

    if (!scheduleForDay?.is_available || !scheduleForDay.start || !scheduleForDay.end)
      return [];

    const startMinutes = toMinutes(scheduleForDay.start);
    const endMinutes = toMinutes(scheduleForDay.end);
    const slotDuration = userCalendarSettings.appointment_duration || 30;

    const slots: string[] = [];
    const now = new Date();
    const isToday = new Date(selectedDate).toDateString() === now.toDateString();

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
      if (!isTimeSlotBooked(displayTime)) {
        slots.push(displayTime);
      }
    }

    return slots;
  };

  const timeSlots = useMemo(generateTimeSlots, [
    selectedDate,
    userCalendarSettings,
    mergedAppointments,
  ]);

  return (
    <div>
      <h3 className="mb-3 text-lg font-semibold text-slate-800">Verfügbare Termine</h3>
      {isLoadingGoogleEvents && (
        <p className="text-xs text-gray-500 mb-2">Lädt Google Calendar Termine...</p>
      )}
      {timeSlots.length > 0 ? (
        <div className="grid grid-cols-3 gap-2">
          {timeSlots.map((slot) => (
            <button
              key={slot}
              type="button"
              onClick={() => setSelectedTime(slot)}
              className={`flex items-center gap-2 whitespace-nowrap rounded-xl border px-4 py-2 text-sm transition-all ${
                selectedTime === slot
                  ? "border-[#002B4E] bg-[#002B4E] text-white"
                  : "border-gray-200 bg-gray-50 text-gray-700 hover:border-[#002D51] hover:bg-[#002D51] hover:text-white"
              }`}
            >
              <Clock3
                className={`h-4 w-4 ${
                  selectedTime === slot ? "text-white" : "text-gray-400"
                }`}
              />
              <span className="whitespace-nowrap font-medium tabular-nums">{slot}</span>
            </button>
          ))}
        </div>
      ) : (
        <p className="text-xs text-gray-500">
          Keine verfügbaren Termine an diesem Tag.
        </p>
      )}
    </div>
  );
};

const MyAdvisorTab: React.FC = () => {
  const dispatch = useDispatch<AppDispatch>();
  const router = useRouter();

  const profile = useSelector(
    (s: RootState) => s.customers.customerProfileData,
  ) as any;
  const { currentAdvisor, isLoading: advisorLoading } = useSelector(
    (s: RootState) => s.advisors,
  );
  const { user } = useSelector((s: RootState) => s.auth);
  const { userCalendarSettings } = useSelector(
    (s: RootState) => s.calendarSettings,
  ) as { userCalendarSettings: CalendarSettings | null };
  const advisorAppointments = useSelector(
    (s: RootState) => s.appointments.advisorAppointments || [],
  );
  const allAppointments = useSelector(
    (s: RootState) => s.appointments.allAppointments || [],
  );
  const appointmentsLoading = useSelector(
    (s: RootState) => s.appointments.isLoading,
  );

  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [isContactOpen, setIsContactOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [advisorViewTab, setAdvisorViewTab] = useState<"book" | "all-dates">(
    "book",
  );
  const [dismissedTransferNotification, setDismissedTransferNotification] =
    useState(false);

  // Embedded booking form state
  const [phoneForBooking, setPhoneForBooking] = useState<string>("");
  const [bookingMessage, setBookingMessage] = useState<string>("");
  const [isBooking, setIsBooking] = useState<boolean>(false);

  const transferNotification = (profile as any)?.additional_data?.transfer_request_notification;

  // Load customer profile and then advisor data
  useEffect(() => {
    const userStr = localStorage.getItem("user");
    if (!userStr) return;

    try {
      const parsed = JSON.parse(userStr);
      if (parsed?.id) {
        dispatch(fetchCustomersProfileData({ id: String(parsed.id) }));
      }
    } catch {
      // ignore
    }
  }, [dispatch]);

  const advisorUserId = profile?.consultant_id as string | undefined;
  const advisorProfileId = (currentAdvisor as any)?.id as string | undefined;

  // Prefill phone field for booking from logged-in user profile
  useEffect(() => {
    if (user?.phone && !phoneForBooking) {
      setPhoneForBooking(user.phone);
    }
  }, [user, phoneForBooking]);

  useEffect(() => {
    if (!advisorUserId) return;
    dispatch(fetchPublicAdvisorProfile(advisorUserId));
    dispatch(fetchUserCalendarSettings(advisorUserId));
    dispatch(fetchAppointmentsByAdvisorId(advisorUserId));
  }, [advisorUserId, dispatch]);

  useEffect(() => {
    dispatch(fetchAllAppointments());
  }, [dispatch]);

  const advisorName = useMemo(() => {
    if (!currentAdvisor) return "Kein Berater vorhanden";
    const first = (currentAdvisor as any).first_name || "";
    const last = (currentAdvisor as any).last_name || "";
    const full = `${first} ${last}`.trim();
    return full || "Dein Finanzberater";
  }, [currentAdvisor]);

  const to24Time = (timeValue?: string) => {
    if (!timeValue) return "00:00:00";
    const value = String(timeValue);
    if (value.includes("AM") || value.includes("PM")) {
      const [time, period] = value.split(" ");
      const [hours, minutes] = time.split(":").map(Number);
      let normalizedHours = hours;

      if (period === "PM" && normalizedHours < 12) normalizedHours += 12;
      if (period === "AM" && normalizedHours === 12) normalizedHours = 0;

      return `${String(normalizedHours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:00`;
    }
    if (value.split(":").length === 2) return `${value}:00`;
    return value;
  };

  const sortedAllDatesAppointments = useMemo(() => {
    return [...allAppointments].sort((a, b) => {
      const timeA = new Date(`${a.date}T${to24Time(a.start_time)}`).getTime();
      const timeB = new Date(`${b.date}T${to24Time(b.start_time)}`).getTime();
      return timeB - timeA;
    });
  }, [allAppointments]);

  const formatDate = (dateString: string) =>
    new Date(dateString).toLocaleDateString("de-DE", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });

  const formatTime = (timeString?: string) => {
    if (!timeString) return "-";
    const [hours, minutes] = String(timeString).split(":");
    return `${hours}:${minutes}`;
  };

  const advisorTitle = useMemo(() => {
    if (!currentAdvisor) return "";
    const a: any = currentAdvisor;
    return (
      a.category_name ||
      a.service_title ||
      "Finanzexperte"
    );
  }, [currentAdvisor]);

  const advisorRating = (currentAdvisor as any)?.average_rating as
    | number
    | undefined;
  const advisorLocation = useMemo(() => {
    const a: any = currentAdvisor;
    if (!a) return "";
    if (a.address) {
      const parts: string[] = [];
      if (a.address.postal_code) parts.push(a.address.postal_code);
      if (a.address.city) parts.push(a.address.city);
      if (
        a.address.country &&
        a.address.city &&
        a.address.country.toLowerCase() !== a.address.city.toLowerCase()
      ) {
        parts.push(a.address.country);
      }
      return parts.join(", ");
    }
    return a.location || "";
  }, [currentAdvisor]);

  const handleOpenSettings = () => {
    setIsSettingsOpen(true);
  };

  const handleDismissTransferNotification = async () => {
    if (!profile?.id) return;
    // Optimistically hide the box so the UI reacts instantly.
    setDismissedTransferNotification(true);

    try {
      const existingAdditional = (profile as any)?.additional_data || {};
      const { transfer_request_notification, ...rest } = existingAdditional || {};
      await dispatch(
        updateCustomerAdditionalData({
          customerId: String(profile.id),
          additionalData: rest,
        }),
      ).unwrap();
    } catch (e) {
      console.error("Failed to dismiss transfer notification", e);
      // If the API call fails, show it again so the state doesn't drift.
      setDismissedTransferNotification(false);
    }
  };

  const handleEmbeddedBooking = async (
    e?: React.MouseEvent<HTMLButtonElement>,
  ) => {
    e?.preventDefault();
    e?.stopPropagation();
    if (!advisorUserId || !advisorProfileId || !currentAdvisor) {
      toast.error("Beraterdaten konnten nicht geladen werden. Bitte Seite neu laden.");
      return;
    }

    if (!selectedDate || !selectedTime) {
      toast.error("Bitte wähle Datum und Uhrzeit für deinen Termin.");
      return;
    }

    if (!user) {
      toast.error("Du musst eingeloggt sein, um einen Termin zu buchen.");
      return;
    }

    if (!phoneForBooking || !phoneForBooking.trim()) {
      toast.error("Bitte gib eine Telefonnummer für den Termin an.");
      return;
    }

    const [startTime, endTime] = selectedTime.split(" - ");
    const normalizedDate = selectedDate; // already in YYYY-MM-DD format
    const customerFirstName = String((user as any)?.first_name || "").trim();
    const customerLastName = String((user as any)?.last_name || "").trim();
    const customerEmail = String(
      (user as any)?.email || (user as any)?.lead_email || "",
    ).trim();
    const customerDisplayName =
      `${customerFirstName} ${customerLastName}`.trim() ||
      customerEmail ||
      "Kunde";

    const basePayload = {
      advisor_id: advisorProfileId,
      date: normalizedDate,
      start_time: startTime,
      end_time: endTime,
      title: `Termin mit ${customerDisplayName}`,
      description: bookingMessage,
      type: "video",
      source: "Google Meet",
      email: customerEmail,
      first_name: customerFirstName,
      last_name: customerLastName,
      phone: phoneForBooking,
    };

    const role = String((user as any)?.role || "").trim().toLowerCase();
    const internalRoles = [
      "admin",
      "manager",
      "co-admin",
      "financial-advisor",
      "premium-financial-advisor",
      "free-financial-advisor",
      "agency-financial-advisor",
    ];
    const shouldUsePublicBooking = !internalRoles.includes(role);

    try {
      setIsBooking(true);
      let bookingResult: any = null;

      if (shouldUsePublicBooking) {
        // Customer-facing roles (including user/ceo) should book via public flow.
        bookingResult = await dispatch(
          createPublicAppointment({
            ...basePayload,
            // public appointment DTO supports `message` as well
            message: bookingMessage,
          } as any),
        ).unwrap();
      } else {
        // Advisors/admin/internal roles can use the authenticated endpoint.
        bookingResult = await dispatch(createAppointment(basePayload as any)).unwrap();
      }

      const backendMessage =
        typeof bookingResult?.message === "string"
          ? bookingResult.message
          : null;
      const bookingSucceeded =
        shouldUsePublicBooking ? bookingResult?.success !== false : true;

      if (!bookingSucceeded) {
        throw new Error(
          backendMessage || "Die Terminbuchung ist fehlgeschlagen.",
        );
      }

      toast.success(backendMessage || "Dein Termin wurde erfolgreich gebucht.");
      // Refresh advisor appointments so newly booked slot is no longer offered
      dispatch(fetchAppointmentsByAdvisorId(advisorUserId));
    } catch (error: any) {
      console.error("Failed to book appointment", error);
      const message = Array.isArray(error?.message)
        ? error.message.join(", ")
        : typeof error?.message === "string"
          ? error.message
          : typeof error?.error === "string"
            ? error.error
            : typeof error === "string"
              ? error
              : "Die Terminbuchung ist fehlgeschlagen.";
      toast.error(message);
    } finally {
      setIsBooking(false);
    }
  };

  return (
    <div className="w-full space-y-6">
      {transferNotification && !dismissedTransferNotification && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm font-roboto flex items-start justify-between gap-4 ${
            transferNotification.status === "accept"
              ? "border-green-400 bg-green-50 text-green-900"
              : "border-yellow-400 bg-yellow-50 text-yellow-900"
          }`}
        >
          <div>
            <p className="font-semibold mb-1">Important point</p>
            {transferNotification.status === "accept" ? (
              <p>
                The advisor{" "}
                <span className="font-semibold">
                  {transferNotification.new_advisor_name || advisorName}
                </span>{" "}
                has confirmed your request. Now this is your new financial advisor.
              </p>
            ) : (
              <p>
                The advisor{" "}
                <span className="font-semibold">
                  {transferNotification.new_advisor_name || advisorName}
                </span>{" "}
                has rejected your request. Your advisor still is{" "}
                <span className="font-semibold">
                  {transferNotification.old_advisor_name || advisorName}
                </span>
                .
              </p>
            )}
          </div>
            <button
              type="button"
              onClick={handleDismissTransferNotification}
              className="ml-4 shrink-0 rounded-md !bg-[#002D51] px-2 py-1 text-xs font-medium !text-white hover:!bg-[#003D71]"
            >
            Dismiss
          </button>
        </div>
      )}

      {/* Advisor header section */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 flex flex-col gap-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-xl md:text-2xl font-semibold text-secondary font-roboto">
              Mein Finanzberater
            </h1>
            <p className="mt-1 text-sm text-gray-500 font-roboto">
              Dein persönlicher Ansprechpartner
            </p>
          </div>
          <button
            type="button"
            onClick={handleOpenSettings}
            className="inline-flex items-center gap-2 rounded-lg !bg-[#002D51] px-3 py-2 text-xs font-medium !text-white hover:!bg-[#003D71]"
          >
            <FaCog className="text-sm" />
            <span>Einstellungen</span>
          </button>
        </div>

        <div className="flex flex-col md:flex-row items-center md:items-start gap-6">
          <div className="flex items-center gap-4 w-full md:w-auto">
            <img
              src={
                (currentAdvisor as any)?.avatar_url ||
                "/images/agent-2.jpg"
              }
              alt={advisorName}
              className="w-20 h-20 rounded-full object-cover border border-gray-200"
              onError={(e) => {
                e.currentTarget.src = "/images/agent-2.jpg";
              }}
            />
            <div>
              <p className="text-sm font-semibold text-secondary font-roboto">
                {advisorName}
              </p>
              {advisorTitle && (
                <span className="inline-flex mt-1 px-3 py-0.5 rounded-full bg-blue-50 text-xs font-medium text-blue-700">
                  {advisorTitle}
                </span>
              )}
              <div className="flex items-center gap-1 mt-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <FaStar
                    key={star}
                    className={`w-4 h-4 ${
                      advisorRating && star <= Math.floor(advisorRating)
                        ? "text-yellow-400"
                        : "text-gray-300"
                    }`}
                  />
                ))}
                {typeof advisorRating === "number" && (
                  <span className="ml-1 text-xs text-gray-600">
                    {advisorRating.toFixed(1)}
                  </span>
                )}
              </div>
              {advisorLocation && (
                <p className="mt-2 text-xs text-gray-500 font-roboto">
                  {advisorLocation}
                </p>
              )}
              {advisorUserId && currentAdvisor && (
                <Link
                  href={`/finanzberater/${generateAdvisorSlug(
                    (currentAdvisor as any).username,
                    (currentAdvisor as any).first_name,
                    (currentAdvisor as any).last_name,
                    advisorUserId
                  )}`}
                  className="mt-2 inline-flex text-xs text-blue-600 hover:underline font-roboto"
                >
                  Zum öffentlichen Profil
                </Link>
              )}
            </div>
          </div>

          <div className="flex flex-1 justify-end md:justify-end w-full md:w-auto">
            <button
              type="button"
              onClick={() => setIsContactOpen(true)}
              disabled={!advisorUserId}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#002D51] px-4 py-2 text-sm font-medium text-white hover:bg-[#003D71] disabled:opacity-60"
            >
              <FaMessage />
              <span>Nachricht senden</span>
            </button>
          </div>
        </div>
      </div>

      <Tabs
        value={advisorViewTab}
        onValueChange={(value) => setAdvisorViewTab(value as "book" | "all-dates")}
        className="w-full rounded-xl border border-slate-200 bg-white shadow-sm"
      >
        <div className="px-5 pt-5">
          <TabsList className="h-auto w-full justify-start rounded-none border-b border-gray-200 bg-transparent p-0">
            <TabsTrigger
              value="book"
              className="rounded-none border-b-2 border-transparent px-1 pb-3 pt-0 text-sm font-semibold text-gray-500 shadow-none data-[state=active]:border-[#002D51] data-[state=active]:bg-transparent data-[state=active]:text-[#002D51]"
            >
              Termin buchen
            </TabsTrigger>
            <TabsTrigger
              value="all-dates"
              className="ml-6 rounded-none border-b-2 border-transparent px-1 pb-3 pt-0 text-sm font-semibold text-gray-500 shadow-none data-[state=active]:border-[#002D51] data-[state=active]:bg-transparent data-[state=active]:text-[#002D51]"
            >
              All dates
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="book" className="mt-0 px-6 pb-6 pt-5">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2 mb-4">
              <div>
                <h2 className="text-lg md:text-xl font-semibold text-secondary font-roboto">
                  Termin buchen
                </h2>
                <p className="mt-1 text-sm text-gray-500 font-roboto">
                  Buche einen Termin mit deinem Finanzberater
                </p>
              </div>
            </div>

            {advisorLoading && !currentAdvisor && (
              <p className="text-sm text-gray-500 font-roboto">
                Daten werden geladen...
              </p>
            )}

            {!advisorUserId && !advisorLoading && (
              <p className="text-sm text-gray-500 font-roboto">
                Du besitzt noch keinen persönlichen Finanzberater
              </p>
            )}

            {advisorUserId && currentAdvisor && (
              <div className="mt-4 flex items-start gap-4">
                <div className="w-[360px] shrink-0">
                  <h3 className="mb-3 text-lg font-semibold text-slate-800">
                    Datum auswählen
                  </h3>
                  <AppointmentCalendar
                    selectedDate={selectedDate}
                    setSelectedDate={setSelectedDate}
                    userCalendarSettings={userCalendarSettings}
                  />
                </div>

                <div className="min-w-0 flex flex-1 flex-col gap-4">
                  <TimeSlots
                    selectedTime={selectedTime}
                    setSelectedTime={setSelectedTime}
                    selectedDate={selectedDate}
                    userCalendarSettings={userCalendarSettings}
                    advisorAppointments={advisorAppointments}
                    advisorId={advisorUserId}
                  />

                  <div className="mt-2 space-y-3">
                    <div className="text-xs text-gray-700 font-roboto bg-gray-50 rounded-lg p-3">
                      <p>
                        <span className="font-semibold">Ausgewähltes Datum:</span>{" "}
                        {selectedDate
                          ? new Date(selectedDate).toLocaleDateString("de-DE")
                          : "Bitte wähle ein Datum"}
                      </p>
                      <p className="mt-1">
                        <span className="font-semibold">Ausgewählte Uhrzeit:</span>{" "}
                        {selectedTime || "Bitte wähle eine Uhrzeit"}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          Telefonnummer<span className="text-red-500">*</span>
                        </label>
                        <input
                          type="tel"
                          value={phoneForBooking}
                          onChange={(e) => setPhoneForBooking(e.target.value)}
                          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-[#002D51]"
                          placeholder="+49..."
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          Deine Nachricht an den Berater (optional)
                        </label>
                        <textarea
                          value={bookingMessage}
                          onChange={(e) => setBookingMessage(e.target.value)}
                          rows={3}
                          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-xs resize-none focus:outline-none focus:ring-1 focus:ring-[#002D51]"
                          placeholder="Short info what you would like to discuss."
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => void handleEmbeddedBooking(e)}
                      disabled={
                        isBooking ||
                        !selectedDate ||
                        !selectedTime
                      }
                      className="inline-flex items-center justify-center rounded-lg bg-[#002D51] px-4 py-2 text-sm font-medium text-white hover:bg-[#003D71] disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      {isBooking ? "Booking..." : "Book appointment"}
                    </button>

                    <p className="text-[11px] text-gray-500 font-roboto">
                      Alle Termine über Fixfinanz sind kostenlos und unverbindlich.
                    </p>
                  </div>
                </div>
              </div>
            )}
        </TabsContent>
        <TabsContent value="all-dates" className="mt-0 px-6 pb-6 pt-5">
            <div className="mb-4">
              <h2 className="text-lg md:text-xl font-semibold text-secondary font-roboto">
                All Dates
              </h2>
              <p className="mt-1 text-sm text-gray-500 font-roboto">
                Alle vergangenen und zukünftigen Termine mit deinen Finanzberatern.
              </p>
            </div>

            {appointmentsLoading ? (
              <div className="py-8 text-center text-sm text-gray-500">Daten werden geladen...</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200">
                      <th className="text-left py-3 px-2 text-sm font-semibold text-slate-700">Datum</th>
                      <th className="text-left py-3 px-2 text-sm font-semibold text-slate-700">Zeit</th>
                      <th className="text-left py-3 px-2 text-sm font-semibold text-slate-700">Titel</th>
                      <th className="text-left py-3 px-2 text-sm font-semibold text-slate-700">Berater</th>
                      <th className="text-left py-3 px-2 text-sm font-semibold text-slate-700">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedAllDatesAppointments.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-sm text-slate-500">
                          Keine Termine gefunden.
                        </td>
                      </tr>
                    ) : (
                      sortedAllDatesAppointments.map((appointment, index) => {
                        const advisor =
                          typeof appointment.created_by === "object"
                            ? `${appointment.created_by.first_name || ""} ${appointment.created_by.last_name || ""}`.trim()
                            : "Finanzberater";
                        const isPast =
                          new Date(`${appointment.date}T${to24Time(appointment.end_time || appointment.start_time)}`) <
                          new Date();

                        return (
                          <tr
                            key={
                              appointment.id ||
                              `${appointment.date}-${appointment.start_time}-${index}`
                            }
                            className="border-b border-slate-100"
                          >
                            <td className="py-2 px-2 text-sm text-slate-700">{formatDate(appointment.date)}</td>
                            <td className="py-2 px-2 text-sm text-slate-700">
                              {formatTime(appointment.start_time)}
                              {appointment.end_time ? ` - ${formatTime(appointment.end_time)}` : ""}
                            </td>
                            <td className="py-2 px-2 text-sm text-slate-700">{appointment.title || "Termin"}</td>
                            <td className="py-2 px-2 text-sm text-slate-700">{advisor || "Finanzberater"}</td>
                            <td className="py-2 px-2 text-sm">
                              <span
                                className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                                  isPast ? "bg-slate-200 text-slate-700" : "bg-emerald-100 text-emerald-700"
                                }`}
                              >
                                {isPast ? "Vergangen" : "Bevorstehend"}
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            )}
        </TabsContent>
      </Tabs>

      <ContactDialog
        isOpen={isContactOpen}
        onClose={() => setIsContactOpen(false)}
        recipientName={advisorName}
        advisorId={advisorUserId || ""}
        avatarUrl={(currentAdvisor as any)?.avatar_url}
        rating={advisorRating || 0}
        reviewCount={(currentAdvisor as any)?.total_reviews || 0}
      />

      {/* Settings modal for changing advisor */}
      {isSettingsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="w-full max-w-lg bg-white rounded-xl shadow-xl p-6 relative">
            <button
              type="button"
              onClick={() => setIsSettingsOpen(false)}
              className="absolute right-4 top-4 text-gray-400 hover:text-gray-600 text-xl leading-none"
            >
              <LiaTimesSolid />
            </button>

            <h2 className="text-lg md:text-xl font-semibold text-secondary font-roboto mb-4">
              Einstellungen
            </h2>

            <div className="flex items-center gap-3 mb-4 p-3 rounded-lg bg-gray-50">
              <span className="w-3 h-3 rounded-full bg-green-500" />
              <span className="text-xs md:text-sm text-gray-600 font-roboto flex-1">
                Dein aktueller Finanzberater
              </span>
              <div className="flex items-center gap-2">
                <img
                  src={(currentAdvisor as any)?.avatar_url || "/images/agent-2.jpg"}
                  alt={advisorName}
                  className="w-8 h-8 rounded-full object-cover border border-gray-200"
                  onError={(e) => {
                    e.currentTarget.src = "/images/agent-2.jpg";
                  }}
                />
                <span className="text-sm font-medium text-secondary font-roboto">
                  {currentAdvisor ? advisorName : (
                    <span className="text-gray-400">Kein Berater vorhanden</span>
                  )}
                </span>
              </div>
            </div>

            <p className="text-sm text-gray-700 font-roboto mb-4">
              Möchtest du zu einem anderen Finanzberater wechseln?
            </p>

            <button
              type="button"
              onClick={() => {
                setIsSettingsOpen(false);
                router.push("/finanzberater");
              }}
              className="w-full mb-3 flex items-center justify-between rounded-full !bg-[#002D51] px-4 py-2 text-sm font-medium !text-white hover:!bg-[#003D71] transition-colors"
            >
              <span>Zum Experten-Marktplatz</span>
              <span className="text-lg">
                <FaArrowRight />
              </span>
            </button>

            <p className="mt-2 text-xs text-gray-500 font-roboto">
              Hinweis: Deine aktuelle finanzielle Betreuung mit {currentAdvisor ? advisorName : "deinem Finanzberater"} endet, wenn du im Experten-Marktplatz einen neuen Berater auswählst.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export default MyAdvisorTab;
