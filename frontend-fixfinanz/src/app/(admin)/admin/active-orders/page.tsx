"use client";
import React, { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { fetchFutureAppointments } from "@/redux/slices/appointmentsSlice";
import { RootState, AppDispatch } from "@/redux/store";
import AppointmentTable from "@/app/(admin)/components/AppointmentTable";

const ActiveOrdersPage = () => {
  const dispatch = useDispatch<AppDispatch>();
  const futureAppointments = useSelector((state: RootState) => state.appointments.futureAppointments);
  const isLoading = useSelector((state: RootState) => state.appointments.isLoading);

  useEffect(() => {
    dispatch(fetchFutureAppointments());
  }, [dispatch]);

  return (
    <AppointmentTable
      appointments={futureAppointments}
      isLoading={isLoading}
      title="Kommende Termine"
      showJoinButton={true}
    />
  );
};

export default ActiveOrdersPage;