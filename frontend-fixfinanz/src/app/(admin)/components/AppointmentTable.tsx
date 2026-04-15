"use client";
import React from "react";
import { Appointment } from "@/redux/slices/appointmentsSlice";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface AppointmentTableProps {
  appointments: Appointment[];
  isLoading: boolean;
  title: string;
  showJoinButton?: boolean;
}

const AppointmentTable: React.FC<AppointmentTableProps> = ({
  appointments,
  isLoading,
  title,
  showJoinButton = false,
}) => {
  // Helper function to calculate length of time
  const calculateLengthOfTime = (startTime: string, endTime: string): string => {
    if (!startTime || !endTime) return "-";
    
    const [sh, sm] = startTime.split(":").map(Number);
    const [eh, em] = endTime.split(":").map(Number);
    const mins = eh * 60 + em - (sh * 60 + sm);
    
    if (mins >= 60) {
      const hours = Math.floor(mins / 60);
      const minutes = mins % 60;
      return `${hours} hour${hours > 1 ? "s" : ""}${
        minutes > 0 ? ` ${minutes} minutes` : ""
      }`;
    } else if (mins > 0) {
      return `${mins} minutes`;
    }
    return "-";
  };

  // Helper function to format date
  const formatDate = (dateString: string): string => {
    if (!dateString) return "-";
    return new Date(dateString).toLocaleDateString(undefined, {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };


  return (
    <div className="my-4 px-2 sm:px-4">
      <h1 className="text-3xl font-medium text-[#32325d]">{title}</h1>
      <div className="mt-6 rounded-lg border border-gray-200 bg-white">
        <Table className="min-w-[960px]">
          <TableHeader>
            <TableRow>
              <TableHead className="whitespace-nowrap py-3 px-2 text-left font-bold text-slate-900">#</TableHead>
              <TableHead className="whitespace-nowrap py-3 px-2 text-left font-bold text-slate-900">Kunde</TableHead>
              <TableHead className="whitespace-nowrap py-3 px-2 text-left font-bold text-slate-900">Titel</TableHead>
              <TableHead className="whitespace-nowrap py-3 px-2 text-left font-bold text-slate-900">Datum</TableHead>
              <TableHead className="whitespace-nowrap py-3 px-2 text-left font-bold text-slate-900">Beginn - Ende</TableHead>
              <TableHead className="whitespace-nowrap py-3 px-2 text-left font-bold text-slate-900">Dauer</TableHead>
              <TableHead className="whitespace-nowrap py-3 px-2 text-left font-bold text-slate-900">Typ</TableHead>
              <TableHead className="whitespace-nowrap py-3 px-2 text-left font-bold text-slate-900">Aktion</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={8} className="py-8 text-center text-gray-500">
                  Lädt...
                </TableCell>
              </TableRow>
            ) : appointments.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="py-8 text-center text-gray-500">
                  Keine Termine gefunden.
                </TableCell>
              </TableRow>
            ) : (
              appointments.map((appt, idx) => {
                const length = appt.start_time && appt.end_time 
                  ? calculateLengthOfTime(appt.start_time, appt.end_time)
                  : "-";
                const date = formatDate(appt.date);
                const customerName = typeof appt.customer_id === "object"
                  ? `${appt.customer_id.first_name || ""} ${appt.customer_id.last_name || ""}`.trim() || "-"
                  : "-";

                return (
                  <TableRow key={appt.id || idx}>
                    <TableCell className="whitespace-nowrap py-3 px-2">{idx + 1}</TableCell>
                    <TableCell className="min-w-[150px] py-3 px-2">{customerName}</TableCell>
                    <TableCell className="min-w-[170px] py-3 px-2">{appt.title || "-"}</TableCell>
                    <TableCell className="whitespace-nowrap py-3 px-2">{date}</TableCell>
                    <TableCell className="whitespace-nowrap py-3 px-2">
                      {appt.start_time && appt.end_time
                        ? `${appt.start_time} - ${appt.end_time}`
                        : "-"}
                    </TableCell>
                    <TableCell className="whitespace-nowrap py-3 px-2 font-bold">{length}</TableCell>
                    <TableCell className="whitespace-nowrap py-3 px-2">
                       {showJoinButton && appt.meetings?.link ? (
                           'Video'
                      ) : (
                        'Telephone'
                      )}
                    </TableCell>
                    <TableCell className="whitespace-nowrap py-3 px-2">
                      {showJoinButton && appt.meetings?.link ? (
                        <a
                          href={appt.meetings.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center rounded bg-green-600 px-4 py-1 text-sm font-bold text-white hover:bg-green-700"
                        >
                          Join
                        </a>
                      ) : (
                        <span className="text-gray-400 text-sm"> </span>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
};

export default AppointmentTable;