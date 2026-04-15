"use client";
import React, { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { fetchAllAppointments } from "@/redux/slices/appointmentsSlice";
import { RootState, AppDispatch } from "@/redux/store";
import AppointmentTable from "@/app/(admin)/components/AppointmentTable";

const OrdersPage = () => {
  const dispatch = useDispatch<AppDispatch>();
  const allAppointments = useSelector((state: RootState) => state.appointments.allAppointments);
  const isLoading = useSelector((state: RootState) => state.appointments.isLoading);

  useEffect(() => {
    dispatch(fetchAllAppointments());
  }, [dispatch]);

  return (
    <AppointmentTable
      appointments={allAppointments}
      isLoading={isLoading}
      title="Alle Termine"
      showJoinButton={true}
    />
  );
};

export default OrdersPage;