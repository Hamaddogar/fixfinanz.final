/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { useState, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "@/redux/store";
import { updateBusinessInfo } from "@/redux/slices/profileSlice";
import { updateCalendarSettings } from "@/redux/slices/calendarSettingsSlice";
import api from "@/redux/api/axiosConfig";
import { toast } from "react-toastify";

export function useGoogleIntegration(canUseGoogleIntegrations: boolean, returnPath = "/admin/manage-profile") {
  const dispatch = useDispatch<AppDispatch>();
  const { user } = useSelector((state: RootState) => state.auth);

  const [googleStatus, setGoogleStatus] = useState<any>(null);
  const [isConnectingGoogle, setIsConnectingGoogle] = useState(false);
  const [showGoogleOnboarding, setShowGoogleOnboarding] = useState(false);
  const [googleStep, setGoogleStep] = useState(1);
  const [googleStepStatus, setGoogleStepStatus] = useState<Record<number, boolean>>({
    1: false, 2: false, 3: false, 4: false, 5: false,
  });
  const [googleStepResult, setGoogleStepResult] = useState<
    Record<number, "completed" | "skipped" | "failed" | null>
  >({ 1: null, 2: null, 3: null, 4: null, 5: null });
  const [googleOnboardingLoading, setGoogleOnboardingLoading] = useState(false);
  const [gmbLocations, setGmbLocations] = useState<any[]>([]);
  const [gmbLocationsLoading, setGmbLocationsLoading] = useState(false);
  const [gmbLocationsFetched, setGmbLocationsFetched] = useState(false);
  const [gmbLinkingName, setGmbLinkingName] = useState<string | null>(null);
  const [gmbAccountName, setGmbAccountName] = useState<string>("");
  const [gmbLinkedLocation, setGmbLinkedLocation] = useState<any>(null);
  const [gmbReviewStats, setGmbReviewStats] = useState<{
    total_reviews: number;
    average_rating: number;
  } | null>(null);
  const [gmbReviewsLoading, setGmbReviewsLoading] = useState(false);
  const [gmbReviewPreview, setGmbReviewPreview] = useState<any[]>([]);
  const [gmbImportedTotal, setGmbImportedTotal] = useState<number>(0);
  const [gmbImporting, setGmbImporting] = useState(false);
  const [gmbImportProgress, setGmbImportProgress] = useState(0);
  const [gmbImportError, setGmbImportError] = useState<string | null>(null);
  const [googleCalendars, setGoogleCalendars] = useState<any[]>([]);
  const [googleCalendarsLoading, setGoogleCalendarsLoading] = useState(false);
  const [googleCalendarSelecting, setGoogleCalendarSelecting] = useState<string | null>(null);
  const [googleCalendarMessage, setGoogleCalendarMessage] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const loadGoogleStatus = async () => {
    if (!canUseGoogleIntegrations) return;
    try {
      const res = await api.get("/google-integrations/status");
      setGoogleStatus(res.data);
    } catch {
      setGoogleStatus(null);
    }
  };

  const handleConnectGoogle = async () => {
    try {
      setIsConnectingGoogle(true);
      const res = await api.post("/google-integrations/oauth/url", {
        returnPath,
      });
      const url = res?.data?.url;
      if (!url) throw new Error("No OAuth URL returned");
      window.location.href = url;
    } catch (e: any) {
      toast.error(e?.response?.data?.message || e?.message || "Failed to start Google connection");
    } finally {
      setIsConnectingGoogle(false);
    }
  };

  const handleDisconnectGoogle = async () => {
    try {
      await api.post("/google-integrations/disconnect");
      toast.success("Google Verbindung getrennt");
      sessionStorage.removeItem("google_onboarding_state");
      setGoogleStep(1);
      setGoogleStepStatus({ 1: false, 2: false, 3: false, 4: false, 5: false });
      setGoogleStepResult({ 1: null, 2: null, 3: null, 4: null, 5: null });
      setGmbLinkedLocation(null);
      setGmbLocations([]);
      setGmbLocationsFetched(false);
      await loadGoogleStatus();
    } catch (e: any) {
      toast.error(e?.response?.data?.message || "Failed to disconnect Google");
    }
  };

  const handleGoogleStep1 = async () => {
    setGoogleOnboardingLoading(true);
    try {
      const res = await api.post("/google-integrations/oauth/url", {
        returnPath,
      });
      const url = res?.data?.url;
      if (!url) throw new Error("No OAuth URL returned");
      sessionStorage.setItem("google_onboarding_in_progress", "1");
      window.location.href = url;
    } catch (e: any) {
      toast.error(e?.response?.data?.message || e?.message || "Failed to start Google connection");
      setGoogleOnboardingLoading(false);
    }
  };

  const handleFetchGmbLocations = async () => {
    setGmbLocationsLoading(true);
    try {
      const res = await api.get("/google-integrations/business/locations");
      console.log("[GMB locations] raw response:", JSON.stringify(res?.data, null, 2));
      const locs = res?.data?.locations || [];
      setGmbLocations(locs);
      const accountName =
        res?.data?.account_name ||
        res?.data?.accountName ||
        res?.data?.account?.name ||
        res?.data?.account_id ||
        locs[0]?.account_name ||
        locs[0]?.accountName ||
        "";
      console.log("[GMB locations] resolved accountName:", accountName);
      if (accountName) setGmbAccountName(accountName);
    } catch (e: any) {
      toast.error(e?.response?.data?.message || "Standorte konnten nicht geladen werden");
      setGmbLocations([]);
    } finally {
      setGmbLocationsLoading(false);
      setGmbLocationsFetched(true);
    }
  };

  const handleLinkGmbOffice = async (locationName: string, locationData?: any) => {
    setGmbLinkingName(locationName);
    try {
      const loc = locationData as any;
      const phone: string =
        loc?.phone ||
        loc?.primary_phone ||
        loc?.phoneNumbers?.primaryPhone ||
        loc?.phone_numbers?.primary_phone ||
        "";
      await api.post("/google-integrations/business/link", {
        location_name: locationName,
        title: loc?.title || null,
        phone: phone || null,
        address_json: loc?.storefront_address || loc?.storefrontAddress || loc?.address_json || null,
        opening_hours_json: loc?.regular_hours || loc?.regularHours || null,
        verification_state: loc?.verification_state || null,
        user_role: loc?.user_role || null,
      });
      toast.success("Standort verknüpft");
      if (locationData) setGmbLinkedLocation(locationData);
      await loadGoogleStatus();
      setGoogleStepStatus((prev) => ({ ...prev, 2: true }));
      if (locationData) {
        try {
          const loc = locationData as any;
          const addr = loc.storefront_address || loc.storefrontAddress || loc.address_json || {};
          const lines: string[] = Array.isArray(addr.addressLines)
            ? addr.addressLines.filter(Boolean)
            : [];
          const phone: string =
            loc.phone ||
            loc.primary_phone ||
            loc.phoneNumbers?.primaryPhone ||
            loc.phone_numbers?.primary_phone ||
            "";
          const profilePatch: Record<string, string> = {};
          if (loc.title) profilePatch.company_name = loc.title;
          if (lines.length) profilePatch.address = lines.join(", ");
          if (addr.postalCode || addr.postal_code)
            profilePatch.postal_code = addr.postalCode || addr.postal_code;
          if (addr.locality) profilePatch.city = addr.locality;
          if (addr.administrativeArea || addr.administrative_area)
            profilePatch.state = addr.administrativeArea || addr.administrative_area;
          if (phone) profilePatch.phone = phone;
          if (Object.keys(profilePatch).length > 0) {
            await dispatch(updateBusinessInfo(profilePatch as any));
            toast.success("Profildaten aus Google Business übernommen");
          }
          const rawHours = loc.regular_hours || loc.regularHours;
          const periods: any[] = rawHours?.periods || [];
          if (periods.length > 0) {
            const ALL_DAYS = [
              "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday",
            ];
            const GOOGLE_DAY_MAP: Record<string, string> = {
              MONDAY: "Monday", TUESDAY: "Tuesday", WEDNESDAY: "Wednesday",
              THURSDAY: "Thursday", FRIDAY: "Friday", SATURDAY: "Saturday", SUNDAY: "Sunday",
            };
            const fmtTime = (t: any): string => {
              if (typeof t === "string") return t;
              if (t && typeof t === "object") {
                const h = String(t.hours || 0).padStart(2, "0");
                const m = String(t.minutes || 0).padStart(2, "0");
                return `${h}:${m}`;
              }
              return "00:00";
            };
            const periodsMap = new Map<string, { start: string; end: string }>();
            for (const p of periods) {
              const day = GOOGLE_DAY_MAP[p.openDay];
              if (day) periodsMap.set(day, { start: fmtTime(p.openTime), end: fmtTime(p.closeTime) });
            }
            const weekly_schedule = ALL_DAYS.map((day) => {
              const slot = periodsMap.get(day);
              return slot
                ? { weekday: day, start: slot.start, end: slot.end, is_available: true }
                : { weekday: day, start: null, end: null, is_available: false };
            });
            await dispatch(updateCalendarSettings({ weekly_schedule } as any));
            toast.success("Öffnungszeiten aus Google Business übernommen");
          }
        } catch {
          // Non-critical
        }
      }
    } catch (e: any) {
      const msg =
        e?.response?.data?.message ||
        (typeof e?.response?.data === "string" ? e.response.data : null) ||
        e?.message ||
        "Verknüpfung fehlgeschlagen";
      console.error("[handleLinkGmbOffice] 500 error:", e?.response?.status, e?.response?.data);
      toast.error(`Fehler: ${msg}`);
    } finally {
      setGmbLinkingName(null);
    }
  };

  const handleFetchReviewStats = async () => {
    setGmbReviewsLoading(true);
    try {
      const res = await api.get("/google-integrations/reviews/stats");
      setGmbReviewStats(res.data);
    } catch {
      setGmbReviewStats(null);
    } finally {
      setGmbReviewsLoading(false);
    }
  };

  const handleImportReviews = async () => {
    setGmbImporting(true);
    setGmbImportError(null);
    setGmbImportProgress(0);

    // Animate progress bar up to 85 % while waiting
    const progressInterval = setInterval(() => {
      setGmbImportProgress((prev) => {
        if (prev >= 85) { clearInterval(progressInterval); return 85; }
        return Math.min(85, prev + Math.random() * 8 + 2);
      });
    }, 400);

    // After 12 s without completion → inform user and unblock the UI
    const slowTimeout = setTimeout(() => {
      clearInterval(progressInterval);
      setGmbImporting(false);
      setGmbImportProgress(0);
      toast.info(
        "Das dauert etwas länger – deine Bewertungen werden im Hintergrund geladen. Wir benachrichtigen dich, sobald alles fertig ist.",
        { autoClose: 8000 }
      );
      setGoogleStepStatus((prev) => ({ ...prev, 3: true }));
    }, 12_000);

    const finishImport = (importedCount: number) => {
      clearTimeout(slowTimeout);
      clearInterval(progressInterval);
      setGmbImportProgress(100);
      setGmbImportedTotal(importedCount);
      toast.success("✓ Google-Bewertungen importiert.");
      setGoogleStepStatus((prev) => ({ ...prev, 3: true }));
      // Refresh stats to reflect the newly imported count
      handleFetchReviewStats();
      // Load Google-only preview
      const userId = user?.id;
      if (userId) {
        api.get(`/ratings/advisor/${userId}?page=1&limit=10&source=google`)
          .catch(() => api.get(`/ratings/advisor/${userId}?page=1&limit=10`))
          .then((preview) => {
            const list: any[] = preview?.data?.ratings || preview?.data?.reviews || preview?.data || [];
            const googleOnly = Array.isArray(list)
              ? list.filter((r: any) => r.source === "google" || (r.author_name && !r.rating_user))
              : [];
            setGmbReviewPreview((googleOnly.length ? googleOnly : list).slice(0, 3));
          }).catch(() => {});
      }
      setGmbImporting(false);
    };

    const failImport = (msg: string) => {
      clearTimeout(slowTimeout);
      clearInterval(progressInterval);
      setGmbImportProgress(0);
      const isGoogle404 = msg.includes("404") || msg.toLowerCase().includes("not found");
      if (isGoogle404) {
        setGmbImportError("google_404");
      } else {
        setGmbImportError(msg);
        toast.error(`Bewertungs-Import fehlgeschlagen: ${msg}`);
      }
      setGmbImporting(false);
    };

    try {
      // Kick off the background import (returns 202 immediately)
      await api.post("/google-integrations/reviews/import-now");

      // Poll status every 3 s (EventSource can't send Authorization headers)
      const pollInterval = setInterval(async () => {
        try {
          const statusRes = await api.get("/google-integrations/reviews/import-status");
          const { status, result, error } = statusRes.data ?? {};

          if (status === "done") {
            clearInterval(pollInterval);
            finishImport(result?.importedCount ?? result?.totalReviews ?? 0);
          } else if (status === "error") {
            clearInterval(pollInterval);
            failImport(error ?? "Import fehlgeschlagen");
          }
          // status === 'running' | 'idle' → keep polling
        } catch {
          // Network hiccup — keep polling until slowTimeout fires
        }
      }, 3_000);

    } catch (e: any) {
      const msg: string =
        e?.response?.data?.message ||
        e?.response?.data?.error ||
        (typeof e?.response?.data === "string" ? e.response.data : null) ||
        e?.message ||
        "Import fehlgeschlagen";
      console.error("[handleImportReviews] error:", e?.response?.status, e?.response?.data);
      failImport(msg);
    }
  };

  const handleFetchGoogleCalendars = async () => {
    setGoogleCalendarsLoading(true);
    try {
      const res = await api.get("/google-integrations/calendar/list");
      setGoogleCalendars(res?.data?.calendars || []);
    } catch (e: any) {
      toast.error(e?.response?.data?.message || "Kalender konnten nicht geladen werden");
      setGoogleCalendars([]);
    } finally {
      setGoogleCalendarsLoading(false);
    }
  };

  const handleSelectGoogleCalendar = async (calendarId: string) => {
    setGoogleCalendarSelecting(calendarId);
    setGoogleCalendarMessage(null);
    try {
      await api.post("/google-integrations/calendar/select", { calendar_id: calendarId });
      setGoogleCalendarMessage({ type: "success", message: "Kalender erfolgreich verbunden" });
      await loadGoogleStatus();
      setGoogleStepStatus((prev) => ({ ...prev, 4: true }));
    } catch (e: any) {
      setGoogleCalendarMessage({
        type: "error",
        message: e?.response?.data?.message || "Kalender konnte nicht ausgewählt werden",
      });
    } finally {
      setGoogleCalendarSelecting(null);
    }
  };

  /** Opens the onboarding modal, optionally resetting all step state. */
  const openOnboarding = (resetState = false) => {
    if (resetState) {
      sessionStorage.removeItem("google_onboarding_state");
      setGoogleStep(1);
      setGoogleStepStatus({ 1: false, 2: false, 3: false, 4: false, 5: false });
      setGmbLinkedLocation(null);
      setGmbLocations([]);
      setGmbLocationsFetched(false);
    } else {
      const savedRaw = sessionStorage.getItem("google_onboarding_state");
      if (savedRaw) {
        try {
          const saved = JSON.parse(savedRaw);
          setGoogleStep(saved.step ?? 1);
          setGoogleStepStatus(
            saved.stepStatus ?? { 1: false, 2: false, 3: false, 4: false, 5: false },
          );
          if (saved.linkedLocation) setGmbLinkedLocation(saved.linkedLocation);
        } catch {
          setGoogleStep(1);
          setGoogleStepStatus({ 1: false, 2: false, 3: false, 4: false, 5: false });
        }
      } else {
        setGoogleStep(1);
        setGoogleStepStatus({ 1: false, 2: false, 3: false, 4: false, 5: false });
      }
    }
    setShowGoogleOnboarding(true);
  };

  // Load status on mount / role change
  useEffect(() => {
    loadGoogleStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canUseGoogleIntegrations]);

  // Auto-fetch calendars when reaching step 4
  useEffect(() => {
    if (googleStep === 4 && showGoogleOnboarding && !googleCalendarsLoading && googleCalendars.length === 0) {
      handleFetchGoogleCalendars();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [googleStep, showGoogleOnboarding]);

  // Auto-fetch review stats when reaching step 3
  useEffect(() => {
    if (googleStep === 3 && showGoogleOnboarding && !gmbReviewStats && !gmbReviewsLoading) {
      handleFetchReviewStats();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [googleStep, showGoogleOnboarding]);

  // Persist onboarding progress to sessionStorage
  useEffect(() => {
    const hasProgress = googleStep > 1 || Object.values(googleStepStatus).some(Boolean);
    if (!hasProgress) return;
    const saved = { step: googleStep, stepStatus: googleStepStatus, linkedLocation: gmbLinkedLocation };
    sessionStorage.setItem("google_onboarding_state", JSON.stringify(saved));
  }, [googleStep, googleStepStatus, gmbLinkedLocation]);

  // After returning from Google OAuth, re-open modal and restore saved progress
  useEffect(() => {
    if (!googleStatus) return;
    const pending = sessionStorage.getItem("google_onboarding_in_progress");
    if (pending && googleStatus.connected) {
      sessionStorage.removeItem("google_onboarding_in_progress");
      const savedRaw = sessionStorage.getItem("google_onboarding_state");
      if (savedRaw) {
        try {
          const saved = JSON.parse(savedRaw);
          setGoogleStepStatus({ ...saved.stepStatus, 1: true });
          setGoogleStep(saved.step ?? 1);
          if (saved.linkedLocation) setGmbLinkedLocation(saved.linkedLocation);
        } catch {
          setGoogleStepStatus((prev) => ({ ...prev, 1: true }));
          setGoogleStep(1);
        }
      } else {
        setGoogleStepStatus((prev) => ({ ...prev, 1: true }));
        setGoogleStep(1);
      }
      setShowGoogleOnboarding(true);
    }
  }, [googleStatus]);

  return {
    googleStatus,
    isConnectingGoogle,
    showGoogleOnboarding,
    setShowGoogleOnboarding,
    googleStep,
    setGoogleStep,
    googleStepStatus,
    setGoogleStepStatus,
    googleStepResult,
    setGoogleStepResult,
    googleOnboardingLoading,
    gmbLocations,
    setGmbLocations,
    gmbLocationsLoading,
    gmbLocationsFetched,
    setGmbLocationsFetched,
    gmbLinkingName,
    gmbAccountName,
    gmbLinkedLocation,
    setGmbLinkedLocation,
    gmbReviewStats,
    gmbReviewsLoading,
    gmbReviewPreview,
    gmbImportedTotal,
    gmbImporting,
    gmbImportProgress,
    gmbImportError,
    setGmbImportError,
    googleCalendars,
    googleCalendarsLoading,
    googleCalendarSelecting,
    googleCalendarMessage,
    loadGoogleStatus,
    handleConnectGoogle,
    handleDisconnectGoogle,
    handleGoogleStep1,
    handleFetchGmbLocations,
    handleLinkGmbOffice,
    handleFetchReviewStats,
    handleImportReviews,
    handleFetchGoogleCalendars,
    handleSelectGoogleCalendar,
    openOnboarding,
  };
}
