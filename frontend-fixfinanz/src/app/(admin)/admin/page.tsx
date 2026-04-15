"use client";

import Link from "next/link";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Loader2,
  Mail,
  Phone,
  Plus,
  Star,
} from "lucide-react";
import { useDispatch, useSelector } from "react-redux";

import Loader from "@/components/shared/Loader/Loader";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import ratingsApi from "@/hooks/reviewApi";
import {
  fetchAdvisorProfile,
  fetchAdvisorSocialProfile,
  fetchAdvisorStats,
} from "@/redux/slices/advisorsSlice";
import { fetchCategories } from "@/redux/slices/categoriesSlice";
import api from "@/redux/api/axiosConfig";
import { fetchCustomerCount } from "@/redux/slices/customersSlice";
import {
  fetchPipelinesWithCustomerCount,
  fetchUsersByConsultant,
} from "@/redux/slices/usersSlice";
import { createPipeline } from "@/redux/slices/pipelineSlice";
import { fetchProfileData } from "@/redux/slices/profileSlice";
import { RootState, AppDispatch } from "@/redux/store";

const Dashboard = () => {
  const { user } = useSelector((state: RootState) => state.auth);
  const {
    advisorStats,
    isLoading: advisorStatsLoading,
    currentAdvisor,
    currentAdvisorSocialProfile,
  } = useSelector((state: RootState) => state.advisors);

  const isAdvisorRole = Boolean(
    String(user?.role || "").toLowerCase().includes("advisor"),
  );
  const isAdminRole = Boolean(
    String(user?.role || "").toLowerCase().includes("admin"),
  );

  // Newest leads widget (Meine Anfragen) is backed by pipeline/customer data.
  // Admins should be able to see it as well (for pipelines/leads assigned to them).
  const canViewNewestLeadsWidget = isAdvisorRole || isAdminRole;

  const { categories, isLoading: categoriesLoading } = useSelector(
    (state: RootState) => state.categories,
  );
  const { data: profileData } = useSelector((state: RootState) => state.profile);
  const { customerCount, isLoading: customerCountLoading } = useSelector(
    (state: RootState) => state.customers
  );
  const { pipelinesWithCustomerCount, pipelinesLoading, pipelinesError } =
    useSelector((state: RootState) => state.users);
  const dispatch = useDispatch<AppDispatch>();

  const [dashboardAvgRating, setDashboardAvgRating] = useState<number | null>(
    null,
  );
  const [dashboardTotalReviews, setDashboardTotalReviews] = useState<number | null>(
    null,
  );

  const [publicServiceCategoryName, setPublicServiceCategoryName] = useState<
    string | null
  >(null);

  // Pipelines + newest leads (Meine Anfragen)
  const pipelinesDropdownRef = useRef<HTMLDivElement>(null);
  const [isPipelinesOpen, setIsPipelinesOpen] = useState(false);
  const [selectedPipelineId, setSelectedPipelineId] = useState<string | null>(null);
  const [showCreatePipeline, setShowCreatePipeline] = useState(false);
  const [newPipelineName, setNewPipelineName] = useState("");
  const [isCreatingPipeline, setIsCreatingPipeline] = useState(false);

  const [pipelineLeadRows, setPipelineLeadRows] = useState<any[]>([]);
  const [pipelineLeadsLoading, setPipelineLeadsLoading] = useState(false);
  const [pipelineLeadsError, setPipelineLeadsError] = useState<string | null>(null);

  // Email verification states
  const [isEmailVerified, setIsEmailVerified] = React.useState<boolean>(true);
  const [showEmailBanner, setShowEmailBanner] = React.useState<boolean>(false);


  // Load advisor profile once for stats and other dashboard data
  useEffect(() => {
    const fetchData = async () => {
      try {
        await dispatch(fetchAdvisorProfile()).unwrap();
      } catch (error) {
        console.error("Error fetching advisor profile:", error);
      }
    };

    fetchData();
  }, [dispatch, user?.role]);

  // Fetch social media profile (needed for profile optimization checklist)
  useEffect(() => {
    const isAdvisorRole = Boolean(String(user?.role || "").toLowerCase().includes("advisor"));
    if (!isAdvisorRole) return;
    dispatch(fetchAdvisorSocialProfile());
  }, [dispatch, user?.role]);

  // Fetch base profile data (avatar + website/social) so the sidebar/checklist reflects real backend data
  useEffect(() => {
    const isAdvisorRole = Boolean(String(user?.role || "").toLowerCase().includes("advisor"));
    if (!isAdvisorRole) return;
    dispatch(fetchProfileData());
  }, [dispatch, user?.role]);

  // Final fallback for service category label:
  // the public advisor profile already returns the category name (used on /experts).
  useEffect(() => {
    const isAdvisorRole = Boolean(String(user?.role || "").toLowerCase().includes("advisor"));
    if (!isAdvisorRole || !user?.id) return;

    let cancelled = false;

    (async () => {
      try {
        const res = await api.get(`/advisors/public/${user.id}?t=${Date.now()}`);
        const payload: any = res?.data;

        const name =
          payload?.categories?.name ??
          payload?.categories?.[0]?.name ??
          payload?.category?.name ??
          payload?.service_category?.name ??
          payload?.serviceCategory?.name ??
          null;

        if (cancelled) return;
        setPublicServiceCategoryName(normalizeName(name));
      } catch {
        if (cancelled) return;
        setPublicServiceCategoryName(null);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user?.id, user?.role]);

  useEffect(() => {
    const storedUser = localStorage.getItem("user");
    if (storedUser) {
      try {
        const parsedUser = JSON.parse(storedUser);
        const emailVerified = parsedUser.email_verified !== false;
        setIsEmailVerified(emailVerified);

        if (user?.role === "financial-advisor" && !emailVerified) {
          setShowEmailBanner(true);
        }
      } catch (error) {
        console.error("Error parsing user data from localStorage:", error);
        setIsEmailVerified(true);
      }
    }

    if (user?.isEmailVerified !== undefined) {
      const emailVerified = user.isEmailVerified;
      setIsEmailVerified(emailVerified);

      if (user?.role === "financial-advisor" && !emailVerified) {
        setShowEmailBanner(true);
      }
    }
  }, [user]);

  // Some roles don't have user.advisor populated in auth state.
  // Fallback to the advisor profile we load via fetchAdvisorProfile().
  const advisorIdForStats = user?.advisor?.id ?? currentAdvisor?.id ?? null;

  const normalizeId = (value: unknown): string | null => {
    // The backend sometimes returns IDs as numbers; normalize to string.
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
    if (typeof value !== "string") return null;
    const v = value.trim();
    if (!v) return null;
    const lowered = v.toLowerCase();
    if (lowered === "null" || lowered === "undefined") return null;
    return v;
  };

  const normalizeName = (value: unknown): string | null => {
    if (typeof value !== "string") return null;
    const v = value.trim();
    return v.length > 0 ? v : null;
  };

  const pickFirst = (value: unknown): any | null => {
    if (!value) return null;
    if (Array.isArray(value)) return value.length > 0 ? value[0] : null;
    if (typeof value === "object") return value as any;
    return null;
  };

  const advisorCategoryObj =
    pickFirst((currentAdvisor as any)?.service_category) ??
    pickFirst((currentAdvisor as any)?.serviceCategory) ??
    pickFirst((currentAdvisor as any)?.categories) ??
    pickFirst((currentAdvisor as any)?.category) ??
    null;

  const userAdvisorCategoryObj =
    pickFirst((user?.advisor as any)?.service_category) ??
    pickFirst((user?.advisor as any)?.serviceCategory) ??
    pickFirst((user?.advisor as any)?.categories) ??
    pickFirst((user?.advisor as any)?.category) ??
    null;

  // Service chip should represent the advisor's actual service category (insurance, property, etf...).
  // There are 2 different concepts in this codebase that may hold the selected "service":
  // - advisor.service_category_id (offer)
  // - user.category_id / profile.basic.category_id (registration / general category)
  // We try ALL real sources and pick the first one that can be resolved to a real name.
  const serviceCategoryCandidates = [
    normalizeId((currentAdvisor as any)?.service_category_id),
    normalizeId(advisorCategoryObj?.id),
    normalizeId((user?.advisor as any)?.service_category_id),
    normalizeId(userAdvisorCategoryObj?.id),
    normalizeId(profileData?.basic?.category_id),
    normalizeId((profileData as any)?.basic?.category?.id),
    normalizeId(user?.category_id),
  ].filter(Boolean) as string[];

  const primaryServiceCategoryId = serviceCategoryCandidates[0] ?? null;

  const serviceCategoryNameFromProfile =
    normalizeName(advisorCategoryObj?.name) ??
    normalizeName(userAdvisorCategoryObj?.name) ??
    null;

  // Rating tile source of truth:
  // - Advisors: /ratings/advisor/:id/dashboard (expects the USER id as advisorId)
  // - Admins: /admin/ratings (overall system ratings)
  useEffect(() => {
    if (!user?.id) return;

    let cancelled = false;

    const setFromStarsList = (starsList: number[]) => {
      const total = starsList.length;
      const avg =
        total > 0
          ? Number((starsList.reduce((a, b) => a + b, 0) / total).toFixed(2))
          : 0;

      setDashboardAvgRating(avg);
      setDashboardTotalReviews(total);
    };

    (async () => {
      try {
        if (isAdvisorRole) {
          const res = await ratingsApi.getDashbordAdvisorRatings(
            user.id,
            1,
            200,
            "newest",
          );

          if (cancelled) return;

          const reviews =
            (res?.reviews && Array.isArray(res.reviews) ? res.reviews : undefined) ??
            (res?.reviews?.reviews && Array.isArray(res.reviews.reviews)
              ? res.reviews.reviews
              : undefined) ??
            (res?.ratings && Array.isArray(res.ratings) ? res.ratings : undefined) ??
            (res?.data?.reviews && Array.isArray(res.data.reviews)
              ? res.data.reviews
              : undefined) ??
            [];

          const starsList = reviews
            .map((r: any) => Number(r?.stars))
            .filter((n: number) => Number.isFinite(n) && n > 0);

          const avgFromList =
            starsList.length > 0
              ? starsList.reduce((a: number, b: number) => a + b, 0) /
                starsList.length
              : null;

          const avgFromPayload =
            (Number.isFinite(Number(res?.average_rating))
              ? Number(res.average_rating)
              : null) ??
            (Number.isFinite(Number(res?.averageRating))
              ? Number(res.averageRating)
              : null) ??
            (Number.isFinite(Number(res?.avg_rating))
              ? Number(res.avg_rating)
              : null) ??
            null;

          // If the backend sends an average that disagrees with the actual returned reviews,
          // trust the reviews list. (This prevents cases where invitation placeholders skew avg.)
          const avg =
            avgFromList != null &&
            (avgFromPayload == null || Math.abs(avgFromPayload - avgFromList) > 0.05)
              ? avgFromList
              : avgFromPayload ?? avgFromList;

          const totalFromPayload =
            (Number.isFinite(Number(res?.total)) ? Number(res.total) : null) ??
            (Number.isFinite(Number(res?.total_reviews))
              ? Number(res.total_reviews)
              : null) ??
            (Number.isFinite(Number(res?.totalReviews))
              ? Number(res.totalReviews)
              : null) ??
            (Number.isFinite(Number(res?.pagination?.total))
              ? Number(res.pagination.total)
              : null) ??
            (Number.isFinite(Number(res?.data?.total))
              ? Number(res.data.total)
              : null) ??
            null;

          const total =
            Array.isArray(reviews) && reviews.length > 0
              ? reviews.length
              : totalFromPayload ?? 0;

          setDashboardAvgRating(
            avg != null && Number.isFinite(Number(avg))
              ? Number(Number(avg).toFixed(2))
              : 0,
          );
          setDashboardTotalReviews(total);
          return;
        }

        // Admin dashboard: avoid showing stale advisor averages.
        // Use the real ratings list to compute the overall average.
        if (isAdminRole) {
          const res = await api.get(`/admin/ratings?sort=newest&t=${Date.now()}`);
          const rows: any[] = Array.isArray(res?.data) ? res.data : [];

          const starsList = rows
            .filter((r: any) => !r?.is_deleted)
            // Don’t count placeholder rows / incomplete invitations in the average
            .filter((r: any) => r?.message != null)
            .map((r: any) => Number(r?.stars))
            .filter((n: number) => Number.isFinite(n) && n > 0);

          if (cancelled) return;
          setFromStarsList(starsList);
          return;
        }

        // Non-advisor non-admin: don't show potentially stale values
        if (cancelled) return;
        setDashboardAvgRating(null);
        setDashboardTotalReviews(null);
      } catch {
        // Advisor fallback: try the public list endpoint (no auth) so rating still updates
        // even if token is temporarily unavailable.
        if (!cancelled && isAdvisorRole && user?.id) {
          try {
            const fallback = await ratingsApi.getAdvisorRatings(user.id, 1, 200, "newest");
            const list: any[] = Array.isArray(fallback)
              ? fallback
              : (fallback?.reviews && Array.isArray(fallback.reviews)
                  ? fallback.reviews
                  : (fallback?.ratings && Array.isArray(fallback.ratings)
                      ? fallback.ratings
                      : []));

            const starsList = list
              .map((r: any) => Number(r?.stars))
              .filter((n: number) => Number.isFinite(n) && n > 0);

            if (cancelled) return;
            setFromStarsList(starsList);
            return;
          } catch {
            // ignore
          }
        }

        if (cancelled) return;
        setDashboardAvgRating(null);
        setDashboardTotalReviews(null);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user?.id, user?.role, isAdvisorRole, isAdminRole]);

  // Load pipelines for dashboard selector
  useEffect(() => {
    if (!canViewNewestLeadsWidget) return;
    dispatch(fetchPipelinesWithCustomerCount());
  }, [dispatch, canViewNewestLeadsWidget]);

  // Close pipelines popup on outside click
  useEffect(() => {
    if (!isPipelinesOpen) return;

    const onMouseDown = (event: MouseEvent) => {
      if (!pipelinesDropdownRef.current) return;
      if (!pipelinesDropdownRef.current.contains(event.target as Node)) {
        setIsPipelinesOpen(false);
        setShowCreatePipeline(false);
      }
    };

    document.addEventListener("mousedown", onMouseDown);
    return () => document.removeEventListener("mousedown", onMouseDown);
  }, [isPipelinesOpen]);

  const sortedPipelines = useMemo(() => {
    const list = Array.isArray(pipelinesWithCustomerCount)
      ? [...pipelinesWithCustomerCount]
      : [];

    return list.sort((a, b) => {
      const at = Date.parse((a as any)?.updated_at ?? (a as any)?.created_at ?? "") || 0;
      const bt = Date.parse((b as any)?.updated_at ?? (b as any)?.created_at ?? "") || 0;
      return bt - at;
    });
  }, [pipelinesWithCustomerCount]);

  // Default pipeline for dashboard
  // Prefer the pipeline with the most leads (customer_count) so the list shows data immediately.
  useEffect(() => {
    if (selectedPipelineId) return;
    if (sortedPipelines.length === 0) return;

    const best =
      sortedPipelines
        .slice()
        .sort(
          (a: any, b: any) =>
            Number(b?.customer_count ?? 0) - Number(a?.customer_count ?? 0),
        )
        .find((p: any) => Number(p?.customer_count ?? 0) > 0) ??
      sortedPipelines[0];

    // Normalize to string so lookup comparisons work even if API returns numbers.
    setSelectedPipelineId(best?.id != null ? String(best.id) : null);
  }, [selectedPipelineId, sortedPipelines]);

  // Fetch leads for selected pipeline.
  // Use the same normalized thunk used elsewhere (My Contacts) so we reliably
  // get results for pipelines with counts.
  useEffect(() => {
    if (!canViewNewestLeadsWidget || !user?.id || !selectedPipelineId) return;

    let cancelled = false;

    (async () => {
      setPipelineLeadsLoading(true);
      setPipelineLeadsError(null);
      try {
        const res = await dispatch(
          fetchUsersByConsultant({
            consultantId: String(user.id),
            pipeline_id: String(selectedPipelineId),
            page: 1,
            limit: 50,
          }),
        ).unwrap();

        if (cancelled) return;

        const rows: any[] = Array.isArray(res?.data) ? (res.data as any[]) : [];

        // De-dupe by user id when possible
        const seen = new Set<string>();
        const deduped: any[] = [];
        for (const r of rows) {
          const id = String(r?.user?.id ?? r?.users?.id ?? r?.users?.user_id ?? r?.id ?? "");
          const key = id && id !== "undefined" ? id : JSON.stringify(r);
          if (seen.has(key)) continue;
          seen.add(key);
          deduped.push(r);
        }

        setPipelineLeadRows(deduped);
      } catch (e: any) {
        console.error("Failed to load pipeline leads:", e);
        if (cancelled) return;
        setPipelineLeadRows([]);
        const message =
          (typeof e === "string" && e) ||
          e?.message ||
          e?.response?.data?.message ||
          e?.response?.data?.error ||
          "Failed to load leads";
        setPipelineLeadsError(String(message));
      } finally {
        if (cancelled) return;
        setPipelineLeadsLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [dispatch, canViewNewestLeadsWidget, selectedPipelineId, user?.id]);

  const selectedPipeline = useMemo(() => {
    if (!selectedPipelineId) return null;
    return (
      sortedPipelines.find((p) => String(p.id) === String(selectedPipelineId)) ??
      null
    );
  }, [selectedPipelineId, sortedPipelines]);

  const leadCards = useMemo(() => {
    const rows: any[] = Array.isArray(pipelineLeadRows) ? pipelineLeadRows : [];
    const blockedNameValues = new Set([
      "angestellt",
      "selbstständig",
      "selbststaendig",
      "arbeitslos",
      "student",
      "schüler",
      "schueler",
      "beamter",
      "rentner",
      "ja",
      "nein",
      "yes",
      "no",
    ]);

    const toText = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
    const safeToString = (v: unknown): string => {
      if (typeof v === "string") return v;
      if (typeof v === "number") return String(v);
      return "";
    };
    const normalizeRawName = (raw: unknown): string => {
      const s = safeToString(raw).trim();
      if (!s) return "";
      const lower = s.toLowerCase().replace(/[.\s_-]+/g, " ").trim();
      if (
        lower === "unknown" ||
        lower === "unbekannt" ||
        lower === "n/a" ||
        lower === "na" ||
        lower === "-" ||
        blockedNameValues.has(lower) ||
        /[@0-9]/.test(lower) ||
        lower.startsWith("http")
      ) {
        return "";
      }
      return s;
    };
    const parseAdditionalData = (data: unknown): Record<string, unknown> => {
      if (!data) return {};

      const flattenFieldData = (obj: any) => {
        if (!obj || typeof obj !== "object") return obj;
        const fieldArray = obj?.field_data;
        if (!Array.isArray(fieldArray)) return obj;

        const flat: Record<string, unknown> = {};
        for (const entry of fieldArray) {
          if (!entry || typeof entry !== "object") continue;
          const name = entry?.name as string | undefined;
          const values = entry?.values as unknown[] | undefined;
          if (!name) continue;
          const value = Array.isArray(values) && values.length > 0 ? values[0] : undefined;
          if (value !== undefined && value !== null && value !== "") {
            flat[name] = value;
          }
        }

        return { ...obj, ...flat };
      };

      try {
        if (typeof data === "object" && data !== null) {
          return flattenFieldData(data);
        }

        if (typeof data === "string") {
          try {
            const parsed = JSON.parse(data);
            if (typeof parsed === "object" && parsed !== null) {
              return flattenFieldData(parsed);
            }
          } catch {
            try {
              const unescaped = data.replace(/\\\\/g, "\\").replace(/\\"/g, "\"");
              const parsed = JSON.parse(unescaped);
              if (typeof parsed === "object" && parsed !== null) {
                return flattenFieldData(parsed);
              }
            } catch {
              return {};
            }
          }
        }

        return {};
      } catch {
        return {};
      }
    };
    const getFromAdditional = (additionalData: Record<string, unknown>, keys: string[]) => {
      for (const key of keys) {
        if (
          Object.prototype.hasOwnProperty.call(additionalData, key) &&
          additionalData[key] !== undefined &&
          additionalData[key] !== null &&
          additionalData[key] !== ""
        ) {
          return safeToString(additionalData[key]);
        }
      }
      return "";
    };
    const deriveLeadName = (row: any, u: any) => {
      const additionalData = parseAdditionalData(
        row?.customer?.additional_data ?? row?.additional_data ?? u?.additional_data,
      );

      const directFirst = normalizeRawName(u?.first_name ?? row?.first_name);
      const directLast = normalizeRawName(u?.last_name ?? row?.last_name);

      const adFirst = normalizeRawName(
        getFromAdditional(additionalData, [
          "first_name",
          "firstname",
          "First Name",
          "first-name",
          "vorname",
          "Vorname",
        ]),
      );
      const adLast = normalizeRawName(
        getFromAdditional(additionalData, [
          "last_name",
          "lastname",
          "Last Name",
          "last-name",
          "nachname",
          "Nachname",
        ]),
      );
      const full = normalizeRawName(
        getFromAdditional(additionalData, [
          "full_name",
          "fullname",
          "Full Name",
          "Full name",
          "full name",
          "full-name",
          "meta_campaign_name",
          "meta campaign name",
          "name",
          "Name",
        ]),
      );

      let firstFromFull = "";
      let lastFromFull = "";
      if (!adFirst && !adLast && full) {
        const parts = full.trim().split(/\s+/);
        if (parts.length === 1) {
          firstFromFull = normalizeRawName(parts[0]);
        } else if (parts.length > 1) {
          firstFromFull = normalizeRawName(parts[0]);
          lastFromFull = normalizeRawName(parts.slice(1).join(" "));
        }
      }

      return {
        firstName: (directFirst || adFirst || firstFromFull || "").trim(),
        lastName: (directLast || adLast || lastFromFull || "").trim(),
      };
    };

    const parseDateMs = (value: unknown): number => {
      if (!value) return 0;
      if (typeof value === "number" && Number.isFinite(value)) return value;
      if (value instanceof Date) return value.getTime();
      const s = typeof value === "string" ? value : String(value);
      const ms = Date.parse(s);
      return Number.isFinite(ms) ? ms : 0;
    };

    const getInitialsFrom = (firstName: string, lastName: string, email: string) => {
      const f = firstName.trim();
      const l = lastName.trim();
      const initials = `${f.charAt(0)}${l.charAt(0)}`.toUpperCase();
      if (initials.trim()) return initials;

      const mail = email.trim();
      if (mail) return mail.slice(0, 2).toUpperCase();
      return "??";
    };

    const extractStage = (row: any) => {
      if (row?.stage) return row.stage;

      const cs = row?.users?.customer_stage;
      const first = Array.isArray(cs) ? cs[0] : cs;
      const s = first?.stages;
      if (Array.isArray(s)) return s[0];
      return s ?? null;
    };

    const extractStageAssignmentCreatedAt = (row: any): unknown => {
      // Backend stage-based endpoints return stage_assignment.created_at.
      const direct = row?.stage_assignment?.created_at;
      if (direct) return direct;

      // Backend contacts-by-consultant returns customers with users.customer_stage[].created_at
      // If multiple stage entries exist, use the newest assignment timestamp.
      const cs = row?.users?.customer_stage;
      const arr = Array.isArray(cs) ? cs : cs ? [cs] : [];

      let best: unknown = null;
      let bestMs = 0;
      for (const item of arr) {
        const ms = parseDateMs(item?.created_at);
        if (ms > bestMs) {
          bestMs = ms;
          best = item?.created_at;
        }
      }

      return best;
    };

    const mapped = rows.map((row, idx) => {
      const u = row?.user ?? row?.users ?? row;
      const { firstName, lastName } = deriveLeadName(row, u);

      const email = toText(
        u?.lead_email ?? u?.email ?? row?.lead_email ?? row?.email,
      );
      const phone = toText(
        u?.lead_phone ?? u?.phone ?? row?.lead_phone ?? row?.phone,
      );

      // Newest leads first: prefer stage assignment time (pipeline entry), then customer/user created_at.
      const createdAtMs =
        parseDateMs(extractStageAssignmentCreatedAt(row)) ||
        parseDateMs(row?.customer?.created_at) ||
        parseDateMs(row?.created_at) ||
        parseDateMs(u?.created_at) ||
        0;

      const stage = extractStage(row);
      // Dashboard badge should show the LEAD STATUS (Terminiert / Follow up / etc.),
      // not the pipeline stage name (e.g. "Standard").
      const statusLabel =
        toText(row?.customer?.status ?? row?.status ?? stage?.name) || "No Status";
      const statusColor = toText(stage?.color) || null;

      const displayName = `${firstName} ${lastName}`.trim() || email || phone || "Lead";
      const initials = getInitialsFrom(firstName, lastName, email);

      const createdAtLabel = createdAtMs
        ? `${new Date(createdAtMs).toLocaleDateString("de-DE")} - ${new Date(createdAtMs).toLocaleTimeString("de-DE", {
            hour: "2-digit",
            minute: "2-digit",
          })} Uhr`
        : "—";

      return {
        key: String(row?.id ?? u?.id ?? idx),
        initials,
        displayName,
        email,
        phone,
        createdAtMs,
        createdAtLabel,
        statusLabel,
        statusColor,
      };
    });

    mapped.sort((a, b) => b.createdAtMs - a.createdAtMs);
    return mapped;
  }, [pipelineLeadRows]);

  const handleSelectPipeline = (pipelineId: string) => {
    setSelectedPipelineId(pipelineId != null ? String(pipelineId) : null);
    setIsPipelinesOpen(false);
    setShowCreatePipeline(false);
  };

  const handleCreatePipeline = async () => {
    const name = newPipelineName.trim();
    if (!name || isCreatingPipeline) return;

    setIsCreatingPipeline(true);
    try {
      const created: any = await dispatch(
        createPipeline({
          name,
          source: "manual",
          type: "manual",
        }),
      ).unwrap();

      // Refresh list and select the new pipeline
      dispatch(fetchPipelinesWithCustomerCount());

      const createdId = created?.id != null ? String(created.id) : null;
      if (createdId) setSelectedPipelineId(createdId);

      setNewPipelineName("");
      setShowCreatePipeline(false);
      setIsPipelinesOpen(false);
    } catch (error) {
      console.error("Failed to create pipeline:", error);
    } finally {
      setIsCreatingPipeline(false);
    }
  };

  const getStatusBadgeProps = (lead: {
    statusLabel: string;
    statusColor: string | null;
  }) => {
    const raw = String(lead.statusLabel || "").trim();
    const normalized = raw.toLowerCase();

    // Keep colors consistent with the pipeline table status column.
    if (normalized.includes("termin") || normalized.includes("scheduled")) {
      return { className: "!bg-[#157347] !text-white", style: undefined };
    }
    if (normalized.includes("nicht") || normalized.includes("not reached")) {
      return { className: "!bg-[#0D6EFD] !text-white", style: undefined };
    }
    if (normalized.includes("follow") || normalized.includes("tracked")) {
      return { className: "!bg-[#FFC107] !text-black", style: undefined };
    }
    if (normalized.includes("ungeeign") || normalized.includes("unsuitable")) {
      return { className: "!bg-[#DC3545] !text-white", style: undefined };
    }
    if (
      normalized.includes("no status") ||
      normalized.includes("kein") ||
      normalized.includes("none")
    ) {
      return { className: "!bg-[#6B7280] !text-white", style: undefined };
    }

    return { className: "!bg-gray-500 !text-white", style: undefined };
  };

  const shouldFetchData = useMemo(
    () => ({
      category: isAdvisorRole,
      advisorStats: Boolean(advisorIdForStats),
      customerCount: Boolean(user?.id),
    }),
    [isAdvisorRole, advisorIdForStats, user?.id]
  );

  useEffect(() => {
    const fetchData = async () => {
      const fetchPromises = [];

      if (shouldFetchData.category) {
        if (categories.length === 0) {
          fetchPromises.push(dispatch(fetchCategories()));
        }
      }

      if (shouldFetchData.advisorStats && advisorIdForStats) {
        fetchPromises.push(dispatch(fetchAdvisorStats({ id: advisorIdForStats })));
      }

      if (shouldFetchData.customerCount && user?.id) {
        fetchPromises.push(
          dispatch(fetchCustomerCount({ consultantId: user.id }))
        );
      }

      await Promise.all(fetchPromises);
    };

    fetchData();
  }, [
    dispatch,
    shouldFetchData,
    primaryServiceCategoryId,
    advisorIdForStats,
    user?.id,
    categories.length,
    isAdvisorRole,
  ]);

  const pickPositiveNumber = (...values: unknown[]) => {
    for (const v of values) {
      const n = Number(v);
      if (Number.isFinite(n) && n > 0) return n;
    }
    return 0;
  };

  // Avoid UI "flashing" from correct values to 0 when a later API response
  // returns 0/empty (e.g. stats endpoint not providing total_views yet).
  // IMPORTANT:
  // - When we successfully load the dashboard rating (dashboardAvgRating/dashboardTotalReviews),
  //   ALWAYS use it, even if it is 0.
  // - Only fall back to advisorStats/currentAdvisor when the dashboard call failed (null).
  const averageRating =
    dashboardAvgRating != null && Number.isFinite(Number(dashboardAvgRating))
      ? Number(dashboardAvgRating)
      : isAdvisorRole
        ? pickPositiveNumber(
            advisorStats?.average_rating,
            // some backend responses might include this field on the advisor profile
            (currentAdvisor as any)?.average_rating,
            user?.advisor?.average_rating,
          )
        : 0;

  const roundedRating = Math.round(averageRating);

  const totalReviews =
    dashboardTotalReviews != null && Number.isFinite(Number(dashboardTotalReviews))
      ? Number(dashboardTotalReviews)
      : isAdvisorRole
        ? pickPositiveNumber(
            advisorStats?.total_reviews,
            (currentAdvisor as any)?.total_reviews,
          )
        : 0;

  const totalViews = pickPositiveNumber(
    advisorStats?.total_views,
    (currentAdvisor as any)?.total_views,
    user?.advisor?.total_views,
  );

  const getAdvisorRoleLabel = () => {
    switch (user?.role) {
      case "agency-financial-advisor":
        return "Agency Advisor";
      case "premium-financial-advisor":
        return "Premium Advisor";
      case "free-financial-advisor":
        return "Free Advisor";
      case "financial-advisor":
        return "Advisor";
      default:
        return user?.role ?? "";
    }
  };

  const normalizeAvatarUrl = (value: unknown): string | undefined => {
    if (typeof value !== "string") return undefined;
    const v = value.trim();
    if (!v) return undefined;

    const lower = v.toLowerCase();
    // Filter out known placeholder/invalid values that should NOT count as a real profile picture.
    if (
      lower === "example.com" ||
      lower === "profile picture" ||
      lower === "null" ||
      lower === "undefined"
    ) {
      return undefined;
    }

    // Backend sometimes sends a default avatar asset as the avatar_url.
    // We want to treat that as "no uploaded image" so we can render our own fallback
    // that doesn't have a white background/frame.
    if (lower.includes("default-avatar")) return undefined;

    return v;
  };

  const avatarUrl =
    normalizeAvatarUrl(user?.avatar_url) ??
    normalizeAvatarUrl(profileData?.avatar_url);

  const hasProfilePicture = Boolean(avatarUrl);

  const hasWebsiteLink = Boolean(
    [
      (currentAdvisor as any)?.website,
      profileData?.social?.website,
      profileData?.business?.website,
    ].some((v) => Boolean(v && String(v).trim())),
  );

  const hasSocialLinks = Boolean(
    (
      currentAdvisorSocialProfile &&
      [
        currentAdvisorSocialProfile.facebook_url,
        currentAdvisorSocialProfile.instagram_url,
        currentAdvisorSocialProfile.linkedin_url,
        currentAdvisorSocialProfile.tiktok_url,
        currentAdvisorSocialProfile.twitter_url,
      ].some((v) => Boolean(v && v.trim()))
    ) ||
      (profileData?.social &&
        [
          profileData.social.facebook_url,
          profileData.social.instagram_url,
          profileData.social.linkedin_url,
          profileData.social.tiktok_url,
          profileData.social.twitter_url,
        ].some((v) => Boolean(v && String(v).trim()))),
  );

  // Spec: this task is completed once the advisor received 5 real reviews.
  const hasFiveRatings = totalReviews >= 5;

  const profileOptimizationTasks = [
    { id: "avatar", label: "Profilbild hochgeladen", done: hasProfilePicture },
    { id: "ratings", label: "Bewertungen erhalten", done: hasFiveRatings },
    { id: "website", label: "Website hinterlegen", done: hasWebsiteLink },
    { id: "social", label: "Profil Links verknüpfen", done: hasSocialLinks },
  ];

  const completedTaskCount = profileOptimizationTasks.filter((t) => t.done).length;
  const profileOptimizationPercent = Math.round(
    (completedTaskCount / profileOptimizationTasks.length) * 100,
  );

  const resolveCategoryNameById = (id: string | null): string => {
    if (!id) return "";
    const key = String(id);

    const foundById = categories.find((cat) => String(cat.id) === key);
    if (foundById) return foundById.name;

    // Defensive: some backends might send the name instead of the UUID.
    const foundByName = categories.find(
      (cat) => cat.name.toLowerCase() === key.toLowerCase(),
    );
    if (foundByName) return foundByName.name;

    return "";
  };

  const serviceChipLabel = (() => {
    // Best source of truth: backend already returns the selected category name
    if (serviceCategoryNameFromProfile) return serviceCategoryNameFromProfile;

    // Next: resolve from any known ID source
    for (const candidateId of serviceCategoryCandidates) {
      const resolved = resolveCategoryNameById(candidateId);
      if (resolved) return resolved;
    }

    // Final fallback: public advisor profile category name
    if (publicServiceCategoryName) return publicServiceCategoryName;

    // If we have *some* id but can't resolve the name, show loading/unknown (NOT service_title)
    if (serviceCategoryCandidates.length > 0) {
      return categoriesLoading ? "Loading..." : "(Unbekannt)";
    }

    return "Service category";
  })();

  // const handleContractModalClose = () => {
  //   setShowContractModal(false);
  //   toast.info("You can accept the contract later from your profile settings.");
  // };

  if (advisorStatsLoading || customerCountLoading) {
    return (
      <div className="flex justify-center items-center min-h-[400px]">
        <Loader />
      </div>
    );
  }

  return (
    <>
      {/* Dashboard Content */}
      <div className="p-6 sm:p-8">
        {/* Email Verification Banner */}
        {showEmailBanner && (
          <div className="mb-6 bg-[#fff3cd] border-2 border-[#ffc107] p-4 rounded-lg shadow-sm relative">
            <button
              onClick={() => setShowEmailBanner(false)}
              className="absolute bg-transparent p-0 border-0 top-2 right-2 text-gray-500 hover:text-gray-700 text-[30px] font-normal"
              aria-label="Close"
            >
              ×
            </button>
            <div className="flex items-start">
              <div className="flex-shrink-0">
                <div className="w-5 h-5 text-yellow-600 mt-0.5">⚠️</div>
              </div>
              <div className="ml-3 flex-1">
                <h3 className="text-lg font-semibold text-yellow-800">
                  E-Mail Bestätigung erforderlich!
                  <span className="text-sm text-yellow-700 font-normal ml-1">
                    Bitte bestätige deine E-Mail, um auf alle Funktionen
                    zugreifen zu:
                  </span>
                </h3>
                <ul className="text-sm text-yellow-700 space-y-1 mb-4">
                  <li>• Kalender</li>
                  <li>• Vertrag</li>
                  <li>• E-Mail-Vorlagen / E-Mail-Marketing</li>
                  <li>• Pipeline</li>
                  <li>• Facebook-Verbindung / Leads-Verbindung</li>
                  <li>• Bewertungen</li>
                </ul>
                <div className="flex justify-end items-center">
                  <Link
                    href="/unverified-user"
                    className="bg-[#03254c] hover:bg-secondary duration-300 text-white py-2 px-3 rounded-lg text-base font-roboto font-normal text-center"
                  >
                    Jetzt verifizieren
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 xl:grid-cols-[1fr_360px] gap-6 items-start">
          {/* LEFT: tiles + main content */}
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {/* Ratings */}
              <Card className="border shadow-md hover:shadow-xl transition-all duration-300 flex flex-col h-full bg-gradient-to-br from-white to-gray-50 hover:scale-[1.02]">
                <CardHeader className="pb-2">
                  <CardTitle className="text-[18px] font-semibold">
                    {isAdvisorRole ? "Meine Bewertungen" : "Bewertungen"}
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-1 space-y-4 flex-1">
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-0.5">
                      {Array.from({ length: 5 }).map((_, idx) => (
                        <Star
                          key={idx}
                          className={cn(
                            "h-4 w-4",
                            idx < roundedRating
                              ? "text-yellow-400 fill-yellow-400"
                              : "text-muted-foreground",
                          )}
                        />
                      ))}
                    </div>
                    <div className="text-[22px] font-semibold tabular-nums">
                      {averageRating.toFixed(1)}
                    </div>
                  </div>
                </CardContent>
                <CardFooter className="justify-center pt-0 mt-auto">
                  <Button
                    asChild
                    className="!bg-[#28a745] hover:!bg-[#218838] !text-white px-6"
                  >
                    <Link href="/admin/ratings">Bewertungen ansehen</Link>
                  </Button>
                </CardFooter>
              </Card>

              {/* Contacts */}
              <Card className="border shadow-md hover:shadow-xl transition-all duration-300 flex flex-col h-full bg-gradient-to-br from-white to-gray-50 hover:scale-[1.02]">
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between gap-3">
                    <CardTitle className="text-[18px] font-semibold">
                      Kontakte &amp; Anfragen
                    </CardTitle>
                    <div className="text-[18px] font-semibold tabular-nums">
                      {customerCount ?? 0}
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="pt-1 flex-1" />
                <CardFooter className="justify-center pt-0 mt-auto">
                  <Button
                    asChild
                    className="!bg-[#28a745] hover:!bg-[#218838] !text-white px-6"
                  >
                    <Link href="/admin/my-contacts">Kontakte ansehen</Link>
                  </Button>
                </CardFooter>
              </Card>

              {/* Visitors */}
              <Card className="border shadow-md hover:shadow-xl transition-all duration-300 flex flex-col h-full bg-gradient-to-br from-white to-gray-50 hover:scale-[1.02]">
                <CardHeader className="pb-2">
                  <CardTitle className="text-[18px] font-semibold">
                    Profilbesucher
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-1 flex-1 flex items-center">
                  <div className="text-[22px] font-semibold tabular-nums">
                    {totalViews}
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* 2nd line: Meine Anfragen + Pipelines selector + newest leads */}
            <div className="flex gap-6">
              <div className="w-full max-w-[560px]">
                <div className="mb-2 flex items-center justify-between pl-3 pr-10 sm:pr-12">
                  <CardTitle className="min-w-0 truncate text-[18px] sm:text-[20px] font-bold leading-8 text-slate-900">
                    Meine Anfragen
                  </CardTitle>

                  {/* Pipelines selector (popup) */}
                  <div className="relative shrink-0" ref={pipelinesDropdownRef}>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setIsPipelinesOpen((v) => !v)}
                      className="h-8 rounded-full border-slate-200 bg-white px-4 text-[12px] font-semibold text-slate-700 shadow-sm hover:bg-white"
                    >
                      <span className="max-w-[160px] truncate">
                        {selectedPipeline?.name ?? "Meine Pipelines"}
                      </span>
                      <ChevronDown className="ml-2 h-4 w-4 text-slate-500" />
                    </Button>

                    {isPipelinesOpen && (
                      <Card className="absolute left-0 z-50 mt-2 w-[min(360px,calc(100vw-2rem))] overflow-hidden border shadow-lg">
                        <CardHeader className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setIsPipelinesOpen(false)}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                              aria-label="Dropdown schließen"
                            >
                              <ChevronUp className="h-4 w-4" />
                            </button>
                            <CardTitle className="text-[14px] font-semibold">
                              Meine Pipelines
                            </CardTitle>
                          </div>
                        </CardHeader>
                        <CardContent className="px-0 pb-3 pt-0">
                          {pipelinesLoading ? (
                            <div className="flex items-center justify-center py-6 text-sm text-muted-foreground">
                              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                              Loading...
                            </div>
                          ) : pipelinesError ? (
                            <div className="px-3 py-4 text-sm text-red-600">
                              {pipelinesError}
                            </div>
                          ) : sortedPipelines.length === 0 ? (
                            <div className="px-3 py-4 text-sm text-muted-foreground">
                              Keine Pipelines verfügbar
                            </div>
                          ) : (
                            <div className="max-h-[260px] overflow-auto">
                              <div className="divide-y divide-slate-100">
                                {sortedPipelines.map((pipeline) => (
                                  <Button
                                    key={pipeline.id}
                                    type="button"
                                    variant="ghost"
                                    className={cn(
                                      "h-auto w-full justify-start gap-3 rounded-none px-4 py-3 text-left hover:bg-slate-50",
                                      selectedPipelineId === pipeline.id && "bg-slate-50",
                                    )}
                                    onClick={() => handleSelectPipeline(pipeline.id)}
                                  >
                                    <span
                                      className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-slate-900/80"
                                      aria-hidden="true"
                                    />

                                    <span className="min-w-0 flex-1">
                                      <span className="block truncate text-sm font-semibold text-slate-900">
                                        {pipeline.name}
                                      </span>
                                      <span className="mt-0.5 block text-xs text-slate-500">
                                        Kontakte:{" "}
                                        <span className="tabular-nums">
                                          {pipeline.customer_count ?? 0}
                                        </span>
                                      </span>
                                    </span>
                                  </Button>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Actions */}
                          <div className="mt-2 space-y-2 border-t px-2 pt-3">
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              onClick={() => setShowCreatePipeline((v) => !v)}
                              className="w-full justify-start !bg-transparent hover:!bg-transparent !text-slate-700"
                            >
                              <Plus className="mr-2 h-4 w-4" />
                              Neue Pipeline erstellen
                            </Button>

                            {showCreatePipeline && (
                              <div className="space-y-2">
                                <Input
                                  value={newPipelineName}
                                  onChange={(e) => setNewPipelineName(e.target.value)}
                                  placeholder="Pipeline Name"
                                />
                                <Button
                                  type="button"
                                  size="sm"
                                  className="w-full"
                                  onClick={handleCreatePipeline}
                                  disabled={!newPipelineName.trim() || isCreatingPipeline}
                                >
                                  {isCreatingPipeline ? (
                                    <>
                                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                      Erstellen...
                                    </>
                                  ) : (
                                    "Erstellen"
                                  )}
                                </Button>
                              </div>
                            )}

                            <Button
                              asChild
                              variant="secondary"
                              size="sm"
                              className="w-full justify-start !bg-transparent hover:!bg-transparent !text-slate-700"
                            >
                              <Link href="/admin/overview">
                                <ExternalLink className="mr-2 h-4 w-4" />
                                Alle Pipelines anzeigen
                              </Link>
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    )}
                  </div>
                </div>

                {/* Newest leads first */}
                <div className="p-0">
                  {pipelineLeadsLoading ? (
                    <div className="flex items-center justify-center py-10 text-sm text-muted-foreground">
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Anfragen werden geladen...
                    </div>
                  ) : pipelineLeadsError ? (
                    <div className="py-10 text-center text-sm text-red-600">
                      {pipelineLeadsError}
                    </div>
                  ) : leadCards.length === 0 ? (
                    <div className="py-10 text-center text-sm text-muted-foreground">
                      Keine Anfragen verfügbar
                    </div>
                  ) : (
                    <div className="space-y-3 pt-2 pb-2 pl-3 pr-2">
                      {leadCards.slice(0, 5).map((lead) => {
                        const badgeProps = getStatusBadgeProps(lead);

                        return (
                          <Card
                            key={lead.key}
                            className="rounded-xl border border-slate-200 bg-white shadow-sm"
                          >
                            <CardContent className="px-4 pb-4 pt-5 sm:px-5 sm:pt-6 sm:pb-5">
                              <div className="flex items-center gap-4">
                                <Avatar className="h-11 w-11">
                                  <AvatarFallback className="!bg-[#E5E7EB] !text-slate-700 text-sm font-bold">
                                    {lead.initials}
                                  </AvatarFallback>
                                </Avatar>

                                <div className="min-w-0 flex-1">
                                  <div className="flex items-start justify-between gap-4">
                                    <div className="min-w-0">
                                      <div className="truncate text-sm font-semibold text-slate-900">
                                        {lead.displayName}
                                      </div>

                                      <div className="mt-1 space-y-1 text-xs">
                                        <div className="flex items-center gap-2 text-slate-500">
                                          <Mail className="h-3.5 w-3.5 shrink-0" />
                                          <span className="truncate">
                                            {lead.email || "—"}
                                          </span>
                                        </div>
                                        <div className="flex items-center gap-2 text-slate-500">
                                          <Phone className="h-3.5 w-3.5 shrink-0" />
                                          <span className="truncate">
                                            {lead.phone || "—"}
                                          </span>
                                        </div>
                                        <div className="text-[11px] text-slate-400">
                                          <span className="font-semibold text-slate-500">Erstellt:</span>{" "}
                                          {lead.createdAtLabel}
                                        </div>
                                      </div>
                                    </div>

                                    <Badge
                                      className={cn(
                                        "self-center shrink-0 rounded-full border-transparent px-3 py-1 text-[11px] font-semibold",
                                        badgeProps.className,
                                      )}
                                      style={badgeProps.style as any}
                                    >
                                      {lead.statusLabel}
                                    </Badge>
                                  </div>
                                </div>
                              </div>
                            </CardContent>
                          </Card>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* keep remaining area empty like in design */}
              <div className="hidden lg:block flex-1" />
            </div>
          </div>

          {/* RIGHT: advisor sidebar */}
          <div className="xl:sticky xl:top-6">
            <Card className="border shadow-md hover:shadow-xl transition-all duration-300 relative overflow-visible bg-gradient-to-br from-white to-gray-50">
              {/* Role badge (top-left) */}
              {user?.role && (
                <Badge
                  className="absolute left-4 top-4 z-20 rounded-full border-transparent !bg-[#15BFAE] px-4 py-1.5 text-[12px] font-semibold leading-none !text-white shadow-sm ring-1 ring-black/5 hover:!bg-[#15BFAE]"
                >
                  {getAdvisorRoleLabel()}
                </Badge>
              )}

              <CardContent className="p-6 pt-14 space-y-6">
                {/* Profile image (transparent PNG style) */}
                <div className="flex flex-col items-center text-center">
                  {hasProfilePicture ? (
                    <div className="relative overflow-hidden rounded-[22px] shadow-[0_14px_40px_rgba(2,6,23,0.12)] h-[186px] w-[186px] sm:h-[206px] sm:w-[206px]">
                      <img
                        src={avatarUrl as string}
                        alt="Profile"
                        loading="lazy"
                        className="h-full w-full object-cover select-none"
                        draggable={false}
                        onError={(e) => {
                          e.currentTarget.src = "/images/default-avatar.svg";
                        }}
                      />
                    </div>
                  ) : (
                    <div className="relative overflow-hidden rounded-[22px] shadow-[0_14px_40px_rgba(2,6,23,0.12)] h-[186px] w-[186px] sm:h-[206px] sm:w-[206px]">
                      <img
                        src="/images/default-avatar.svg"
                        alt="Default profile"
                        loading="lazy"
                        className="h-full w-full object-contain select-none"
                        draggable={false}
                      />
                    </div>
                  )}

                  {/* Service category */}
                  <div className="mt-4 flex items-center justify-center">
                    <Badge
                      className="rounded-full border-transparent !bg-[#E8F1FF] px-5 py-1.5 text-[13px] font-semibold !text-[#3C6CD6] shadow-sm hover:!bg-[#E8F1FF]"
                    >
                      {serviceChipLabel}
                    </Badge>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="text-lg font-semibold">Profil optimieren:</div>
                    <div className="text-sm font-medium tabular-nums">
                      {profileOptimizationPercent}%
                    </div>
                  </div>

                  <Progress value={profileOptimizationPercent} className="h-2" />

                  <div className="space-y-3 pt-2">
                    {profileOptimizationTasks.map((task) => (
                      <div key={task.id} className="flex items-center gap-3 text-sm">
                        {task.done ? (
                          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#198754]">
                            <Check className="h-3.5 w-3.5 text-white" strokeWidth={3} />
                          </span>
                        ) : (
                          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border-[3px] border-[#FFC107] bg-white" />
                        )}
                        <span className="text-slate-700">{task.label}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <Button
                  asChild
                  variant="secondary"
                  className="w-full !bg-[#E6E6E6] hover:!bg-[#DADADA] !text-[#555555]"
                >
                  <Link href="/admin/manage-profile">Edit Profile</Link>
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </>
  );
};

export default Dashboard;
