"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  fetchCustomersProfileData,
  updateCustomersProfileData,
} from "@/redux/slices/customersSlice";
import { AppDispatch, RootState } from "@/redux/store";
import ProfileCompletionHeader from "@/components/dashboard/user/ProfileCompletionHeader";
import { FinanceOverviewCard } from "@/components/dashboard/user/FinanceBars";
import UserContractsPanel from "@/components/dashboard/user/UserContractsPanel";
import {
  PROFESSIONAL_GROUP_OPTIONS,
  ProfessionalGroup,
} from "@/utils/professionalGroups";
import { toast } from "react-toastify";

const calcProfileCompletion = (profile: Record<string, unknown> | null | undefined): number => {
  if (!profile) return 0;

  const fields: Array<string> = [
    "first_name",
    "last_name",
    "email",
    "phone",
    "dob",
    "address",
    "city",
    "postal_code",
    "state",
    "marital_status",
    "occupation",
    "nationality",
    "employer",
    "employment_status",
    "housing_situation",
    "monthly_income",
    "monthly_expenses",
  ];

  const isFilled = (v: unknown) => {
    if (v === null || v === undefined) return false;
    if (typeof v === "string") return v.trim().length > 0;
    if (typeof v === "number") return Number.isFinite(v);
    return true;
  };

  const filled = fields.filter((k) => isFilled((profile as any)[k])).length;
  return Math.round((filled / fields.length) * 100);
};

const DashboardPage: React.FC = () => {
  const dispatch = useDispatch<AppDispatch>();

  const profile = useSelector((state: RootState) => state.customers.customerProfileData);
  const authUser = useSelector((state: RootState) => state.auth.user);

  const [isGroupModalOpen, setIsGroupModalOpen] = useState(false);
  const [selectedGroup, setSelectedGroup] = useState<ProfessionalGroup | null>(null);
  const [isSavingGroup, setIsSavingGroup] = useState(false);

  useEffect(() => {
    async function fetchData() {
      // Keep existing behavior: read userId from localStorage and fetch profile
      const user = localStorage.getItem("user");
      const token = localStorage.getItem("token");

      if (!user || !token) {
        setTimeout(() => {
          const retryUser = localStorage.getItem("user");
          const retryToken = localStorage.getItem("token");
          if (retryUser && retryToken) {
            try {
              const parsedUser = JSON.parse(retryUser);
              if (parsedUser.id) {
                dispatch(fetchCustomersProfileData({ id: String(parsedUser.id) }));
              }
            } catch (error) {
              console.error("Error parsing user data:", error);
            }
          }
        }, 500);
        return;
      }

      try {
        const parsedUser = JSON.parse(user);
        if (parsedUser.id) {
          await dispatch(fetchCustomersProfileData({ id: String(parsedUser.id) }));
        }
      } catch (error) {
        console.error("Error parsing user data:", error);
      }
    }

    fetchData();
  }, [dispatch]);

  // First-login onboarding: private users must pick a professional group.
  useEffect(() => {
    const role = authUser?.role;

    // CEO group is auto-set on backend; never show modal.
    if (role !== "user") {
      setIsGroupModalOpen(false);
      return;
    }

    const pg = (profile as any)?.professional_group;
    const needsChoice = !pg;

    setIsGroupModalOpen(needsChoice);
  }, [authUser?.role, profile]);

  const onSaveProfessionalGroup = async () => {
    if (!authUser?.id) return;
    if (!selectedGroup) {
      toast.error("Bitte Berufsgruppe auswählen");
      return;
    }

    setIsSavingGroup(true);
    const result = await dispatch(
      updateCustomersProfileData({
        id: String(authUser.id),
        data: { professional_group: selectedGroup } as any,
      }),
    );
    setIsSavingGroup(false);

    if (updateCustomersProfileData.fulfilled.match(result)) {
      toast.success("Berufsgruppe gespeichert");
      setIsGroupModalOpen(false);
    } else {
      toast.error("Berufsgruppe konnte nicht gespeichert werden");
    }
  };

  const income = Number(profile?.monthly_income ?? 0) || 0;
  const expenses = Number(profile?.monthly_expenses ?? 0) || 0;

  const completionPercent = useMemo(
    () => calcProfileCompletion(profile as any),
    [profile],
  );

  const fullName = useMemo(() => {
    const first = (profile as any)?.first_name || authUser?.first_name || "";
    const last = (profile as any)?.last_name || authUser?.last_name || "";
    const name = `${first} ${last}`.trim();
    return name || authUser?.email || "Dashboard";
  }, [profile, authUser]);

  return (
    <div className="w-full space-y-6">
      {isGroupModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/50" />
          <div className="relative z-10 w-full max-w-lg rounded-lg bg-white shadow-xl p-6">
            <h2 className="text-xl font-semibold text-secondary font-roboto mb-2">
              Bitte wähle deine Berufsgruppe
            </h2>
            <p className="text-sm text-gray-600 font-roboto mb-4">
              Diese Auswahl ist erforderlich, um dir die passenden Kategorien und Finanzberater anzuzeigen.
            </p>

            <div className="space-y-3">
              {PROFESSIONAL_GROUP_OPTIONS.map((opt) => (
                <label
                  key={opt.value}
                  className="flex items-center gap-3 border rounded-lg p-3 cursor-pointer hover:bg-gray-50"
                >
                  <input
                    type="radio"
                    name="professional_group"
                    value={opt.value}
                    checked={selectedGroup === opt.value}
                    onChange={() => setSelectedGroup(opt.value)}
                  />
                  <span className="font-roboto text-secondary">{opt.label}</span>
                </label>
              ))}
            </div>

            <div className="flex justify-end mt-6">
              <button
                type="button"
                onClick={onSaveProfessionalGroup}
                disabled={isSavingGroup}
                className="px-4 py-2 rounded-md bg-[#0B1F3B] hover:bg-[#07152A] text-white font-roboto disabled:opacity-60"
              >
                {isSavingGroup ? "Speichern..." : "Speichern"}
              </button>
            </div>
          </div>
        </div>
      )}

      <ProfileCompletionHeader fullName={fullName} completionPercent={completionPercent} />

      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-12 xl:col-span-8 space-y-6">
          <FinanceOverviewCard income={income} expenses={expenses} />
        </div>

        <div className="col-span-12 xl:col-span-4">
          <UserContractsPanel />
        </div>
      </div>
    </div>
  );
};

export default DashboardPage;
