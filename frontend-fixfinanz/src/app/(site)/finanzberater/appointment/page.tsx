"use client";
import Button from "@/components/shared/Button";
import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useDispatch, useSelector } from "react-redux";
import { fetchPublicAdvisorProfile, fetchPublicAdvisors } from "@/redux/slices/advisorsSlice";
import {
  fetchAppointmentsByAdvisorId,
  createAppointment,
  createPublicAppointment,
  selectAppointmentsLoading,
  selectAppointmentsError,
  selectAppointmentsSuccess,
} from "@/redux/slices/appointmentsSlice";
import { AppDispatch, RootState } from "@/redux/store";
import { FaLink, FaStar, FaStarHalfAlt, FaLock, FaCheck } from "react-icons/fa";
import { FaFacebook, FaInstagram, FaTiktok, FaLinkedin } from "react-icons/fa6";
import { IoIosArrowBack, IoIosArrowForward } from "react-icons/io";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import {
  fetchGoogleCalendarEvents,
  mergeAppointments,
  getCalendarDateRange,
  type NormalizedAppointment,
  GoogleCalendarEvent,
} from "@/utils/googleCalendarUtils";
import { createSyncTracker, saveSyncTracker } from "@/utils/appointmentSyncUtils";
import { fetchUserCalendarSettings } from "@/redux/slices/calendarSettingsSlice";
import { extractUsernameFromSlug } from "@/utils/slugUtils";

// Step indicator component for the booking process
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
}) => {
  return (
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
        ></div>
      </div>

      <div className="flex flex-col items-center">
        <div
          className={`flex cursor-pointer items-center w-[200px] ${
            selectedDate && selectedTime ? "opacity-100" : " opacity-50"
          } ${currentStep === 2 ? "text-[#27AD5F]" : "text-gray-600"}`}
          onClick={() => {
            if (selectedDate && selectedTime) {
              setCurrentStep(2);
            }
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
        {/* Border line underneath second tab */}
        <div
          className={`h-[1px] w-full mt-2 ${
            currentStep === 2 ? "bg-[#27AD5F]" : "bg-transparent"
          }`}
        ></div>
      </div>
    </div>
  );
};

// Interfaces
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

interface DetailedAdvisorProfile {
  id: string;
  user_id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone?: string;
  avatar_url: string;
  about?: string;
  service_title?: string;
  category_name?: string;
  website?: string;
  facebook_url?: string;
  instagram_url?: string;
  linkedin_url?: string;
  tiktok_url?: string;
  weekly_schedule?: WeeklySchedule[];
  average_rating?: number;
  total_reviews?: number;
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

// Date helpers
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
  // Fallback (should be avoided for YYYY-MM-DD because of UTC parsing behavior)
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

// Calendar component - UPDATED to use userCalendarSettings
const AppointmentCalendar = ({
  selectedDate,
  setSelectedDate,
  userCalendarSettings,
}: {
  selectedDate: string | null;
  setSelectedDate: (date: string) => void;
  userCalendarSettings: CalendarSettings | null;
}) => {
  const [currentMonth, setCurrentMonth] = useState(new Date().getMonth());
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear());

  const days = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
  const monthNames = [
    "Januar", "Februar", "März", "April", "Mai", "Juni",
    "Juli", "August", "September", "Oktober", "November", "Dezember",
  ];

  const getDayOfWeek = (isoDate: string): string => {
    return getWeekdayNameFromISODate(isoDate);
  };

  const goToPrevMonth = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear(currentYear - 1);
    } else {
      setCurrentMonth(currentMonth - 1);
    }
  };

  const goToNextMonth = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear(currentYear + 1);
    } else {
      setCurrentMonth(currentMonth + 1);
    }
  };

  const handleDateSelect = (year: number, month: number, day: number) => {
    const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(
      day
    ).padStart(2, "0")}`;

    // Check if date is in the past
    const selectedDateObj = new Date(year, month, day);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (selectedDateObj < today) {
      return; // Don't allow selection of past dates
    }

    // Check if date is available using userCalendarSettings
    if (userCalendarSettings?.weekly_schedule) {
      const dayOfWeek = getDayOfWeek(dateStr);
      const scheduleForDay = userCalendarSettings.weekly_schedule.find(
        (s) => s.weekday === dayOfWeek
      );

      if (!scheduleForDay?.is_available) {
        return; // Don't allow selection of OFF days
      }
    }

    setSelectedDate(dateStr);
  };

  // Find the next available date using userCalendarSettings
  const findNextAvailableDate = (): string | null => {
    if (!userCalendarSettings?.weekly_schedule) return null;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Check next 60 days for availability
    for (let i = 0; i < 60; i++) {
      const checkDate = new Date(today);
      checkDate.setDate(today.getDate() + i);

      const checkDateStr = toLocalISODate(checkDate);
      const dayOfWeek = getDayOfWeek(checkDateStr);
      const scheduleForDay = userCalendarSettings.weekly_schedule.find(
        (s) => s.weekday === dayOfWeek
      );

      if (scheduleForDay?.is_available) {
        // If it's today, check if there are still available time slots
        if (i === 0) {
          // Guard against invalid schedule data
          if (!scheduleForDay.end) continue;

          const now = new Date();
          const [endHour, endMin] = scheduleForDay.end.split(":").map(Number);
          const endTime = new Date();
          endTime.setHours(endHour, endMin, 0, 0);

          if (now < endTime) {
            return checkDateStr;
          }
        } else {
          return checkDateStr;
        }
      }
    }
    return null;
  };

  // Auto-select today or next available date
  useEffect(() => {
    if (!selectedDate && userCalendarSettings?.weekly_schedule) {
      const nextAvailableDate = findNextAvailableDate();
      if (nextAvailableDate) {
        setSelectedDate(nextAvailableDate);

        // Update calendar view to show the selected date
        const date = isoDateToLocalDate(nextAvailableDate);
        setCurrentMonth(date.getMonth());
        setCurrentYear(date.getFullYear());
      }
    }
  }, [userCalendarSettings, selectedDate]);

  // Update calendar view when selected date changes
  useEffect(() => {
    if (selectedDate) {
      const date = isoDateToLocalDate(selectedDate);
      setCurrentMonth(date.getMonth());
      setCurrentYear(date.getFullYear());
    }
  }, [selectedDate]);

  const buildCalendarDays = (): CalendarDay[][] => {
    const firstDay = new Date(currentYear, currentMonth, 1).getDay();
    const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(currentYear, currentMonth, 0).getDate();

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const calendarDays: CalendarDay[][] = [];
    let week: CalendarDay[] = [];
    let dayCount = 1;
    let nextMonthDay = 1;

    for (let i = 0; i < 6; i++) {
      for (let j = 0; j < 7; j++) {
        if (i === 0 && j < firstDay) {
          const prevMonthDay = daysInPrevMonth - firstDay + j + 1;
          const prevMonth = currentMonth === 0 ? 11 : currentMonth - 1;
          const prevYear = currentMonth === 0 ? currentYear - 1 : currentYear;

          week.push({
            day: prevMonthDay,
            month: prevMonth,
            year: prevYear,
            isCurrentMonth: false,
            isSelected: false,
            isAvailable: false,
            hasAvailableSlots: false,
            isPast: false,
            hasAppointments: false,
            display: prevMonthDay,
          });
        } else if (dayCount <= daysInMonth) {
          const dateToCheck = new Date(currentYear, currentMonth, dayCount);
          const isPast = dateToCheck < today;
          const dateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, "0")}-${String(dayCount).padStart(2, "0")}`;
          const isSelected = selectedDate === dateStr;

          // Get weekday name for this date
          const weekdayName = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][dateToCheck.getDay()];

          // Check if this weekday is available in the user's calendar settings
          let isAvailable = false;
          let hasSlots = false;

          if (userCalendarSettings?.weekly_schedule) {
            const scheduleForDay = userCalendarSettings.weekly_schedule.find(
              (s) => s.weekday === weekdayName
            );
            isAvailable = scheduleForDay?.is_available || false;
            hasSlots = isAvailable && !isPast;
          }

          week.push({
            day: dayCount,
            month: currentMonth,
            year: currentYear,
            isCurrentMonth: true,
            isSelected,
            isAvailable,
            hasAppointments: hasSlots,
            hasAvailableSlots: hasSlots,
            isPast,
            display: dayCount,
          });
          dayCount++;
        } else {
          const nextYear = currentMonth === 11 ? currentYear + 1 : currentYear;

          week.push({
            day: nextMonthDay,
            month: currentMonth + 1,
            year: nextYear,
            isCurrentMonth: false,
            isSelected: false,
            isAvailable: false,
            hasAvailableSlots: false,
            isPast: false,
            hasAppointments: false,
            display: nextMonthDay,
          });
          nextMonthDay++;
        }
      }

      calendarDays.push(week);
      week = [];
    }

    return calendarDays;
  };

  const calendarDays = buildCalendarDays();

  return (
    <div className="mb-6">
      <div className="bg-[#002D51] text-white p-4 flex justify-between items-center rounded-t-lg">
        <a href="#" onClick={goToPrevMonth} className="text-2xl">
          <IoIosArrowBack />
        </a>
        <span className="text-2xl font-bold">
          {monthNames[currentMonth]} {currentYear}
        </span>
        <a href="#" onClick={goToNextMonth} className="text-2xl">
          <IoIosArrowForward />
        </a>
      </div>
      <table className="w-full border-collapse">
        <thead>
          <tr>
            {days.map((day, index) => (
              <th
                key={index}
                className="p-3 xsm:p-1 text-center text-[#366991]"
              >
                {day}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {calendarDays.map((week, weekIndex) => (
            <tr key={weekIndex}>
              {week.map((day, dayIndex) => {
                // Determine if date is disabled (past or OFF day from user settings)
                const isDisabled = day.isPast || !day.isAvailable;
                const isSelectable = day.isCurrentMonth && !day.isPast && day.isAvailable;

                return (
                  <td
                    key={dayIndex}
                    className={`p-3 xsm:p-1 text-center relative
                      ${!day.isCurrentMonth
                        ? "text-gray-300 cursor-not-allowed"
                        : isDisabled
                          ? "text-gray-400 cursor-not-allowed bg-gray-100" // Same style for past dates and OFF days
                          : day.isSelected
                            ? "bg-[#002D51] text-white rounded-lg cursor-pointer"
                            : day.hasAppointments
                              ? day.hasAvailableSlots
                                ? "cursor-pointer hover:bg-green-100 text-green-600 font-semibold"
                                : "cursor-pointer hover:bg-orange-100 text-orange-600"
                              : "cursor-pointer hover:bg-gray-100 text-gray-700"
                      }`}
                    onClick={() => isSelectable && handleDateSelect(day.year, day.month, day.day)}
                  >
                    {day.display}

                    {day.isCurrentMonth && day.hasAppointments && !isDisabled && (
                      <div
                        className={`absolute bottom-1 right-1 w-2 h-2 rounded-full ${day.hasAvailableSlots ? "bg-green-500" : "bg-orange-500"
                          }`}
                      ></div>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>

      {/* Legend */}
      <div className="p-3 text-xs text-gray-600 bg-gray-50 rounded-b-lg">
        <div className="flex items-center gap-4 justify-center">
          <div className="flex items-center gap-1">
            <div className="w-2 h-2 bg-green-500 rounded-full"></div>
            <span>Verfügbare Termine</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-2 h-2 bg-gray-400 rounded-full"></div>
            <span>Vergangene Termine & freie Tage</span>
          </div>
        </div>
      </div>
    </div>
  );
};

// Time slots selection component - UPDATED to hide booked slots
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
  // State for merged appointments (FixFinanz + Google Calendar)
  const [mergedAppointments, setMergedAppointments] = useState<NormalizedAppointment[]>([]);
  const [isLoadingGoogleEvents, setIsLoadingGoogleEvents] = useState(false);
  const [googleCalendarEvents, setGoogleCalendarEvents] = useState<GoogleCalendarEvent[]>([]);

  // Fetch Google Calendar events and merge with FixFinanz appointments
  useEffect(() => {
    const loadGoogleCalendarEvents = async () => {
      if (!advisorId) {
        setGoogleCalendarEvents([]);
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
        
        setGoogleCalendarEvents(googleEvents);
      } catch (error) {
        // Silently handle Google Calendar errors - not critical to booking
        setGoogleCalendarEvents([]);
      } finally {
        setIsLoadingGoogleEvents(false);
      }
    };

    loadGoogleCalendarEvents();
  }, [advisorId, userCalendarSettings]);

  // Merge appointments whenever either source changes
  useEffect(() => {
    const merged = mergeAppointments(advisorAppointments, googleCalendarEvents);
    setMergedAppointments(merged);
  }, [advisorAppointments, googleCalendarEvents]);

  // Helper: Convert "HH:MM" to minutes since midnight
  const toMinutes = (t: string) => {
    const [h, m] = t.split(":").map(Number);
    return h * 60 + m;
  };

  // Helper: Convert minutes to "HH:MM" format
  const toTimeString = (minutes: number): string => {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  };

  // Get the day of week for the selected date
  const getDayOfWeek = (isoDate: string): string => {
    return getWeekdayNameFromISODate(isoDate);
  };

  // Check if a time slot is booked (now uses merged appointments from Google Calendar + FixFinanz)
  const isTimeSlotBooked = (timeSlot: string): boolean => {
    if (!selectedDate || !mergedAppointments || mergedAppointments.length === 0) return false;

    const [slotStart, slotEnd] = timeSlot.split(" - ");

    // Check if there's any appointment that overlaps with this time slot
    return mergedAppointments.some(appointment => {
      if (appointment.date === selectedDate && appointment.status !== 'cancelled') {
        const appointmentStart = appointment.start_time;
        const appointmentEnd = appointment.end_time || '23:59';

        // Convert all times to minutes for easy comparison
        const slotStartMinutes = toMinutes(slotStart);
        const slotEndMinutes = toMinutes(slotEnd);
        const appointmentStartMinutes = toMinutes(appointmentStart);
        const appointmentEndMinutes = toMinutes(appointmentEnd);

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

  // Generate time slots dynamically based on working hours from userCalendarSettings
  const generateTimeSlots = (): string[] => {
    if (!selectedDate || !userCalendarSettings?.weekly_schedule) return [];

    const dayOfWeek = getDayOfWeek(selectedDate);
    const scheduleForDay = userCalendarSettings.weekly_schedule.find(
      (s) => s.weekday === dayOfWeek
    );

    if (!scheduleForDay || !scheduleForDay.is_available) return [];
    if (!scheduleForDay.start || !scheduleForDay.end) return [];

    const startMinutes = toMinutes(scheduleForDay.start);
    const endMinutes = toMinutes(scheduleForDay.end);
    const slotDuration = userCalendarSettings.appointment_duration || 30;

    const slots = [];
    const now = new Date();
    const isToday = isoDateToLocalDate(selectedDate).toDateString() === now.toDateString();

    for (
      let minutes = startMinutes;
      minutes < endMinutes;
      minutes += slotDuration
    ) {
      const slotTime = toTimeString(minutes);
      const slotEndTime = toTimeString(minutes + slotDuration);

      // Skip past time slots if it's today
      if (isToday) {
        const [slotHour, slotMin] = slotTime.split(":").map(Number);
        const slotDateTime = new Date();
        slotDateTime.setHours(slotHour, slotMin, 0, 0);
        if (slotDateTime < now) continue;
      }

      const displayTime = `${slotTime} - ${slotEndTime}`;

      // Only add slot if it's NOT booked (hide booked slots)
      if (!isTimeSlotBooked(displayTime)) {
        slots.push(displayTime);
      }
    }

    return slots;
  };

  const timeSlots = generateTimeSlots();

  return (
    <div className="mb-6">
      <h3 className="text-lg font-semibold mb-3">Verfügbare Termine</h3>
      {isLoadingGoogleEvents && (
        <p className="text-xs text-gray-500 mb-2">Lädt Google Calendar Termine...</p>
      )}
      {timeSlots.length > 0 ? (
        <div className="grid grid-cols-3 gap-2 xsm:grid-cols-2">
          {timeSlots.map((slot) => (
            <button
              key={slot}
              type="button"
              onClick={() => setSelectedTime(slot)}
              className={`p-2 rounded-lg text-sm font-medium transition-all ${selectedTime === slot
                ? "bg-[#002D51] text-white"
                  : "bg-gray-100 hover:bg-gray-200 text-gray-700"
                }`}
            >
              {slot}
            </button>
          ))}
        </div>
      ) : (
        <p className="text-gray-500">Keine verfügbaren Termine für das ausgewählte Datum</p>
      )}
    </div>
  );
};

// Confirmation form component
const ConfirmationForm = ({
  selectedDate,
  selectedTime,
  advisorId,
  advisorUserId,
  advisorName,
  setCurrentStep,
  isAuthenticated,
  user,
  advisorEmail,
  advisorAvatar,
  advisorRating,
  advisorTotalReviews,
}: {
  selectedDate: string | null;
  selectedTime: string | null;
  advisorId: string | null;
  advisorUserId: string | null;
  advisorName: string;
  setCurrentStep: (step: number) => void;
  isAuthenticated: boolean;
  user: any;
  advisorEmail: string;
  advisorAvatar: string;
  advisorRating?: number;
  advisorTotalReviews?: number;
}) => {
  const dispatch = useDispatch<AppDispatch>();
  const isLoading = useSelector(selectAppointmentsLoading);
  const [selfBookingError, setSelfBookingError] = useState(false); // Add state for self-booking error
  const normalizedAdvisorRating = Number.isFinite(advisorRating)
    ? Number(advisorRating)
    : 0;
  const normalizedAdvisorTotalReviews = Number.isFinite(advisorTotalReviews)
    ? Number(advisorTotalReviews)
    : 0;

  // Initialize form with user data if authenticated
  const [formData, setFormData] = useState({
    firstName: isAuthenticated && user ? user.first_name || "" : "",
    surname: isAuthenticated && user ? user.last_name || "" : "",
    email: isAuthenticated && user ? user.email || "" : "",
    phone: isAuthenticated && user ? user.phone || "" : "",
    message: "",
    additional_address: "", // Honeypot field for spam prevention
  });

  // Auto-fill form when user data changes (for logged-in users)
  useEffect(() => {
    if (isAuthenticated && user) {
      setFormData(prev => ({
        ...prev,
        firstName: user.first_name || prev.firstName,
        surname: user.last_name || prev.surname,
        email: user.email || prev.email,
        phone: user.phone || prev.phone,
      }));

      // Check if logged-in user is trying to book with themselves
      if (user.email && advisorEmail && user.email.toLowerCase() === advisorEmail.toLowerCase()) {
        setSelfBookingError(true);
      }
    }
  }, [isAuthenticated, user, advisorEmail]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prevData) => ({
      ...prevData,
      [name]: value,
    }));

    // Check for self-booking when email changes
    if (name === 'email' && advisorEmail) {
      if (value.toLowerCase() === advisorEmail.toLowerCase()) {
        setSelfBookingError(true);
      } else {
        setSelfBookingError(false);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Honeypot spam detection
    if (formData.additional_address) {
      // Silent rejection - bot detected
      console.log("Spam submission detected and blocked");
      toast.error("Unable to book appointment. Please try again.");
      return;
    }

    if (!selectedDate || !selectedTime || !advisorId) {
      toast.error("Please select a date and time");
      return;
    }

    // Validate phone number
    if (!formData.phone || formData.phone.trim() === '') {
      toast.error("Phone number is required");
      return;
    }

    // Check for self-booking before submission
    if (formData.email.toLowerCase() === advisorEmail.toLowerCase()) {
      toast.error("You cannot book an appointment with yourself", {
        position: "top-center",
        autoClose: 5000,
      });
      return;
    }

    // Extract start and end times
    const [startTime, endTime] = selectedTime.split(" - ");
    
    // Calculate appointment duration in minutes
    const toMinutes = (timeStr: string): number => {
      const [h, m] = timeStr.split(":").map(Number);
      return h * 60 + m;
    };
    const appointmentDuration = toMinutes(endTime) - toMinutes(startTime);

    try {
      let result;

      if (isAuthenticated && user) {
        // Logged-in user appointment
        const appointmentData: any = {
          advisor_id: advisorId,
          date: selectedDate,
          start_time: startTime,
          end_time: endTime,
          // Title should reflect the customer booking the appointment (not the advisor)
          title: `Termin mit ${formData.firstName} ${formData.surname}`.trim(),
          description: formData.message,
          type: "video",
          source: "Google Meet",
          email: formData.email,
          first_name: formData.firstName,
          last_name: formData.surname,
          phone: formData.phone,
        };

        // Add optional Google Calendar sync fields (backend may not support yet)
        if (advisorUserId) {
          appointmentData.advisor_user_id = advisorUserId;
          appointmentData.appointment_duration = appointmentDuration;
          appointmentData.sync_to_google_calendar = true;
          appointmentData.calendar_event_title = `Termin - ${formData.firstName} ${formData.surname}`;
        }

        result = await dispatch(createAppointment(appointmentData)).unwrap();
        toast.success("Appointment booked successfully!");
      } else {
        // Guest user appointment
        const publicAppointmentData: any = {
          advisor_id: advisorId,
          date: selectedDate,
          start_time: startTime,
          end_time: endTime,
          // Title should reflect the customer booking the appointment (not the advisor)
          title: `Termin mit ${formData.firstName} ${formData.surname}`.trim(),
          description: formData.message,
          type: "video",
          source: "Google Meet",
          first_name: formData.firstName,
          last_name: formData.surname,
          email: formData.email,
          phone: formData.phone,
          message: formData.message,
        };

        // Add optional Google Calendar sync fields (backend may not support yet)
        if (advisorUserId) {
          publicAppointmentData.advisor_user_id = advisorUserId;
          publicAppointmentData.appointment_duration = appointmentDuration;
          publicAppointmentData.sync_to_google_calendar = true;
          publicAppointmentData.calendar_event_title = `Termin - ${formData.firstName} ${formData.surname}`;
        }

        result = await dispatch(createPublicAppointment(publicAppointmentData)).unwrap();

        if (result.is_new_user) {
          toast.success("Appointment booked! Check your email for login credentials.");
        } else {
          toast.success("Appointment booked successfully!");
        }
      }

      // Track Google Calendar sync status
      if (result?.appointment?.id) {
        try {
          const syncTracker = createSyncTracker(result.appointment.id, result);
          saveSyncTracker(syncTracker);
        } catch (error) {
          console.error("Failed to track sync status:", error);
        }
      }

      // Reset form after a delay to allow user to see confirmation
      setFormData({
        firstName: "",
        surname: "",
        email: "",
        phone: "",
        message: "",
        additional_address: "",
      });

      // Redirect after 3 seconds instead of 2 to give sync time
      setTimeout(() => {
        window.location.href = "/finanzberater";
      }, 3000);
    } catch (error: any) {
      // Log full error for debugging
      console.error('Full booking error:', error);

      // Handle specific error messages from backend
      let errorMessage = "Failed to book appointment";
      
      if (error?.payload) {
        errorMessage = error.payload;
      } else if (error?.message) {
        errorMessage = error.message;
      }

      toast.error(errorMessage, {
        position: "top-center",
        autoClose: 5000,
        hideProgressBar: false,
        closeOnClick: true,
        pauseOnHover: true,
        draggable: true,
      });
    }
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString) return "00.00.0000";

    const date = isoDateToLocalDate(dateString);
    return `${String(date.getDate()).padStart(2, "0")}.${String(
      date.getMonth() + 1
    ).padStart(2, "0")}.${date.getFullYear()}`;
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
            onError={(e) => {
              e.currentTarget.src = "/images/agent-2.jpg";
            }}
          />
          <div className="flex-1">
            <h2 className="text-xl font-bold font-roboto text-white">
              {advisorName}
            </h2>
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

      {/* Self-Booking Error Alert */}
      {selfBookingError && (
        <div className="mb-4 p-4 bg-red-50 border-l-4 border-red-500 rounded-lg">
          <div className="flex items-start gap-3">
            <svg
              className="w-6 h-6 text-red-500 flex-shrink-0 mt-0.5"
              fill="currentColor"
              viewBox="0 0 20 20"
            >
              <path
                fillRule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                clipRule="evenodd"
              />
            </svg>
            <div>
              <h3 className="text-sm font-semibold text-red-800">
                Selbstbuchung nicht erlaubt
              </h3>
              <p className="text-sm text-red-700 mt-1">
                Du kannst keinen Termin bei dir selbst buchen. Bitte verwende eine andere E-Mail-Adresse oder buche bei einem anderen Berater.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* User Status Indicator - Only show if NOT self-booking */}
      {isAuthenticated && !selfBookingError && (
        <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-lg">
          <div className="flex items-center gap-2 text-green-700">
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
            </svg>
            <span className="text-sm font-medium">
              Deine Profilinformationen wurden automatisch ausgefüllt. Du kannst diese bei Bedarf ändern.
            </span>
          </div>
        </div>
      )}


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
            className={`w-full border rounded p-3 ${selfBookingError
                ? 'border-red-500 bg-red-50'
                : 'border-gray-300'
              }`}
            placeholder="john.doe@example.com"
            required
            disabled={isAuthenticated && selfBookingError}
          />
          {selfBookingError && (
            <p className="text-xs text-red-600 mt-1">
              Diese E-Mail-Adresse stimmt mit der E-Mail-Adresse des Beraters überein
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
        ></textarea>
        <p className="text-sm text-gray-500 mt-1">
          Teile dem Berater deine spezifischen Bedürfnisse oder Fragen mit.
        </p>
      </div>

      {/* Honeypot field - hidden from users, visible to bots */}
      <div className="" style={{ position: 'absolute', left: '-9999px', width: '1px', height: '1px' }} aria-hidden="true">
        <label htmlFor="additional_address">Additional Address</label>
        <input
          type="text"
          id="additional_address"
          name="additional_address"
          value={formData.additional_address}
          onChange={handleChange}
          tabIndex={-1}
          autoComplete="off"
        />
      </div>

      {/* Privacy Notice */}
      <div className="mb-4">
        <p className="text-xs text-gray-600 leading-relaxed">
          Dies ist ein Service von Fixfinanz im Auftrag von {advisorName}. Mit Klick auf den Button bestätige ich, die{" "}
          <Link 
            href="/datenschutz" 
            className="text-blue-600 hover:underline"
            target="_blank"
          >
            Datenschutzerklärung
          </Link>
          {" "}von Fixfinanz zur Kenntnis genommen zu haben.
        </p>
      </div>

      {/* Button and Footer Information */}
      <div className="pt-4">
        {/* First Row: First footer text and button */}
        <div className="flex items-center justify-between gap-4 mb-2">
          <div className="flex items-center gap-2 text-xs text-gray-600">
            <FaLock className="text-gray-500 flex-shrink-0" size={12} />
            <p>
              Deine Daten werden vertraulich behandelt - mehr Infos zum{" "}
              <Link 
                href="/datenschutz" 
                className="text-blue-600 hover:underline"
                target="_blank"
              >
                Datenschutz
              </Link>
            </p>
          </div>

          {/* Confirm Booking Button */}
          <button
            type="submit"
            disabled={isLoading || selfBookingError}
            className={`px-8 py-3 bg-[#157347] text-white rounded font-medium ${
              isLoading || selfBookingError
                ? "opacity-50 cursor-not-allowed"
                : "hover:bg-[#0d4527]"
            }`}
          >
            {isLoading ? (
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                Wird gebucht...
              </div>
            ) : selfBookingError ? (
              "Selbstbuchung nicht erlaubt"
            ) : (
              "Buchung bestätigen"
            )}
          </button>
        </div>

        {/* Second Row: Second footer text */}
        <div className="flex items-center gap-2 text-xs text-gray-600">
          <FaCheck className="text-green-600 flex-shrink-0" size={12} />
          <p>Deine Nachricht wird verschlüsselt übertragen</p>
        </div>
      </div>
    </form>
  );
};
// Component that uses useSearchParams - needs to be wrapped in Suspense
// Component that uses useSearchParams - needs to be wrapped in Suspense
const BookingAppointmentContent = () => {
  const [currentStep, setCurrentStep] = useState<number>(1);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);

  const searchParams = useSearchParams();
  const slugParam = searchParams.get("slug");
  
  // Get public advisors to resolve slug to userId
  const publicAdvisors = useSelector((state: RootState) => state.advisors.publicAdvisors);
  
  // Resolve slug to advisor IDs
  let advisorId = null;      // advisor profile ID (for appointments, Google Calendar, profile)
  let advisorUserId = null;  // user ID (for calendar settings)
  
  if (slugParam) {
    const matchingAdvisor = publicAdvisors.find((advisor: any) => {
      let matches = false;
      
      // Try matching by username
      if (advisor.username) {
        const advisorSlug = advisor.username
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '');
        if (advisorSlug === slugParam) {
          matches = true;
        }
      }
      
      // Try matching by firstName-lastName-shortId
      if (!matches) {
        const nameSlug = `${advisor.first_name}-${advisor.last_name}`
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '');
        const shortId = advisor.id.replace(/-/g, '').substring(0, 6).toLowerCase();
        if (`${nameSlug}-${shortId}` === slugParam) {
          matches = true;
        }
      }
      
      // Match by advisor ID
      if (!matches && advisor.id === slugParam) {
        matches = true;
      }
      
      // Match by user ID
      if (!matches && advisor.user_id === slugParam) {
        matches = true;
      }
      
      return matches;
    });
    
    // Extract both IDs from matching advisor
    if (matchingAdvisor) {
      advisorId = matchingAdvisor.id;      // advisor profile ID
      advisorUserId = matchingAdvisor.user_id; // user ID
    }
  }
  
  const router = useRouter();

  const dispatch = useDispatch<AppDispatch>();
  const { currentAdvisor } = useSelector((state: RootState) => state.advisors);
  const advisorAppointments = useSelector((state: RootState) => state.appointments.advisorAppointments || []);
  const {
    user,
    isAuthenticated,
    isLoading: authLoading,
  } = useSelector((state: RootState) => state.auth);
  const { userCalendarSettings } = useSelector(
    (state: RootState) => state.calendarSettings
  );

  // GET ADVISOR APPOINTMENTS FROM REDUX
  const appointmentsLoading = useSelector(selectAppointmentsLoading);
  const appointmentsError = useSelector(selectAppointmentsError);

  // Fetch public advisors on mount to ensure fresh advisor data for slug resolution
  useEffect(() => {
    dispatch(fetchPublicAdvisors({}));
  }, [dispatch]);

  // Cast to the detailed profile type since the API returns this structure
  const detailedProfile = currentAdvisor as unknown as DetailedAdvisorProfile;
  const advisorAverageRating = Number.isFinite(detailedProfile?.average_rating)
    ? Number(detailedProfile.average_rating)
    : 0;
  const advisorTotalReviews = Number.isFinite(detailedProfile?.total_reviews)
    ? Number(detailedProfile.total_reviews)
    : 0;

  // Fetch advisor appointments when advisorId is available
  useEffect(() => {
    if (advisorId) {
      dispatch(fetchAppointmentsByAdvisorId(advisorId)).catch((error: any) => {
        // Silently fail - user can still proceed with booking
        // Note: Backend endpoint /public-appointments/advisor/{advisorId} may need correction
      });
    }
  }, [advisorId, dispatch]);

  useEffect(() => {
    if (advisorUserId) {
      dispatch(fetchUserCalendarSettings(advisorUserId));
    }
  }, [advisorUserId, dispatch]);

  // Fetch advisor profile
  useEffect(() => {
    if (advisorUserId) {
      dispatch(fetchPublicAdvisorProfile(advisorUserId));
    }
  }, [advisorUserId, dispatch]);

  if (authLoading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-4 text-gray-600">Lädt...</p>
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
              <h1 className="text-3xl font-bold">Termin buchen</h1>
              {detailedProfile && (
                <p className="mt-2">
                  mit {detailedProfile.first_name} {detailedProfile.last_name}
                </p>
              )}
            </div>

            {/* Content */}
            <div className="p-6">
              <StepIndicator
                currentStep={currentStep}
                setCurrentStep={setCurrentStep}
                selectedDate={selectedDate}
                selectedTime={selectedTime}
              />

              {/* Show loading state for appointments - silently load in background */}
              {/* Appointments error is handled silently - user can still book even if loading appointments fails */}

              {/* Advisor Info */}
              {detailedProfile && currentStep === 1 && (
                <div className="mb-8 p-6 bg-[#002D51] rounded-lg">
                  <div className="flex items-start gap-4">
                    <img
                      src={detailedProfile.avatar_url || "/images/agent-2.jpg"}
                      alt={`${detailedProfile.first_name} ${detailedProfile.last_name}`}
                      className="w-20 h-20 rounded-full object-cover border-2 border-white"
                      onError={(e) => {
                        e.currentTarget.src = "/images/agent-2.jpg";
                      }}
                    />
                    <div className="flex-1">
                      <h2 className="text-xl font-bold font-roboto text-white">
                        {detailedProfile.first_name} {detailedProfile.last_name}
                      </h2>
                      <div className="flex items-center gap-1 my-2">
                        <RatingStars
                          rating={advisorAverageRating}
                          totalReviews={advisorTotalReviews}
                        />
                        <span className="ml-1 text-sm text-white">
                          {advisorAverageRating.toFixed(1)} ({advisorTotalReviews})
                        </span>
                      </div>
                      <p className="text-sm text-white font-roboto">
                        Auf Fixfinanz sind alle Termine 100% kostenlos und unverbindlich.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Step 1: Calendar and Time Selection */}
              {currentStep === 1 && (
                <div className="grid lg:grid-cols-2 gap-8">
                  <div>
                    <h3 className="text-lg font-semibold mb-3">Datum auswählen</h3>
                    <AppointmentCalendar
                      selectedDate={selectedDate}
                      setSelectedDate={setSelectedDate}
                      userCalendarSettings={userCalendarSettings}
                    />
                  </div>

                  <div>
                    {/* Show time slots with advisor appointments data */}
                    {selectedDate && userCalendarSettings && (
                      <TimeSlots
                        selectedTime={selectedTime}
                        setSelectedTime={setSelectedTime}
                        selectedDate={selectedDate}
                        userCalendarSettings={userCalendarSettings}
                        advisorAppointments={advisorAppointments}
                        advisorId={advisorId}
                      />
                    )}

                    {selectedDate && selectedTime && (
                      <div className="mt-6">
                        <button
                          onClick={() => setCurrentStep(2)}
                          className="w-full bg-[#002D51] text-white py-3 rounded-lg font-medium hover:bg-[#001a2e] transition-colors"
                        >
                          Weiter zur Bestätigung
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Step 2: Confirmation */}
              {currentStep === 2 && (
                <ConfirmationForm
                  selectedDate={selectedDate}
                  selectedTime={selectedTime}
                  advisorId={advisorId}
                  advisorUserId={advisorUserId}
                  advisorName={`${detailedProfile?.first_name || ""} ${detailedProfile?.last_name || ""}`}
                  advisorEmail={detailedProfile?.email || ""}
                  advisorAvatar={detailedProfile?.avatar_url || ""}
                  advisorRating={advisorAverageRating}
                  advisorTotalReviews={advisorTotalReviews}
                  setCurrentStep={setCurrentStep}
                  isAuthenticated={isAuthenticated}
                  user={user}
                />
              )}
            </div>
          </div>
        </div>
      </main>
    </>
  );
};

// Main component wrapped in Suspense
const BookingAppointment = () => {
  return (
    <Suspense fallback={
      <div className="flex justify-center items-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-4 text-gray-600">Lädt Buchungsseite...</p>
        </div>
      </div>
    }>
      <BookingAppointmentContent />
    </Suspense>
  );
};

export default BookingAppointment;