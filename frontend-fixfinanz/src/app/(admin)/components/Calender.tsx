"use client";
import { useEffect, useState, useMemo } from "react";
import { IoAdd } from "react-icons/io5";
import ConsultationDialog from "./ConsultationDialog";
import AppointmentActionDialog from "./AppointmentActionDialog";
import ConfirmationDialog from "@/components/shared/ConfirmationDialouge";
// Redux imports
import { AppDispatch } from "@/redux/store";
import { 
  fetchAllAppointments, 
  fetchFutureAppointments,
  selectAllAppointments,
  Appointment,
  AppointmentCustomer,
  deleteAppointment,
  updateAppointment
} from "@/redux/slices/appointmentsSlice";

import { useDispatch, useSelector } from "react-redux";
import { toast, ToastContainer } from "react-toastify";
import {
  fetchAdminGoogleCalendarEvents,
  getCalendarDateRange,
  type GoogleCalendarEvent,
} from "@/utils/googleCalendarUtils";
import { fetchAdvisorByUserId } from "@/redux/slices/advisorsSlice";
import { RootState } from "@/redux/store";
import Link from "next/link";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Settings } from "lucide-react";

// FullCalendar CSS imports


type CalendarPageMode = "list" | "calendar";
type ListViewTab = "today" | "tomorrow" | "week" | "month" | "all" | "past";
type CalendarViewTab = "today" | "week" | "month";

const FullCalendarComponent: React.FC = () => {
  const dispatch = useDispatch<AppDispatch>();
  
  // Redux state for appointments
  const appointments = useSelector(selectAllAppointments);
  const futureAppointments = useSelector((state: RootState) => state.appointments.futureAppointments);
  const currentUserId = useSelector((state: RootState) => state.auth.user?.id);
  const authUserRole = useSelector((state: RootState) =>
    String(state.auth.user?.role || "").toLowerCase(),
  );
  const { userCalendarSettings } = useSelector((state: RootState) => state.calendarSettings);

  // State for Google Calendar events
  const [googleEvents, setGoogleEvents] = useState<GoogleCalendarEvent[]>([]);
  const [isLoadingGoogleEvents, setIsLoadingGoogleEvents] = useState(false);
  const [currentAdvisor, setCurrentAdvisor] = useState<any>(null);

  // Component state
  const [calendarDate, setCalendarDate] = useState(new Date());
  const [isConsultationDialogOpen, setIsConsultationDialogOpen] = useState(false);
  const [isAppointmentActionDialogOpen, setIsAppointmentActionDialogOpen] = useState(false);
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [calendarPageMode, setCalendarPageMode] = useState<CalendarPageMode>("calendar");
  const [listViewTab, setListViewTab] = useState<ListViewTab>("today");
  const [listPage, setListPage] = useState(1);
  const [calendarViewTab, setCalendarViewTab] = useState<CalendarViewTab>("month");
  const [appointmentToDelete, setAppointmentToDelete] = useState<Appointment | null>(null);

  const isFinancialAdvisorRole = authUserRole.includes("advisor");
  const isAdminRole = authUserRole === "admin";
  const canCreateConsultation = isFinancialAdvisorRole || isAdminRole;

  // Fetch appointments when component mounts
  useEffect(() => {
    dispatch(fetchAllAppointments());
  }, [dispatch]);

  useEffect(() => {
    if (calendarPageMode !== "list") return;
    dispatch(fetchAllAppointments());
  }, [dispatch, calendarPageMode]);

  // Fetch current advisor profile using user ID
  useEffect(() => {
    if (currentUserId) {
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
  }, [currentUserId, dispatch]);

  // Fetch Google Calendar events using authenticated endpoint
  useEffect(() => {
    const loadGoogleCalendarEvents = async () => {
      if (!currentUserId) return;

      try {
        setIsLoadingGoogleEvents(true);
        const { startDate, endDate } = getCalendarDateRange();
        
        const events = await fetchAdminGoogleCalendarEvents(
          startDate,
          endDate,
        );
        setGoogleEvents(events);
      } catch (error) {
        console.error("Error loading Google Calendar events:", error);
        setGoogleEvents([]);
      } finally {
        setIsLoadingGoogleEvents(false);
      }
    };

    loadGoogleCalendarEvents();
  }, [currentUserId]);


  // Utility functions
  const getEventColor = (type?: string): string => {
    switch (type?.toLowerCase()) {
      case 'telephone':
        return '#3b82f6'; // blue-500
      case 'video_consultation':
        return '#10b981'; // green-500
      case 'video':
        return '#ef4444'; // red-500
      case 'followup':
        return '#8b5cf6'; // purple-500
      default:
        return '#002d51'; // project color
    }
  };

  // Dialog handlers
  const handleAddAppointment = () => {
    setIsConsultationDialogOpen(false);
    setSelectedDate('');
  };

  const handleEditAppointment = (appointment: Appointment) => {
    setSelectedAppointment(appointment);
    setEditMode(true);
    setIsAppointmentActionDialogOpen(false);
    setIsConsultationDialogOpen(true);
  };

  const handleDeleteAppointment = (appointmentId: string) => {
    dispatch(deleteAppointment(appointmentId))
      .unwrap()
      .then(() => {
        setIsAppointmentActionDialogOpen(false);
        setSelectedAppointment(null);
        toast.success("Termin erfolgreich gelöscht");
      })
      .catch((error) => {
        console.error("Failed to delete appointment:", error);
        toast.error(error || "Fehler beim Löschen des Termins");
      });
  };

  const handleOpenAppointmentDetails = (appointment: Appointment) => {
    setSelectedAppointment(appointment);
    setIsAppointmentActionDialogOpen(true);
  };

  const handleOpenAppointmentEdit = (appointment: Appointment) => {
    handleEditAppointment(appointment);
  };

  const handleRequestAppointmentDelete = (appointment: Appointment) => {
    setAppointmentToDelete(appointment);
  };

  const handleConfirmDeleteFromList = () => {
    if (!appointmentToDelete?.id) return;
    handleDeleteAppointment(appointmentToDelete.id);
    setAppointmentToDelete(null);
  };

  const handleSaveEditedAppointment = () => {
    if (selectedAppointment) {
      setSelectedAppointment(null);
      setEditMode(false);
      setIsConsultationDialogOpen(false);
    }
  };

  const handleConsultationDialogClose = () => {
    setIsConsultationDialogOpen(false);
    setSelectedAppointment(null);
    setEditMode(false);
    setSelectedDate('');
  };

  const formatTimeLabel = (timeValue: string) => {
    if (!timeValue) return "-";
    const [hours, minutes] = String(timeValue).split(":");
    return `${hours}:${minutes}`;
  };

  const getAppointmentCustomerName = (appointment: Appointment) => {
    if (typeof appointment.customer_id === "object") {
      const firstName = appointment.customer_id?.first_name || "";
      const lastName = appointment.customer_id?.last_name || "";
      const fullName = `${firstName} ${lastName}`.trim();
      if (fullName) return fullName;
      if (appointment.customer_id?.lead_email) return appointment.customer_id.lead_email;
    }

    if (appointment.first_name || appointment.last_name) {
      return `${appointment.first_name || ""} ${appointment.last_name || ""}`.trim();
    }

    return "Kunde";
  };

  const getAppointmentLocationLabel = (appointment: Appointment) => {
    const source = appointment.source || appointment.meetings?.source;
    if (source) {
      if (source.toLowerCase().includes("office")) return "Vor Ort";
      if (source.toLowerCase().includes("phone") || source.toLowerCase().includes("telefon")) return "Telefon";
      return source;
    }

    if (appointment.city || appointment.meetings?.city) {
      return appointment.city || appointment.meetings?.city || "Vor Ort";
    }

    if (appointment.link || appointment.meetings?.link) return "Online";
    return "Unbekannt";
  };
  const getAppointmentLocationBadgeClass = (appointment: Appointment) => {
    const source = (
      appointment.source ||
      appointment.meetings?.source ||
      ""
    ).toLowerCase();

    if (source.includes("google meet")) {
      return "bg-[#002d51]/10 text-[#002d51] border border-[#002d51]/20";
    }
    if (source.includes("zoom")) {
      return "bg-sky-50 text-sky-700 border border-sky-200";
    }
    if (source.includes("microsoft teams") || source.includes("teams")) {
      return "bg-indigo-50 text-indigo-700 border border-indigo-200";
    }
    if (source.includes("office") || appointment.city || appointment.meetings?.city) {
      return "bg-emerald-50 text-emerald-700 border border-emerald-200";
    }
    if (source.includes("phone") || source.includes("telefon")) {
      return "bg-gray-50 text-gray-700 border border-gray-200";
    }

    return "bg-gray-50 text-gray-700 border border-gray-200";
  };

  const formatAppointmentDateTimeLabel = (appointment: Appointment) => {
    const dateLabel = new Date(appointment.date).toLocaleDateString("de-DE", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });

    const startTimeLabel = `${formatTimeLabel(appointment.start_time)} Uhr`;
    if (appointment.end_time) {
      return `${dateLabel} - ${startTimeLabel} - ${formatTimeLabel(appointment.end_time)} Uhr`;
    }

    return `${dateLabel} - ${startTimeLabel}`;
  };

  const getAppointmentTitleLine = (appointment: Appointment) => {
    const title = appointment.title || "Termin";
    const customerName = getAppointmentCustomerName(appointment);
    if (!customerName || customerName === "Kunde") return title;
    return `${title} - ${customerName}`;
  };

  // ── Calendar grid helpers ──────────────────────────────────────────────
  const calPad = (n: number) => String(n).padStart(2, "0");
  const toDateStr = (d: Date) =>
    `${d.getFullYear()}-${calPad(d.getMonth() + 1)}-${calPad(d.getDate())}`;
  const todayDateStr = toDateStr(new Date());

  const navigateCalendar = (direction: 1 | -1) => {
    setCalendarDate((prev) => {
      const d = new Date(prev);
      if (calendarViewTab === "today") {
        d.setDate(d.getDate() + direction);
      } else if (calendarViewTab === "week") {
        d.setDate(d.getDate() + direction * 7);
      } else {
        d.setMonth(d.getMonth() + direction);
      }
      return d;
    });
  };

  const getWeekDays = (date: Date): Date[] => {
    const d = new Date(date);
    const dow = d.getDay();
    d.setDate(d.getDate() - (dow === 0 ? 6 : dow - 1));
    return Array.from({ length: 7 }, () => {
      const day = new Date(d);
      d.setDate(d.getDate() + 1);
      return day;
    });
  };

  const getMonthGrid = (date: Date): Date[][] => {
    const firstDay = new Date(date.getFullYear(), date.getMonth(), 1);
    const startDow = firstDay.getDay();
    const cursor = new Date(firstDay);
    cursor.setDate(firstDay.getDate() - (startDow === 0 ? 6 : startDow - 1));
    return Array.from({ length: 6 }, () =>
      Array.from({ length: 7 }, () => {
        const day = new Date(cursor);
        cursor.setDate(cursor.getDate() + 1);
        return day;
      }),
    );
  };

  const getDayAppointments = (date: Date) =>
    appointments.filter((a) => a.date === toDateStr(date));

  const getDayGoogleEvents = (date: Date) => {
    const ds = toDateStr(date);
    return googleEvents.filter((e) => {
      const start =
        typeof e.start === "string"
          ? e.start
          : ((e.start as { dateTime?: string; date?: string })?.dateTime ??
            (e.start as { dateTime?: string; date?: string })?.date ??
            "");
      return start.startsWith(ds) && e.status !== "cancelled";
    });
  };

  const getCalendarTitle = (): string => {
    if (calendarViewTab === "today") {
      return calendarDate.toLocaleDateString("de-DE", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      });
    }
    if (calendarViewTab === "week") {
      const days = getWeekDays(calendarDate);
      const s = days[0];
      const e = days[6];
      if (s.getMonth() === e.getMonth()) {
        return `${s.getDate()}. – ${e.getDate()}. ${e.toLocaleDateString("de-DE", { month: "long", year: "numeric" })}`;
      }
      return `${s.toLocaleDateString("de-DE", { day: "numeric", month: "short" })} – ${e.toLocaleDateString("de-DE", { day: "numeric", month: "short", year: "numeric" })}`;
    }
    return calendarDate.toLocaleDateString("de-DE", {
      month: "long",
      year: "numeric",
    });
  };

  const listAppointments = useMemo(() => {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    const toDateStr = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

    const todayStr = toDateStr(now);
    const tomorrowDate = new Date(now);
    tomorrowDate.setDate(now.getDate() + 1);
    const tomorrowStr = toDateStr(tomorrowDate);

    // Monday–Sunday of current calendar week
    const dayOfWeek = now.getDay(); // 0=Sun
    const daysToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() + daysToMonday);
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 6);
    const weekStartStr = toDateStr(weekStart);
    const weekEndStr = toDateStr(weekEnd);

    // Current calendar month
    const monthStartStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-01`;
    const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const monthEndStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(lastDay)}`;

    let filtered: typeof appointments;
    if (listViewTab === "today") {
      filtered = appointments.filter((a) => a.date === todayStr);
    } else if (listViewTab === "tomorrow") {
      filtered = appointments.filter((a) => a.date === tomorrowStr);
    } else if (listViewTab === "week") {
      filtered = appointments.filter((a) => a.date >= weekStartStr && a.date <= weekEndStr);
    } else if (listViewTab === "month") {
      filtered = appointments.filter((a) => a.date >= monthStartStr && a.date <= monthEndStr);
    } else if (listViewTab === "past") {
      filtered = appointments.filter((a) => a.date < todayStr);
    } else {
      filtered = [...appointments];
    }

    return [...filtered].sort((a, b) => {
      const dtA = new Date(`${a.date}T${a.start_time || "00:00:00"}`).getTime();
      const dtB = new Date(`${b.date}T${b.start_time || "00:00:00"}`).getTime();
      return listViewTab === "past" ? dtB - dtA : dtA - dtB;
    });
  }, [appointments, listViewTab]);

  return (
    <div className="h-full">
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

      <div className="bg-white">
        <div className="flex items-center justify-between p-4">
          <h1 className="text-2xl font-semibold text-[#002d51]">
            Terminkalender
          </h1>
          <div className="flex items-center gap-2">
            {(isFinancialAdvisorRole || isAdminRole) && (
              <button
                type="button"
                onClick={() => {
                  setEditMode(false);
                  setSelectedAppointment(null);
                  setSelectedDate("");
                  setIsConsultationDialogOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#002d51] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#003d61]"
              >
                <IoAdd size={16} />
                <span>Neue Beratung</span>
              </button>
            )}
            <Link href="/admin/calender/setting">
              <button
                type="button"
                className="inline-flex items-center gap-1.5 rounded-md border border-[#002d51] px-4 py-2 text-sm font-medium text-[#002d51] transition-colors hover:bg-[#002d51] hover:text-white"
              >
                <Settings size={16} />
                <span>Kalender-Einstellungen</span>
              </button>
            </Link>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="mb-4 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCalendarPageMode("list")}
              className={`rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                calendarPageMode === "list"
                  ? "bg-[#002d51] text-white"
                  : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
              }`}
            >
              Liste
            </button>
            <button
              type="button"
              onClick={() => setCalendarPageMode("calendar")}
              className={`rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                calendarPageMode === "calendar"
                  ? "bg-[#002d51] text-white"
                  : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
              }`}
            >
              Kalender
            </button>
          </div>

          {calendarPageMode === "list" ? (
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <div className="mb-4 flex justify-end">
                <Tabs
                  value={listViewTab}
                  onValueChange={(v) => { setListViewTab(v as ListViewTab); setListPage(1); }}
                  className="w-fit"
                >
                  <TabsList>
                    <TabsTrigger value="today">Heute</TabsTrigger>
                    <TabsTrigger value="tomorrow">Morgen</TabsTrigger>
                    <TabsTrigger value="week">Woche</TabsTrigger>
                    <TabsTrigger value="month">Monat</TabsTrigger>
                    <TabsTrigger value="all">Alle Beratungen</TabsTrigger>
                    <TabsTrigger value="past">Vergangene Beratungen</TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>

              {listAppointments.length === 0 ? (
                <div className="py-8 text-center text-sm text-slate-500">
                  Keine Termine gefunden.
                </div>
              ) : (
                <>
                <div className="overflow-x-auto">
                  <div className="min-w-[920px] divide-y divide-slate-200">
                    {listAppointments.slice((listPage - 1) * 10, listPage * 10).map((appointment, index) => (
                      <div
                        key={appointment.id || `${appointment.date}-${appointment.start_time}-${index}`}
                        className="flex items-center justify-between gap-4 p-4"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="truncate font-semibold text-gray-900">
                              {getAppointmentTitleLine(appointment)}
                            </p>
                            <span
                              className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${getAppointmentLocationBadgeClass(
                                appointment,
                              )}`}
                            >
                              {getAppointmentLocationLabel(appointment)}
                            </span>
                          </div>
                          <p className="mt-1 text-sm text-gray-600">
                            {formatAppointmentDateTimeLabel(appointment)}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-2 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleOpenAppointmentDetails(appointment)}
                            className="rounded-md bg-red-50 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-100"
                          >
                            Details
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenAppointmentEdit(appointment)}
                            className="rounded-md bg-gray-100 px-3 py-2 text-sm text-gray-700 hover:bg-gray-200"
                          >
                            Bearbeiten
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRequestAppointmentDelete(appointment)}
                            className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 hover:bg-red-100"
                          >
                            Löschen
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                {listAppointments.length > 10 && (
                  <div className="mt-4 flex items-center justify-between text-sm text-slate-600">
                    <span>
                      {(listPage - 1) * 10 + 1}–{Math.min(listPage * 10, listAppointments.length)} von {listAppointments.length}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={listPage === 1}
                        onClick={() => setListPage((p) => p - 1)}
                        className="rounded-md border border-slate-300 bg-white px-3 py-1 text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        ‹
                      </button>
                      <span>Seite {listPage} / {Math.ceil(listAppointments.length / 10)}</span>
                      <button
                        type="button"
                        disabled={listPage >= Math.ceil(listAppointments.length / 10)}
                        onClick={() => setListPage((p) => p + 1)}
                        className="rounded-md border border-slate-300 bg-white px-3 py-1 text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        ›
                      </button>
                    </div>
                  </div>
                )}
                </>
              )}
            </div>
          ) : (
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              {/* Toolbar */}
              <div className="mb-4 grid grid-cols-3 items-center gap-4">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => navigateCalendar(-1)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  >
                    ‹
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateCalendar(1)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  >
                    ›
                  </button>
                  <button
                    type="button"
                    onClick={() => setCalendarDate(new Date())}
                    className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50"
                  >
                    Heute
                  </button>
                </div>

                <p className="text-center text-sm font-semibold text-slate-700">
                  {getCalendarTitle()}
                </p>

                <div className="flex justify-end">
                  <Tabs
                    value={calendarViewTab}
                    onValueChange={(v) => setCalendarViewTab(v as CalendarViewTab)}
                    className="w-fit"
                  >
                    <TabsList>
                      <TabsTrigger value="today">Heute</TabsTrigger>
                      <TabsTrigger value="week">Woche</TabsTrigger>
                      <TabsTrigger value="month">Monat</TabsTrigger>
                    </TabsList>
                  </Tabs>
                </div>
              </div>

              {isLoadingGoogleEvents && (
                <p className="mb-3 text-xs text-slate-400">
                  Google-Kalender wird synchronisiert…
                </p>
              )}

              {/* ── MONTH VIEW ── */}
              {calendarViewTab === "month" && (
                <div className="overflow-hidden rounded-lg border border-slate-200">
                  {/* Day-of-week header */}
                  <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50">
                    {["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map((d) => (
                      <div
                        key={d}
                        className="py-2.5 text-center text-xs font-semibold uppercase tracking-wide text-slate-500"
                      >
                        {d}
                      </div>
                    ))}
                  </div>

                  {/* Week rows */}
                  <div className="divide-y divide-slate-200">
                    {getMonthGrid(calendarDate).map((week, wi) => (
                      <div key={wi} className="grid grid-cols-7 divide-x divide-slate-200">
                        {week.map((day, di) => {
                          const dayAppts = getDayAppointments(day);
                          const dayGEvts = getDayGoogleEvents(day);
                          const isToday = toDateStr(day) === todayDateStr;
                          const isCurMonth = day.getMonth() === calendarDate.getMonth();
                          const isPastDay = toDateStr(day) < todayDateStr;
                          const total = dayAppts.length + dayGEvts.length;
                          return (
                            <div
                              key={di}
                              className={`min-h-[110px] p-1.5 transition-colors ${isCurMonth ? "bg-white" : "bg-slate-50/70"} ${canCreateConsultation && !isPastDay ? "cursor-pointer hover:bg-blue-50/30" : ""}`}
                              onClick={() => {
                                if (!canCreateConsultation || isPastDay) return;
                                setSelectedDate(toDateStr(day));
                                setEditMode(false);
                                setSelectedAppointment(null);
                                setIsConsultationDialogOpen(true);
                              }}
                            >
                              <div className="mb-1.5 flex justify-center">
                                <span
                                  className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium ${
                                    isToday
                                      ? "bg-[#002d51] text-white"
                                      : isCurMonth
                                        ? "text-slate-700"
                                        : "text-slate-400"
                                  }`}
                                >
                                  {day.getDate()}
                                </span>
                              </div>

                              <div className="space-y-0.5">
                                {dayAppts.slice(0, 3).map((appt, j) => (
                                  <div
                                    key={appt.id || j}
                                    className="truncate rounded px-1.5 py-0.5 text-[11px] font-medium text-white cursor-pointer hover:opacity-90"
                                    style={{ backgroundColor: getEventColor(appt.type) }}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleOpenAppointmentDetails(appt);
                                    }}
                                  >
                                    {formatTimeLabel(appt.start_time)} · {getAppointmentCustomerName(appt)}
                                  </div>
                                ))}

                                {dayGEvts
                                  .slice(0, Math.max(0, 3 - dayAppts.length))
                                  .map((evt, j) => {
                                    const raw =
                                      typeof evt.start === "string"
                                        ? evt.start
                                        : ((evt.start as { dateTime?: string })?.dateTime ?? "");
                                    const time = raw.includes("T") ? raw.split("T")[1].substring(0, 5) : "";
                                    return (
                                      <div
                                        key={`g-${j}`}
                                        className="truncate rounded px-1.5 py-0.5 text-[11px] font-medium text-white"
                                        style={{ backgroundColor: "#9ca3af" }}
                                      >
                                        {time ? `${time} · ` : ""}Privat
                                      </div>
                                    );
                                  })}

                                {total > 3 && (
                                  <div className="pl-1 text-[11px] text-slate-400">
                                    +{total - 3} weitere
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* ── WEEK VIEW ── */}
              {calendarViewTab === "week" && (() => {
                const weekDays = getWeekDays(calendarDate);
                const HOURS = Array.from({ length: 16 }, (_, i) => i + 6);
                const DE_SHORT = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
                return (
                  <div className="overflow-hidden rounded-lg border border-slate-200">
                    {/* Day headers */}
                    <div
                      className="grid border-b border-slate-200 bg-slate-50"
                      style={{ gridTemplateColumns: "52px repeat(7, 1fr)" }}
                    >
                      <div className="border-r border-slate-200" />
                      {weekDays.map((day, i) => {
                        const isToday = toDateStr(day) === todayDateStr;
                        return (
                          <div
                            key={i}
                            className="border-r border-slate-200 py-2.5 text-center last:border-r-0"
                          >
                            <div
                              className={`text-xs font-semibold uppercase tracking-wide ${isToday ? "text-[#002d51]" : "text-slate-500"}`}
                            >
                              {DE_SHORT[i]}
                            </div>
                            <div
                              className={`mx-auto mt-1 flex h-7 w-7 items-center justify-center rounded-full text-sm font-semibold ${
                                isToday ? "bg-[#002d51] text-white" : "text-slate-700"
                              }`}
                            >
                              {day.getDate()}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Time grid */}
                    <div className="overflow-y-auto" style={{ maxHeight: "560px" }}>
                      <div className="divide-y divide-slate-100">
                        {HOURS.map((hour) => {
                          const isBiz = hour >= 9 && hour < 17;
                          return (
                            <div
                              key={hour}
                              className="grid"
                              style={{ gridTemplateColumns: "52px repeat(7, 1fr)", minHeight: "56px" }}
                            >
                              <div className="border-r border-slate-200 pr-2 pt-1 text-right text-xs text-slate-400">
                                {String(hour).padStart(2, "0")}:00
                              </div>
                              {weekDays.map((day, di) => {
                                const slotAppts = getDayAppointments(day).filter(
                                  (a) => parseInt((a.start_time || "0").split(":")[0], 10) === hour,
                                );
                                const slotGEvts = getDayGoogleEvents(day).filter((e) => {
                                  const s =
                                    typeof e.start === "string"
                                      ? e.start
                                      : ((e.start as { dateTime?: string })?.dateTime ?? "");
                                  return s.includes("T") && parseInt(s.split("T")[1].split(":")[0], 10) === hour;
                                });
                                const isPastSlot = toDateStr(day) < todayDateStr;
                                return (
                                  <div
                                    key={di}
                                    className={`border-r border-slate-200 p-0.5 last:border-r-0 ${!isBiz ? "bg-slate-50/60" : ""} ${canCreateConsultation && !isPastSlot ? "cursor-pointer hover:bg-blue-50/30" : ""}`}
                                    onClick={() => {
                                      if (!canCreateConsultation || isPastSlot) return;
                                      setSelectedDate(toDateStr(day));
                                      setEditMode(false);
                                      setSelectedAppointment(null);
                                      setIsConsultationDialogOpen(true);
                                    }}
                                  >
                                    {slotAppts.map((appt, j) => (
                                      <div
                                        key={appt.id || j}
                                        className="mb-0.5 rounded px-1.5 py-1 text-xs font-medium text-white cursor-pointer hover:opacity-90"
                                        style={{ backgroundColor: getEventColor(appt.type) }}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleOpenAppointmentDetails(appt);
                                        }}
                                      >
                                        <div className="font-semibold">{formatTimeLabel(appt.start_time)}</div>
                                        <div className="truncate leading-tight">{getAppointmentCustomerName(appt)}</div>
                                      </div>
                                    ))}
                                    {slotGEvts.map((_evt, j) => (
                                      <div
                                        key={`g-${j}`}
                                        className="mb-0.5 truncate rounded px-1.5 py-1 text-xs font-medium text-white"
                                        style={{ backgroundColor: "#9ca3af" }}
                                      >
                                        Privat
                                      </div>
                                    ))}
                                  </div>
                                );
                              })}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* ── DAY VIEW ── */}
              {calendarViewTab === "today" && (() => {
                const HOURS = Array.from({ length: 16 }, (_, i) => i + 6);
                const dayAppts = getDayAppointments(calendarDate);
                const dayGEvts = getDayGoogleEvents(calendarDate);
                const isPastDay = toDateStr(calendarDate) < todayDateStr;
                return (
                  <div className="overflow-hidden rounded-lg border border-slate-200">
                    <div className="border-b border-slate-200 bg-slate-50 px-4 py-3">
                      <p
                        className={`font-semibold ${toDateStr(calendarDate) === todayDateStr ? "text-[#002d51]" : "text-slate-700"}`}
                      >
                        {calendarDate.toLocaleDateString("de-DE", {
                          weekday: "long",
                          day: "numeric",
                          month: "long",
                          year: "numeric",
                        })}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {dayAppts.length} Termin{dayAppts.length !== 1 ? "e" : ""}
                      </p>
                    </div>

                    <div className="overflow-y-auto" style={{ maxHeight: "560px" }}>
                      <div className="divide-y divide-slate-100">
                        {HOURS.map((hour) => {
                          const isBiz = hour >= 9 && hour < 17;
                          const slotAppts = dayAppts.filter(
                            (a) => parseInt((a.start_time || "0").split(":")[0], 10) === hour,
                          );
                          const slotGEvts = dayGEvts.filter((e) => {
                            const s =
                              typeof e.start === "string"
                                ? e.start
                                : ((e.start as { dateTime?: string })?.dateTime ?? "");
                            return s.includes("T") && parseInt(s.split("T")[1].split(":")[0], 10) === hour;
                          });
                          return (
                            <div
                              key={hour}
                              className={`flex gap-3 px-3 py-2 ${!isBiz ? "bg-slate-50/60" : "bg-white"} ${canCreateConsultation && !isPastDay ? "cursor-pointer hover:bg-blue-50/30" : ""}`}
                              onClick={() => {
                                if (!canCreateConsultation || isPastDay) return;
                                setSelectedDate(toDateStr(calendarDate));
                                setEditMode(false);
                                setSelectedAppointment(null);
                                setIsConsultationDialogOpen(true);
                              }}
                            >
                              <div className="w-12 shrink-0 pt-0.5 text-right text-xs text-slate-400">
                                {String(hour).padStart(2, "0")}:00
                              </div>
                              <div className="min-h-[40px] flex-1 space-y-1">
                                {slotAppts.map((appt, j) => (
                                  <div
                                    key={appt.id || j}
                                    className="flex items-center gap-3 rounded-lg px-3 py-2 text-white cursor-pointer hover:opacity-90"
                                    style={{ backgroundColor: getEventColor(appt.type) }}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleOpenAppointmentDetails(appt);
                                    }}
                                  >
                                    <div className="shrink-0 text-xs font-semibold">
                                      {formatTimeLabel(appt.start_time)}
                                      {appt.end_time ? ` – ${formatTimeLabel(appt.end_time)}` : ""}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                      <div className="truncate text-sm font-semibold">
                                        {getAppointmentCustomerName(appt)}
                                      </div>
                                      <div className="truncate text-xs opacity-80">
                                        {appt.title || "Termin"}
                                      </div>
                                    </div>
                                    <span className="shrink-0 rounded-full bg-white/20 px-2 py-0.5 text-xs">
                                      {getAppointmentLocationLabel(appt)}
                                    </span>
                                  </div>
                                ))}
                                {slotGEvts.map((_evt, j) => (
                                  <div
                                    key={`g-${j}`}
                                    className="rounded-lg bg-slate-400 px-3 py-2 text-sm text-white"
                                  >
                                    Privater Termin (Google Kalender)
                                  </div>
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
          )}
        </div>
      </div>

      {/* Consultation Dialog */}
      <ConsultationDialog
        isOpen={isConsultationDialogOpen}
        onClose={handleConsultationDialogClose}
        onBookAppointment={editMode ? handleSaveEditedAppointment : handleAddAppointment}
        initialData={selectedAppointment}
        editMode={editMode}
        preselectedDate={selectedDate}
      />

      {/* Appointment Action Dialog */}
      <AppointmentActionDialog
        isOpen={isAppointmentActionDialogOpen}
        appointment={selectedAppointment}
        onClose={() => setIsAppointmentActionDialogOpen(false)}
        onEdit={handleEditAppointment}
        onDelete={handleDeleteAppointment}
      />

      <ConfirmationDialog
        isOpen={Boolean(appointmentToDelete)}
        title="Termin löschen"
        message={`Möchtest du den Termin "${appointmentToDelete?.title || "Termin"}" wirklich löschen?`}
        confirmText="Ja, löschen"
        cancelText="Abbrechen"
        onConfirm={handleConfirmDeleteFromList}
        onCancel={() => setAppointmentToDelete(null)}
      />

    </div>
  );
};

export default FullCalendarComponent;