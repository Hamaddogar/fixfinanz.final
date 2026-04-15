"use client";

import React, { useEffect, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";

import { AppDispatch, RootState } from "@/redux/store";
import { fetchCustomersProfileData } from "@/redux/slices/customersSlice";
import { FinanceOverviewCard } from "@/components/dashboard/user/FinanceBars";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import ContractsTab from "@/components/customer/finances/ContractsTab";
import MyAdvisorTab from "@/components/customer/finances/MyAdvisorTab";

type TabValue = "finances" | "contracts" | "advisor";

const MyFinancesPage: React.FC = () => {
  const dispatch = useDispatch<AppDispatch>();
  const router = useRouter();
  const searchParams = useSearchParams();

  const profile = useSelector((s: RootState) => s.customers.customerProfileData);

  useEffect(() => {
    const userStr = localStorage.getItem("user");
    if (!userStr) return;

    try {
      const user = JSON.parse(userStr);
      if (user?.id) {
        dispatch(fetchCustomersProfileData({ id: String(user.id) }));
      }
    } catch {
      // ignore
    }
  }, [dispatch]);

  const tabValue = useMemo<TabValue>(() => {
    const t = (searchParams.get("tab") || "finances") as TabValue;
    return t === "contracts" || t === "advisor" ? t : "finances";
  }, [searchParams]);

  const setTab = (v: string) => {
    const next = v === "contracts" || v === "advisor" ? v : "finances";
    router.replace(`/my-finances?tab=${next}`);
  };

  const income = Number(profile?.monthly_income ?? 0) || 0;
  const expenses = Number(profile?.monthly_expenses ?? 0) || 0;

  return (
    <div className="w-full space-y-6">
      <Tabs value={tabValue} onValueChange={setTab} className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="finances">Meine Finanzen</TabsTrigger>
          <TabsTrigger value="contracts">Meine Verträge</TabsTrigger>
          <TabsTrigger value="advisor">Mein Finanzberater</TabsTrigger>
        </TabsList>

        <TabsContent value="finances" className="mt-6 space-y-6">
          {/* Keep existing content exactly as-is */}
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
            <h1 className="text-xl md:text-2xl font-semibold text-secondary font-roboto">
              Meine Finanzen
            </h1>
            <p className="mt-1 text-sm text-gray-500 font-roboto">
              Übersicht über dein monatliches Einkommen und deine Ausgaben.
            </p>
          </div>

          <FinanceOverviewCard income={income} expenses={expenses} />
        </TabsContent>

        <TabsContent value="contracts" className="mt-6">
          <ContractsTab />
        </TabsContent>

        <TabsContent value="advisor" className="mt-6">
          <MyAdvisorTab />
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default MyFinancesPage;
