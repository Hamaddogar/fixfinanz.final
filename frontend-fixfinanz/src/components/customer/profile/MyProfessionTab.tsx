"use client";

import React, { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import { useDispatch, useSelector } from "react-redux";

import countries from "i18n-iso-countries";
import deCountries from "i18n-iso-countries/langs/de.json";
import enCountries from "i18n-iso-countries/langs/en.json";

import { AppDispatch, RootState } from "@/redux/store";
import { fetchCustomersProfileData, updateCustomersProfileData } from "@/redux/slices/customersSlice";
import { PROFESSIONAL_GROUP_OPTIONS, type ProfessionalGroup } from "@/utils/professionalGroups";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

import DropdownSelect, { type DropdownSelectOption } from "./DropdownSelect";


const MARITAL_STATUS_OPTIONS: Array<DropdownSelectOption<string>> = [
  { value: "married", label: "Verheiratet" },
  { value: "single", label: "Ledig" },
  { value: "divorced", label: "Geschieden" },
  { value: "widowed", label: "Verwitwet" },
];

const EMPLOYMENT_STATUS_OPTIONS: Array<DropdownSelectOption<string>> = [
  { value: "full_time", label: "Vollzeit" },
  { value: "part_time", label: "Teilzeit" },
  { value: "self_employed", label: "Selbstständig" },
  { value: "unemployed", label: "Arbeitslos" },
  { value: "retired", label: "Im Ruhestand" },
];

const HOUSING_OPTIONS: Array<DropdownSelectOption<string>> = [
  { value: "own", label: "Eigentum" },
  { value: "rent", label: "Miete" },
  { value: "living_with_family", label: "Wohnen bei Familie" },
  { value: "other", label: "Andere" },
];


countries.registerLocale(deCountries as any);
countries.registerLocale(enCountries as any);

const LEGACY_NATIONALITY_MAP: Record<string, string> = {
  belgium: "be",
  france: "fr",
  germany: "de",
  netherlands: "nl",
  luxembourg: "lu",
  uk: "gb",
  "united kingdom": "gb",
  "great britain": "gb",
};


export default function MyProfessionTab() {
  const dispatch = useDispatch<AppDispatch>();

  const authUser = useSelector((s: RootState) => s.auth.user);
  const customerProfile = useSelector((s: RootState) => s.customers.customerProfileData);

  const [preferredLang, setPreferredLang] = useState<"de" | "en">("de");

  useEffect(() => {
    try {
      const stored =
        window.localStorage.getItem("language") ||
        window.localStorage.getItem("locale");
      if (stored && stored.toLowerCase().startsWith("en")) {
        setPreferredLang("en");
      }
    } catch {
      // ignore
    }
  }, []);

  const nationalityOptions = useMemo<Array<DropdownSelectOption<string>>>(() => {
    try {
      const names = countries.getNames(preferredLang, { select: "official" }) as Record<string, string>;
      const opts = Object.entries(names).map(([code, label]) => ({
        value: code.toLowerCase(),
        label,
      }));

      // Sort by label for usability
      opts.sort((a, b) => a.label.localeCompare(b.label, preferredLang));
      return opts;
    } catch {
      return [];
    }
  }, [preferredLang]);

  const userId = useMemo(() => {
    if (authUser?.id) return String(authUser.id);
    if (typeof window === "undefined") return "";
    try {
      const parsed = JSON.parse(localStorage.getItem("user") || "{}");
      return parsed?.id ? String(parsed.id) : "";
    } catch {
      return "";
    }
  }, [authUser?.id]);

  const isRole11 = authUser?.role === "user";

  const [maritalStatus, setMaritalStatus] = useState<string>("");
  const [occupation, setOccupation] = useState<string>("");
  const [nationality, setNationality] = useState<string>("");
  const [employer, setEmployer] = useState<string>("");
  const [employmentStatus, setEmploymentStatus] = useState<string>("");
  const [monthlyIncome, setMonthlyIncome] = useState<string>("");
  const [monthlyExpenses, setMonthlyExpenses] = useState<string>("");
  const [housingSituation, setHousingSituation] = useState<string>("");
  const [professionalGroup, setProfessionalGroup] = useState<ProfessionalGroup | "">("");

  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!userId) return;
    dispatch(fetchCustomersProfileData({ id: userId }));
  }, [dispatch, userId]);

  useEffect(() => {
    if (!customerProfile) return;

    setMaritalStatus(customerProfile.marital_status || "");
    setOccupation(customerProfile.occupation || customerProfile.profession || "");

    const resolveNationality = (savedRaw: string): string => {
      const raw = String(savedRaw || "").trim();
      if (!raw) return "";

      const lower = raw.toLowerCase();
      const legacy = LEGACY_NATIONALITY_MAP[lower];
      if (legacy) return legacy;

      // Already a 2-letter country code
      if (/^[a-z]{2}$/i.test(raw)) return raw.toLowerCase();

      // Try to match option label (e.g. "Deutschland")
      const match = nationalityOptions.find((o) => o.label.toLowerCase() === lower);
      if (match) return match.value;

      return raw; // fallback: keep whatever backend stored
    };

    setNationality(resolveNationality(customerProfile.nationality || ""));
    setEmployer(String(customerProfile.employer || ""));
    setEmploymentStatus(customerProfile.employment_status || "");
    setMonthlyIncome(customerProfile.monthly_income != null ? String(customerProfile.monthly_income) : "");
    setMonthlyExpenses(customerProfile.monthly_expenses != null ? String(customerProfile.monthly_expenses) : "");
    setHousingSituation(customerProfile.housing_situation || "");

    const pg = (customerProfile.professional_group || "") as any;
    setProfessionalGroup(pg || "");
  }, [customerProfile, nationalityOptions]);

  const handleSave = async () => {
    if (!userId) return;

    setIsSaving(true);
    try {
      const safe: any = customerProfile || { user_id: userId };

      await dispatch(
        updateCustomersProfileData({
          id: userId,
          data: {
            ...safe,
            user_id: userId,
            // Title is intentionally NOT managed here.
            marital_status: maritalStatus,
            occupation,
            nationality,
            employer: employer?.trim?.() ? employer.trim() : (employer || ""),
            employment_status: employmentStatus,
            monthly_income: Number(monthlyIncome || 0),
            monthly_expenses: Number(monthlyExpenses || 0),
            housing_situation: housingSituation,
            professional_group: isRole11 ? (professionalGroup || "") : safe.professional_group,
          },
        }) as any,
      ).unwrap();

      toast.success("Changes saved successfully.");
      await dispatch(fetchCustomersProfileData({ id: userId }));
    } catch (e: any) {
      toast.error(e?.message || "Failed to save changes");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-secondary font-roboto">Beruf</CardTitle>
        <CardDescription className="text-gray-500 font-roboto">
          Angaben zu deinem Beruf, Einkommen und deiner Wohnsituation.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid grid-cols-2 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">Familienstand</label>
            <DropdownSelect
              value={maritalStatus}
              onValueChange={setMaritalStatus}
              options={MARITAL_STATUS_OPTIONS}
              placeholder="Auswählen…"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Nationalität</label>
            <DropdownSelect
              value={nationality}
              onValueChange={setNationality}
              options={nationalityOptions}
              placeholder="Auswählen…"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Beruf</label>
            <Input value={occupation} onChange={(e) => setOccupation(e.target.value)} />
          </div>

          {isRole11 && (
            <div className="space-y-2 md:col-span-2">
              <label className="text-sm font-medium">Berufsgruppe</label>
              <DropdownSelect
                value={professionalGroup}
                onValueChange={(v) => setProfessionalGroup(v as ProfessionalGroup)}
                options={PROFESSIONAL_GROUP_OPTIONS as any}
                placeholder="Auswählen…"
              />
            </div>
          )}

          <div className="space-y-2">
            <label className="text-sm font-medium">Arbeitgeber (Firma)</label>
            <Input
              value={employer}
              onChange={(e) => setEmployer(e.target.value)}
              placeholder="z.B. Muster GmbH"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Beschäftigungsstatus</label>
            <DropdownSelect
              value={employmentStatus}
              onValueChange={setEmploymentStatus}
              options={EMPLOYMENT_STATUS_OPTIONS}
              placeholder="Auswählen…"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Wohnsituation</label>
            <DropdownSelect
              value={housingSituation}
              onValueChange={setHousingSituation}
              options={HOUSING_OPTIONS}
              placeholder="Auswählen…"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Monatliches Einkommen (netto)</label>
            <Input value={monthlyIncome} onChange={(e) => setMonthlyIncome(e.target.value)} placeholder="0" />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Monatliche Ausgaben</label>
            <Input value={monthlyExpenses} onChange={(e) => setMonthlyExpenses(e.target.value)} placeholder="0" />
          </div>
        </div>
      </CardContent>
      <CardFooter className="justify-end">
        <Button
          type="button"
          onClick={handleSave}
          disabled={isSaving}
          className="!bg-[#002D51] hover:!bg-[#003D71] !text-white !border-transparent"
        >
          {isSaving ? "Wird gespeichert…" : "Speichern"}
        </Button>
      </CardFooter>
    </Card>
  );
}
