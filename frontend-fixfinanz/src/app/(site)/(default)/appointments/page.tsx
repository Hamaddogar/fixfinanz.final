"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import timeGridPlugin from "@fullcalendar/timegrid";
import interactionPlugin from "@fullcalendar/interaction";
import { EventInput } from "@fullcalendar/core";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "@/redux/store";
import {
  fetchAllAppointments,
  Appointment,
} from "@/redux/slices/appointmentsSlice";
import {
  NavigationMenu,
  NavigationMenuItem,
  NavigationMenuList,
} from "@/components/ui/navigation-menu";

type ViewType = "dayGridMonth" | "timeGridWeek" | "timeGridDay";

const AppointmentsPage = () => {
  const dispatch = useDispatch<AppDispatch>();
  const calendarRef = useRef<FullCalendar>(null);

  const appointments = useSelector(
    (state: RootState) => state.appointments.allAppointments,
  );
  const isLoading = useSelector(
    (state: RootState) => state.appointments.isLoading,
  );
  const error = useSelector((state: RootState) => state.appointments.error);

  const [currentView, setCurrentView] = useState<ViewType>("dayGridMonth");

  useEffect(() => {
    dispatch(fetchAllAppointments());
  }, [dispatch]);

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

  const calendarEvents = useMemo<EventInput[]>(() => {
    return appointments.map((appointment: Appointment) => {
      const advisorName =
        typeof appointment.created_by === "object"
          ? `${appointment.created_by.first_name || ""} ${appointment.created_by.last_name || ""}`.trim()
          : "";
      const customerName =
        typeof appointment.customer_id === "object"
          ? `${appointment.customer_id.first_name || ""} ${appointment.customer_id.last_name || ""}`.trim()
          : "";

      return {
        id: appointment.id,
        title:
          appointment.title ||
          (advisorName ? `Termin mit ${advisorName}` : customerName ? `Termin mit ${customerName}` : "Termin"),
        start: `${appointment.date}T${to24Time(appointment.start_time)}`,
        end: `${appointment.date}T${to24Time(appointment.end_time || appointment.start_time)}`,
        backgroundColor: "#002d51",
        borderColor: "#002d51",
        textColor: "#ffffff",
      };
    });
  }, [appointments]);


  const handleViewChange = (view: ViewType) => {
    setCurrentView(view);
    const calendarApi = calendarRef.current?.getApi();
    calendarApi?.changeView(view);
  };

  return (
    <div className="p-6 bg-white shadow-lg rounded-lg">
      <h2 className="text-lg font-semibold mb-4 text-[#002d51]">Appointments</h2>

      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 mb-4">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
          Menü 2 · Calendar View Menu
        </p>
        <NavigationMenu>
          <NavigationMenuList className="flex-wrap gap-2 justify-start">
            <NavigationMenuItem>
              <button
                onClick={() => handleViewChange("dayGridMonth")}
                className={`inline-flex items-center rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                  currentView === "dayGridMonth"
                    ? "bg-[#002d51] text-white"
                    : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                }`}
              >
                Month
              </button>
            </NavigationMenuItem>
            <NavigationMenuItem>
              <button
                onClick={() => handleViewChange("timeGridWeek")}
                className={`inline-flex items-center rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                  currentView === "timeGridWeek"
                    ? "bg-[#002d51] text-white"
                    : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                }`}
              >
                Week
              </button>
            </NavigationMenuItem>
            <NavigationMenuItem>
              <button
                onClick={() => handleViewChange("timeGridDay")}
                className={`inline-flex items-center rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                  currentView === "timeGridDay"
                    ? "bg-[#002d51] text-white"
                    : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                }`}
              >
                Day
              </button>
            </NavigationMenuItem>
          </NavigationMenuList>
        </NavigationMenu>
      </div>

      {isLoading && (
        <div className="mt-4 text-center">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        </div>
      )}

      {error && !isLoading && (
        <div className="mt-4 text-center text-red-600 text-sm">{error}</div>
      )}

      {!isLoading && !error && (
        <div className="rounded-lg border border-slate-200 bg-white p-3">
          <div className="mb-3 flex items-center justify-end gap-2">
            <button
              onClick={() => {
                const calendarApi = calendarRef.current?.getApi();
                calendarApi?.prev();
              }}
              className="rounded-md border border-slate-300 bg-white px-3 py-1 text-sm text-slate-700 hover:bg-slate-100"
            >
              ‹
            </button>
            <button
              onClick={() => {
                const calendarApi = calendarRef.current?.getApi();
                calendarApi?.today();
              }}
              className="rounded-md border border-slate-300 bg-white px-3 py-1 text-sm text-slate-700 hover:bg-slate-100"
            >
              Heute
            </button>
            <button
              onClick={() => {
                const calendarApi = calendarRef.current?.getApi();
                calendarApi?.next();
              }}
              className="rounded-md border border-slate-300 bg-white px-3 py-1 text-sm text-slate-700 hover:bg-slate-100"
            >
              ›
            </button>
          </div>

          <FullCalendar
            ref={calendarRef}
            plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
            initialView={currentView}
            headerToolbar={false}
            events={calendarEvents}
            editable={false}
            selectable={false}
            dayMaxEvents={true}
            weekends={true}
            locale="de"
            firstDay={1}
            slotMinTime="06:00:00"
            slotMaxTime="22:00:00"
            slotDuration="00:30:00"
            height="auto"
            dayMaxEventRows={3}
            moreLinkClick="popover"
            eventDisplay="block"
            eventTimeFormat={{
              hour: "2-digit",
              minute: "2-digit",
              hour12: false,
            }}
            views={{
              dayGridMonth: {
                dayMaxEventRows: 3,
              },
              timeGridWeek: {
                slotLabelFormat: {
                  hour: "2-digit",
                  minute: "2-digit",
                  hour12: false,
                },
              },
              timeGridDay: {
                slotLabelFormat: {
                  hour: "2-digit",
                  minute: "2-digit",
                  hour12: false,
                },
              },
            }}
            buttonText={{
              month: "Monat",
              week: "Woche",
              day: "Tag",
              today: "Heute",
            }}
            noEventsContent="Keine Termine vorhanden"
          />
        </div>
      )}
    </div>
  );
};

export default AppointmentsPage;
