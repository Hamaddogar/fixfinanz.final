'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  X,
} from 'lucide-react';
import { FaFacebookF, FaInstagram } from 'react-icons/fa';

import { Button } from '@/components/ui/button';

interface DemoCampaign {
  id: string;
  name: string;
  type: string;
  ad_image: string | null;
  // Legacy field
  number_of_leads: number;
  // New budget-based field
  daily_budget?: number;
  actual_lead_count?: number;
  cost_per_lead: number;
  period: string;
  created_at: string;
  advisor_id?: string | null;
  advisor?: {
    name: string;
    email: string;
    avatar_url?: string;
  };
}

interface CampaignPreviewModalProps {
  campaigns: DemoCampaign[];
  onClose: () => void;
}

type RangeTemplateKey =
  | 'full'
  | 'today'
  | 'yesterday'
  | 'today_yesterday'
  | 'last_7'
  | 'last_14'
  | 'last_28'
  | 'last_30'
  | 'this_week'
  | 'last_week'
  | 'this_month'
  | 'last_month'
  | 'custom';

type DateRangeState = {
  template: RangeTemplateKey;
  start: Date;
  end: Date;
};

type PlatformFlags = { fb: boolean; ig: boolean };

const MS_PER_DAY = 24 * 60 * 60 * 1000;

// Must match backend safety cap to avoid showing huge numbers that will never load.
const MAX_DEMO_LEADS_PER_RANGE = 1000;

const pad2 = (n: number) => String(n).padStart(2, '0');

const toYmdUtc = (d: Date) => {
  const y = d.getUTCFullYear();
  const m = pad2(d.getUTCMonth() + 1);
  const day = pad2(d.getUTCDate());
  return `${y}-${m}-${day}`;
};

const formatDateDe = (d: Date) => {
  return d.toLocaleDateString('de-DE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  });
};

const formatDateDeShortYear = (d: Date) => {
  return d.toLocaleDateString('de-DE', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    timeZone: 'UTC',
  });
};

const startOfDayUtc = (d: Date) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 0, 0, 0, 0));
const endOfDayUtc = (d: Date) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 23, 59, 59, 999));

const daysInclusiveUtc = (start: Date, end: Date) => {
  const s = startOfDayUtc(start).getTime();
  const e = startOfDayUtc(end).getTime();
  const diff = Math.floor((Math.max(s, e) - Math.min(s, e)) / MS_PER_DAY) + 1;
  return Math.max(1, diff);
};

const getDefaultRangeForPeriodMonths = (periodInMonths: number) => {
  const months = Math.max(1, periodInMonths || 1);
  const now = new Date();
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0, 23, 59, 59, 999));
  const start = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - (months - 1), 1, 0, 0, 0, 0));
  return { start, end };
};

const computeBudgetTotals = (args: { dailyBudget: number; cpl: number; start: Date; end: Date }) => {
  const days = daysInclusiveUtc(args.start, args.end);
  const totalCost = days * (Number.isFinite(args.dailyBudget) ? args.dailyBudget : 0);
  const rawLeads = args.cpl > 0 ? Math.max(0, Math.round(totalCost / args.cpl)) : 0;
  const leads = Math.min(MAX_DEMO_LEADS_PER_RANGE, rawLeads);
  return { days, totalCost, leads };
};

const addDaysUtc = (d: Date, days: number) => {
  const nd = new Date(d.getTime());
  nd.setUTCDate(nd.getUTCDate() + days);
  return nd;
};

const getMondayUtc = (d: Date) => {
  const day = d.getUTCDay(); // 0 Sun, 1 Mon
  const diff = (day === 0 ? -6 : 1 - day);
  return startOfDayUtc(addDaysUtc(d, diff));
};

const getTemplateLabel = (t: RangeTemplateKey) => {
  switch (t) {
    case 'full':
      return 'Maximum';
    case 'today':
      return 'Heute';
    case 'yesterday':
      return 'Gestern';
    case 'today_yesterday':
      return 'Heute und gestern';
    case 'last_7':
      return 'Letzte 7 Tage';
    case 'last_14':
      return 'Letzte 14 Tage';
    case 'last_28':
      return 'Letzte 28 Tage';
    case 'last_30':
      return 'Letzte 30 Tage';
    case 'this_week':
      return 'Diese Woche';
    case 'last_week':
      return 'Letzte Woche';
    case 'this_month':
      return 'Dieser Monat';
    case 'last_month':
      return 'Letzter Monat';
    case 'custom':
    default:
      return 'Benutzerdefiniert';
  }
};

const extractPlatformFlags = (raw: unknown): PlatformFlags => {
  const flags: PlatformFlags = { fb: false, ig: false };

  const addFromString = (v: string) => {
    const s = v.toLowerCase();
    if (s.includes('meta') || s.includes('both')) {
      flags.fb = true;
      flags.ig = true;
      return;
    }
    if (s === 'fb' || s.includes('face')) flags.fb = true;
    if (s === 'ig' || s.includes('insta')) flags.ig = true;
    // allow CSV like "fb,ig"
    if (s.includes('fb')) flags.fb = true;
    if (s.includes('ig')) flags.ig = true;
  };

  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (typeof item === 'string') addFromString(item);
    }
    return flags;
  }

  if (typeof raw === 'string') {
    addFromString(raw);
    return flags;
  }

  return flags;
};

export default function CampaignPreviewModal({ campaigns, onClose }: CampaignPreviewModalProps) {
  const isSingleCampaign = campaigns.length === 1;
  const singleCampaign = isSingleCampaign ? campaigns[0] : null;

  // Prevent the underlying page from scrolling (and avoid the browser scrollbar strip)
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const body = document.body;
    const prevOverflow = body.style.overflow;
    const prevPaddingRight = body.style.paddingRight;

    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;

    body.style.overflow = 'hidden';
    if (scrollbarWidth > 0) {
      body.style.paddingRight = `${scrollbarWidth}px`;
    }

    return () => {
      body.style.overflow = prevOverflow;
      body.style.paddingRight = prevPaddingRight;
    };
  }, []);

  const [currentIndex, setCurrentIndex] = useState(0);
  const campaignRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [activeView, setActiveView] = useState<'list' | 'leads' | 'details'>('list');
  const [selectedCampaignId, setSelectedCampaignId] = useState<string | null>(null);

  const selectedCampaign = useMemo(() => {
    if (isSingleCampaign) return singleCampaign;
    if (!selectedCampaignId) return null;
    return campaigns.find((c) => c.id === selectedCampaignId) ?? null;
  }, [campaigns, selectedCampaignId, isSingleCampaign, singleCampaign]);

  const headerTitle =
    activeView === 'list'
      ? 'Vorschau'
      : selectedCampaign?.name || 'Kampagne';

  const headerSubtitle =
    activeView === 'list'
      ? `${campaigns.length} Kampagne${campaigns.length !== 1 ? 'n' : ''}`
      : activeView === 'leads'
        ? 'Leads'
        : 'Details';

  // Handle keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown' || e.key === 'Down') {
        if (campaigns.length <= 1) return;
        e.preventDefault();
        setCurrentIndex((prev) => {
          const next = Math.min(prev + 1, campaigns.length - 1);
          // Scroll to the next campaign
          campaignRefs.current[next]?.scrollIntoView({
            behavior: 'smooth',
            block: 'center',
          });
          return next;
        });
      } else if (e.key === 'ArrowUp' || e.key === 'Up') {
        if (campaigns.length <= 1) return;
        e.preventDefault();
        setCurrentIndex((prev) => {
          const next = Math.max(prev - 1, 0);
          // Scroll to the previous campaign
          campaignRefs.current[next]?.scrollIntoView({
            behavior: 'smooth',
            block: 'center',
          });
          return next;
        });
      } else if (e.key === 'Escape') {
        // If in nested view, go back to list; otherwise close modal
        if (activeView !== 'list') {
          e.preventDefault();
          setActiveView('list');
          setSelectedCampaignId(null);
        } else {
          onClose();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [campaigns.length, onClose, activeView]);


  const handleLeadsClick = (campaignId: string) => {
    setSelectedCampaignId(campaignId);
    setActiveView('leads');
  };

  const handleDetailsClick = (campaignId: string) => {
    setSelectedCampaignId(campaignId);
    setActiveView('details');
  };

  const handleBackToList = () => {
    setActiveView('list');
    setSelectedCampaignId(null);
  };

  // Date range state (always initialized, but only used in single-campaign cockpit)
  const periodInMonths = useMemo(() => {
    if (!singleCampaign) return 1;
    return Math.max(1, parseInt(String(singleCampaign.period || '1'), 10) || 1);
  }, [singleCampaign]);

  const defaultRange = useMemo(() => {
    const now = new Date();
    const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0, 23, 59, 59, 999));
    const start = new Date(
      Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - (periodInMonths - 1), 1, 0, 0, 0, 0),
    );
    return { start, end };
  }, [periodInMonths]);

  const [appliedRange, setAppliedRange] = useState<DateRangeState>(() => ({
    template: 'full',
    start: defaultRange.start,
    end: defaultRange.end,
  }));

  const [draftRange, setDraftRange] = useState<DateRangeState>(() => ({
    template: 'full',
    start: defaultRange.start,
    end: defaultRange.end,
  }));

  const [isDateOpen, setIsDateOpen] = useState(false);
  const [viewMonthUtc, setViewMonthUtc] = useState<Date>(() =>
    new Date(Date.UTC(defaultRange.end.getUTCFullYear(), defaultRange.end.getUTCMonth(), 1)),
  );
  const [rangeTotalLeads, setRangeTotalLeads] = useState<number | null>(null);
  const [rangePlatforms, setRangePlatforms] = useState<PlatformFlags | null>(null);
  const [isRangePlatformsLoading, setIsRangePlatformsLoading] = useState(false);
  const rangeTotalLeadsReqId = useRef(0);
  const rangePlatformsCacheRef = useRef<Map<string, PlatformFlags | null>>(new Map());

  // Handle events from nested views (iframes)
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event?.data?.type === 'DEMO_CAMPAIGN_PREVIEW_CLOSE_DETAILS') {
        setActiveView('list');
        setSelectedCampaignId(null);
        return;
      }

      if (event?.data?.type === 'DEMO_CAMPAIGN_PREVIEW_RANGE_TOTAL_LEADS') {
        const count = Number(event?.data?.count ?? NaN);
        const startDate = String(event?.data?.startDate ?? '');
        const endDate = String(event?.data?.endDate ?? '');

        // Only accept if it matches the currently-applied range in the cockpit
        if (
          Number.isFinite(count) &&
          startDate === toYmdUtc(appliedRange.start) &&
          endDate === toYmdUtc(appliedRange.end)
        ) {
          setRangeTotalLeads(count);
        }
      }

      if (event?.data?.type === 'DEMO_CAMPAIGN_PREVIEW_RANGE_PLATFORMS') {
        const startDate = String(event?.data?.startDate ?? '');
        const endDate = String(event?.data?.endDate ?? '');
        const fb = Boolean(event?.data?.fb);
        const ig = Boolean(event?.data?.ig);

        if (startDate === toYmdUtc(appliedRange.start) && endDate === toYmdUtc(appliedRange.end)) {
          const nextPlatforms: PlatformFlags | null = fb || ig ? { fb, ig } : null;
          rangePlatformsCacheRef.current.set(`${startDate}:${endDate}`, nextPlatforms);
          setRangePlatforms(nextPlatforms);
          setIsRangePlatformsLoading(false);
        }
      }
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [appliedRange.start, appliedRange.end]);

  // Reset range when switching to another single campaign
  useEffect(() => {
    if (!isSingleCampaign || !singleCampaign) return;
    setAppliedRange({ template: 'full', start: defaultRange.start, end: defaultRange.end });
    setDraftRange({ template: 'full', start: defaultRange.start, end: defaultRange.end });
    setViewMonthUtc(new Date(Date.UTC(defaultRange.end.getUTCFullYear(), defaultRange.end.getUTCMonth(), 1)));
    setRangeTotalLeads(null);
    setRangePlatforms(null);
    // cache is per-campaign
    rangePlatformsCacheRef.current.clear();
    setIsRangePlatformsLoading(true);
    setIsDateOpen(false);
  }, [isSingleCampaign, singleCampaign?.id, defaultRange.start, defaultRange.end]);

  // Keep draft in sync when opening popup
  useEffect(() => {
    if (!isSingleCampaign || !singleCampaign) return;
    if (!isDateOpen) return;
    setDraftRange(appliedRange);
    setViewMonthUtc(new Date(Date.UTC(appliedRange.end.getUTCFullYear(), appliedRange.end.getUTCMonth(), 1)));
  }, [isSingleCampaign, singleCampaign?.id, isDateOpen, appliedRange]);

  // Fetch total leads for applied range
  useEffect(() => {
    if (!isSingleCampaign || !singleCampaign) return;

    const controller = new AbortController();
    const reqId = ++rangeTotalLeadsReqId.current;

    const startYmd = toYmdUtc(appliedRange.start);
    const endYmd = toYmdUtc(appliedRange.end);
    const rangeKey = `${startYmd}:${endYmd}`;

    // Prefer cached platforms for this range to avoid UI flicker.
    if (rangePlatformsCacheRef.current.has(rangeKey)) {
      setRangePlatforms(rangePlatformsCacheRef.current.get(rangeKey) ?? null);
      setIsRangePlatformsLoading(false);
    } else {
      // Only show skeleton if we don't have any icons to show yet.
      setIsRangePlatformsLoading(rangePlatforms === null);
    }

    (async () => {
      try {
        const qs = new URLSearchParams();
        qs.set('startDate', startYmd);
        qs.set('endDate', endYmd);

        const res = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/demo-campaigns/${singleCampaign.id}/leads?${qs.toString()}`,
          {
            cache: 'no-store',
            signal: controller.signal,
            headers: {
              Authorization: `Bearer ${localStorage.getItem('token')}`,
            },
          },
        );

        if (!res.ok) {
          if (reqId === rangeTotalLeadsReqId.current) {
            setRangeTotalLeads(null);
            // Keep the previous icons (or cached icons) instead of clearing.
            setIsRangePlatformsLoading(false);
          }
          return;
        }

        const data = await res.json();
        const total = Array.isArray(data) ? data.length : Number(data?.length ?? NaN);

        // Derive platforms from the returned lead rows (dynamic: FB only / IG only / both)
        const platforms: PlatformFlags = { fb: false, ig: false };
        if (Array.isArray(data)) {
          for (const lead of data) {
            const flags = extractPlatformFlags((lead as any)?.platform);
            platforms.fb = platforms.fb || flags.fb;
            platforms.ig = platforms.ig || flags.ig;
          }
        }

        // Only apply the latest request's result (prevents race conditions)
        if (reqId !== rangeTotalLeadsReqId.current) return;

        if (Number.isFinite(total)) {
          setRangeTotalLeads(total);
        } else {
          setRangeTotalLeads(null);
        }

        const nextPlatforms = platforms.fb || platforms.ig ? platforms : null;
        rangePlatformsCacheRef.current.set(rangeKey, nextPlatforms);
        setRangePlatforms(nextPlatforms);
        setIsRangePlatformsLoading(false);
      } catch {
        // If aborted or failed, ensure we don't show previous range's totals.
        if (reqId === rangeTotalLeadsReqId.current) {
          setRangeTotalLeads(null);
          // Keep the previous icons (or cached icons) instead of clearing.
          setIsRangePlatformsLoading(false);
        }
      }
    })();

    return () => {
      controller.abort();
    };
  }, [isSingleCampaign, singleCampaign?.id, appliedRange.start, appliedRange.end]);

  const setTemplate = (t: RangeTemplateKey) => {
    const today = endOfDayUtc(new Date());
    const todayStart = startOfDayUtc(new Date());

    const make = (start: Date, end: Date): DateRangeState => ({
      template: t,
      start: startOfDayUtc(start),
      end: endOfDayUtc(end),
    });

    const setAndFocus = (next: DateRangeState) => {
      setDraftRange(next);
      // Always jump the calendar to the month of the range end so the selection is visible.
      setViewMonthUtc(new Date(Date.UTC(next.end.getUTCFullYear(), next.end.getUTCMonth(), 1)));
    };

    if (t === 'full') {
      setAndFocus({ template: 'full', start: defaultRange.start, end: defaultRange.end });
      return;
    }

    if (t === 'today') {
      setAndFocus(make(todayStart, todayStart));
      return;
    }

    if (t === 'yesterday') {
      const y = addDaysUtc(todayStart, -1);
      setAndFocus(make(y, y));
      return;
    }

    if (t === 'today_yesterday') {
      const y = addDaysUtc(todayStart, -1);
      setAndFocus(make(y, todayStart));
      return;
    }

    const lastN = (n: number) => {
      const start = addDaysUtc(todayStart, -(n - 1));
      setAndFocus(make(start, todayStart));
    };

    // Note: spec example expects "Last 7 days" to show 17.01–24.01 when today is 24.01
    // (i.e. start = today - 7 days). Keep other templates on the inclusive N-day logic.
    if (t === 'last_7') {
      const start = addDaysUtc(todayStart, -7);
      setAndFocus(make(start, todayStart));
      return;
    }
    if (t === 'last_14') return lastN(14);
    if (t === 'last_28') return lastN(28);
    if (t === 'last_30') return lastN(30);

    if (t === 'this_week') {
      const monday = getMondayUtc(today);
      const sunday = endOfDayUtc(addDaysUtc(monday, 6));
      setAndFocus(make(monday, sunday));
      return;
    }

    if (t === 'last_week') {
      const thisMon = getMondayUtc(today);
      const lastMon = addDaysUtc(thisMon, -7);
      const lastSun = endOfDayUtc(addDaysUtc(lastMon, 6));
      setAndFocus(make(lastMon, lastSun));
      return;
    }

    if (t === 'this_month') {
      const start = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
      const end = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, 0));
      setAndFocus(make(start, end));
      return;
    }

    if (t === 'last_month') {
      const start = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 1, 1));
      const end = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 0));
      setAndFocus(make(start, end));
      return;
    }
  };

  const isInDraftRange = (d: Date) => {
    const s = startOfDayUtc(d).getTime();
    const start = startOfDayUtc(draftRange.start).getTime();
    const end = startOfDayUtc(draftRange.end).getTime();
    return s >= Math.min(start, end) && s <= Math.max(start, end);
  };

  const isDraftStart = (d: Date) => {
    return startOfDayUtc(d).getTime() === startOfDayUtc(draftRange.start).getTime();
  };

  const isDraftEnd = (d: Date) => {
    return startOfDayUtc(d).getTime() === startOfDayUtc(draftRange.end).getTime();
  };

  const buildMonthDays = (monthStartUtc: Date) => {
    const year = monthStartUtc.getUTCFullYear();
    const month = monthStartUtc.getUTCMonth();
    const first = new Date(Date.UTC(year, month, 1));
    const firstDay = first.getUTCDay();
    const offset = firstDay === 0 ? 6 : firstDay - 1; // Monday=0
    const startGrid = addDaysUtc(first, -offset);
    return Array.from({ length: 42 }, (_, i) => addDaysUtc(startGrid, i));
  };

  const monthLabel = (d: Date) =>
    d.toLocaleDateString('de-DE', { month: 'short', year: 'numeric', timeZone: 'UTC' });

  const month1 = viewMonthUtc;
  const month2 = new Date(Date.UTC(viewMonthUtc.getUTCFullYear(), viewMonthUtc.getUTCMonth() + 1, 1));

  const days1 = buildMonthDays(month1);
  const days2 = buildMonthDays(month2);

  const applyDraft = () => {
    // Clone to guarantee a new reference (prevents rare cases where React bails out on equal object refs)
    // and ensures the "range total leads" effect always re-runs.
    const next: DateRangeState = {
      template: draftRange.template,
      start: new Date(draftRange.start.getTime()),
      end: new Date(draftRange.end.getTime()),
    };

    setAppliedRange(next);
    // Avoid showing stale totals from the previous range while the new range is loading.
    setRangeTotalLeads(null);

    const nextKey = `${toYmdUtc(next.start)}:${toYmdUtc(next.end)}`;
    if (rangePlatformsCacheRef.current.has(nextKey)) {
      setRangePlatforms(rangePlatformsCacheRef.current.get(nextKey) ?? null);
      setIsRangePlatformsLoading(false);
    } else {
      // Keep showing previous icons; only show skeleton if we have none yet.
      setIsRangePlatformsLoading(rangePlatforms === null);
    }

    setIsDateOpen(false);
  };

  const cancelDraft = () => {
    setDraftRange(appliedRange);
    setIsDateOpen(false);
  };

  if (isSingleCampaign && singleCampaign) {
    const dailyBudget = Number(singleCampaign.daily_budget ?? 0);
    const cpl = Number(singleCampaign.cost_per_lead ?? 0);

    const { totalCost, leads: computedLeads } = computeBudgetTotals({
      dailyBudget,
      cpl,
      start: appliedRange.start,
      end: appliedRange.end,
    });

    const effectiveLeadCount = rangeTotalLeads ?? computedLeads;

    const appliedStartYmd = toYmdUtc(appliedRange.start);
    const appliedEndYmd = toYmdUtc(appliedRange.end);

    const formatEuroAmount = (value: number) => {
      const n = Number(value);
      if (!Number.isFinite(n)) return '0';

      // Requirements from UI: no trailing ",00" and use "," as the thousands separator.
      // We format with en-US grouping (",") then convert decimal point to ",".
      const cents = Math.round(n * 100);
      const isWhole = cents % 100 === 0;

      const formatted = new Intl.NumberFormat('en-US', {
        useGrouping: true,
        minimumFractionDigits: isWhole ? 0 : 2,
        maximumFractionDigits: isWhole ? 0 : 2,
      }).format(n);

      return formatted.replace('.', ',');
    };

    const dateLabel = `${getTemplateLabel(appliedRange.template)}: ${formatDateDeShortYear(appliedRange.start)} - ${formatDateDeShortYear(appliedRange.end)}`;

    const rangeQs = new URLSearchParams();
    rangeQs.set('preview', 'true');
    rangeQs.set('startDate', appliedStartYmd);
    rangeQs.set('endDate', appliedEndYmd);

    const showTwoCalendarMonths = !(
      draftRange.start.getUTCFullYear() === draftRange.end.getUTCFullYear() &&
      draftRange.start.getUTCMonth() === draftRange.end.getUTCMonth()
    );

    const isFullscreenSubView = activeView === 'details' || activeView === 'leads';

    return (
      <div className="fixed inset-0 z-50 bg-white">
        {/* Header row (logo + title) + close */}
        <div className="sticky top-0 z-40 bg-white">
          <div className="border-b border-gray-200">
            <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
              <div className="flex items-center gap-2 min-w-0">
                <div className="text-lg font-semibold text-gray-900 whitespace-nowrap">
                  FixFinanz
                </div>

                <span className="text-gray-300 text-xl leading-none">|</span>

                <div className="text-lg font-semibold text-gray-900 truncate">
                  Kampagnen-Cockpit
                </div>
              </div>

              <button
                onClick={onClose}
                className="h-10 w-10 rounded-full border border-gray-200 bg-white hover:bg-gray-50 transition-all inline-flex items-center justify-center"
                aria-label="Vorschau schließen"
                title="Schließen"
              >
                <X size={18} />
              </button>
            </div>
          </div>
        </div>

        <div className={isFullscreenSubView ? 'w-full' : 'max-w-6xl mx-auto px-6 py-8'}>
          {isFullscreenSubView ? (
            <div className="w-full">
              {activeView === 'leads' && (
                <div className="h-12 flex items-center px-6 border-b border-gray-100 bg-white">
                  <button
                    onClick={handleBackToList}
                    className="inline-flex items-center gap-2 text-sm font-medium text-gray-700 hover:text-gray-900"
                    type="button"
                  >
                    <ChevronLeft size={16} /> Zurück
                  </button>
                </div>
              )}

              <iframe
                src={
                  activeView === 'details'
                    ? `/admin/ad-campaign-presentation/${singleCampaign.id}/details?${rangeQs.toString()}`
                    : `/admin/ad-campaign-presentation/${singleCampaign.id}/leads?${rangeQs.toString()}`
                }
                className={
                  activeView === 'details'
                    ? 'w-full h-[calc(100vh-64px)] border-0'
                    : 'w-full h-[calc(100vh-112px)] border-0'
                }
                title={activeView === 'details' ? 'Campaign Details' : 'Campaign Leads'}
                sandbox="allow-same-origin allow-scripts allow-forms"
              />
            </div>
          ) : (
            <div className="min-h-[calc(100vh-160px)] flex items-center">
              <div className="w-full">
                {/* Row: Advisor (left) + Date/Time (right) */}
                <div className="flex items-start justify-between gap-6 mb-8">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-12 h-12 rounded-full overflow-hidden border border-gray-200 bg-gray-100 flex-shrink-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={singleCampaign.advisor?.avatar_url || '/images/agent-2.jpg'}
                        alt={singleCampaign.advisor?.name || 'Advisor'}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          e.currentTarget.src = '/images/agent-2.jpg';
                        }}
                      />
                    </div>

                    <div className="min-w-0">
                      <div className="font-semibold text-gray-900 truncate">
                        {singleCampaign.advisor?.name || 'Advisor'}
                      </div>

                      <div className="mt-1 inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shadow-[0_0_0_2px_rgba(16,185,129,0.12)]" />
                        Aktiv
                      </div>
                    </div>
                  </div>

                  {/* Date filter element */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setIsDateOpen(true)}
                      className="inline-flex items-center gap-2 px-3 py-2 rounded-md border border-gray-200 bg-gray-50 text-sm text-gray-800 hover:bg-gray-100"
                    >
                      <CalendarDays size={16} className="text-gray-500" />
                      <span className="whitespace-nowrap">{dateLabel}</span>
                      <ChevronDown size={16} className="text-gray-500" />
                    </button>

                    {isDateOpen && (
                      <div className="fixed inset-0 z-[60]">
                        <div
                          className="absolute inset-0 bg-black/30"
                          onClick={cancelDraft}
                        />

                        <div className="absolute right-6 top-24 w-[980px] max-w-[calc(100vw-48px)] bg-white rounded-xl shadow-2xl border border-gray-200 overflow-hidden">
                          <div className="grid grid-cols-5">
                            {/* Left templates (20%) */}
                            <div className="col-span-1 border-r border-gray-200 p-4 max-h-[520px] overflow-y-auto">
                              <div className="text-xs font-semibold text-gray-700 mb-3">Kürzlich verwendet</div>

                              {(
                                [
                                  'full',
                                  'today',
                                  'yesterday',
                                  'today_yesterday',
                                  'last_7',
                                  'last_14',
                                  'last_28',
                                  'last_30',
                                  'this_week',
                                  'last_week',
                                  'this_month',
                                  'last_month',
                                ] as RangeTemplateKey[]
                              ).map((t) => (
                                <label
                                  key={t}
                                  className="flex items-center gap-2 py-2 text-sm text-gray-800 cursor-pointer"
                                >
                                  <input
                                    type="radio"
                                    name="range_template"
                                    checked={draftRange.template === t}
                                    onChange={() => setTemplate(t)}
                                  />
                                  <span>{getTemplateLabel(t)}</span>
                                </label>
                              ))}
                            </div>

                            {/* Right calendar (80%) */}
                            <div className="col-span-4 p-4">
                              <div className="flex items-center justify-between mb-3">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setViewMonthUtc(
                                      new Date(
                                        Date.UTC(
                                          viewMonthUtc.getUTCFullYear(),
                                          viewMonthUtc.getUTCMonth() - 1,
                                          1,
                                        ),
                                      ),
                                    )
                                  }
                                  className="h-9 w-9 rounded-md border border-gray-200 inline-flex items-center justify-center hover:bg-gray-50"
                                >
                                  <ChevronLeft size={18} />
                                </button>

                                <div className="flex items-center gap-10 text-sm font-semibold text-gray-800">
                                  {showTwoCalendarMonths ? (
                                    <>
                                      <div className="w-[320px] text-center">{monthLabel(month1)}</div>
                                      <div className="w-[320px] text-center">{monthLabel(month2)}</div>
                                    </>
                                  ) : (
                                    <div className="w-[680px] text-center">{monthLabel(month1)}</div>
                                  )}
                                </div>

                                <button
                                  type="button"
                                  onClick={() =>
                                    setViewMonthUtc(
                                      new Date(
                                        Date.UTC(
                                          viewMonthUtc.getUTCFullYear(),
                                          viewMonthUtc.getUTCMonth() + 1,
                                          1,
                                        ),
                                      ),
                                    )
                                  }
                                  className="h-9 w-9 rounded-md border border-gray-200 inline-flex items-center justify-center hover:bg-gray-50"
                                >
                                  <ChevronRight size={18} />
                                </button>
                              </div>

                              <div className={`grid gap-8 ${showTwoCalendarMonths ? 'grid-cols-2' : 'grid-cols-1'}`}>
                                {(showTwoCalendarMonths
                                  ? [{ month: month1, days: days1 }, { month: month2, days: days2 }]
                                  : [{ month: month1, days: days1 }]
                                ).map(({ month, days }) => (
                                  <div
                                    key={month.toISOString()}
                                    className={showTwoCalendarMonths ? 'w-[360px]' : 'w-[720px]'}
                                  >
                                    <div className="grid grid-cols-7 text-[11px] text-gray-500 mb-2">
                                      {['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((w) => (
                                        <div key={w} className="text-center">
                                          {w}
                                        </div>
                                      ))}
                                    </div>

                                    <div className="grid grid-cols-7 gap-1">
                                      {days.map((d) => {
                                        const inMonth = d.getUTCMonth() === month.getUTCMonth();
                                        const inRange = isInDraftRange(d);
                                        const isStart = isDraftStart(d);
                                        const isEnd = isDraftEnd(d);

                                        const base =
                                          'h-10 rounded-md text-sm inline-flex items-center justify-center select-none';

                                        const color = inRange
                                          ? isStart || isEnd
                                            ? 'bg-blue-600 text-white'
                                            : 'bg-blue-100 text-blue-900'
                                          : 'hover:bg-gray-100';

                                        const dim = inMonth ? 'text-gray-900' : 'text-gray-400';

                                        return (
                                          <button
                                            type="button"
                                            key={d.toISOString()}
                                            onClick={() => {
                                              const clicked = startOfDayUtc(d);
                                              const start = startOfDayUtc(draftRange.start);
                                              const end = startOfDayUtc(draftRange.end);

                                              if (
                                                draftRange.template !== 'custom' ||
                                                start.getTime() === end.getTime()
                                              ) {
                                                const s = start.getTime();
                                                const c = clicked.getTime();
                                                if (c < s) {
                                                  setDraftRange({
                                                    template: 'custom',
                                                    start: clicked,
                                                    end: start,
                                                  });
                                                } else {
                                                  setDraftRange({
                                                    template: 'custom',
                                                    start,
                                                    end: clicked,
                                                  });
                                                }
                                                return;
                                              }

                                              setDraftRange({
                                                template: 'custom',
                                                start: clicked,
                                                end: clicked,
                                              });
                                            }}
                                            className={`${base} ${color} ${dim}`}
                                          >
                                            {d.getUTCDate()}
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </div>
                                ))}
                              </div>

                              <div className="flex items-center justify-end gap-3 mt-6">
                                <button
                                  type="button"
                                  onClick={cancelDraft}
                                  className="h-10 px-4 rounded-md border border-gray-200 text-gray-700 hover:bg-gray-50"
                                >
                                  Abbrechen
                                </button>
                                <button
                                  type="button"
                                  onClick={applyDraft}
                                  className="h-10 px-4 rounded-md text-white hover:opacity-90"
                                  style={{ backgroundColor: '#0D6EFD' }}
                                >
                                  Aktualisieren
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-12 lg:gap-16 items-start lg:items-center">
                  {/* Left: Ad image */}
                  <div className="flex justify-center lg:justify-start">
                    <div className="w-full max-w-[320px]">
                      {singleCampaign.ad_image ? (
                        <div className="rounded-xl overflow-hidden border border-gray-200 bg-white shadow-sm">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={singleCampaign.ad_image}
                            alt={singleCampaign.name}
                            className="w-full h-auto object-contain"
                          />
                        </div>
                      ) : (
                        <div className="w-full h-64 rounded-xl bg-gray-50 border border-gray-200 flex items-center justify-center">
                          <span className="text-gray-400 text-sm">No image</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right: Pipeline type + platforms + KPI cards + CTA */}
                  <div className="w-full">
                    {/* Keep the whole right side aligned as one block (same left edge for header/cards/button) */}
                    <div className="w-full max-w-[720px]">
                      <div className="mb-10">
                        <div className="text-base sm:text-lg font-semibold text-gray-900">
                          Pipeline Typ:{' '}
                          <span className="text-gray-900 font-bold">{singleCampaign.type}</span>
                        </div>

                        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-gray-600">
                          <span className="font-medium">Plattformen</span>
                          <div className="flex items-center gap-2">
                            {isRangePlatformsLoading && rangePlatforms === null ? (
                              <>
                                <span className="inline-flex h-7 w-7 rounded-md border border-gray-200 bg-gray-100 animate-pulse" />
                                <span className="inline-flex h-7 w-7 rounded-md border border-gray-200 bg-gray-100 animate-pulse" />
                              </>
                            ) : (
                              <>
                                {rangePlatforms?.fb && (
                                  <span
                                    className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-gray-200 bg-white"
                                    aria-label="Facebook"
                                    title="Facebook"
                                  >
                                    <FaFacebookF className="h-4 w-4 text-[#1877F2]" />
                                  </span>
                                )}
                                {rangePlatforms?.ig && (
                                  <span
                                    className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-gray-200 bg-white"
                                    aria-label="Instagram"
                                    title="Instagram"
                                  >
                                    <FaInstagram className="h-4 w-4 text-[#E1306C]" />
                                  </span>
                                )}
                                {!rangePlatforms?.fb && !rangePlatforms?.ig && (
                                  <span className="text-xs text-gray-400">—</span>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* KPI cards: horizontal, aligned with header (scroll on small screens) */}
                      <div className="overflow-x-auto pb-2 mt-4">
                        <div className="grid grid-cols-3 gap-6 min-w-[720px]">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedCampaignId(singleCampaign.id);
                              setActiveView('leads');
                            }}
                            className="h-[110px] rounded-xl border border-gray-200 bg-white text-center shadow-sm hover:shadow-md transition-shadow flex flex-col items-center justify-center"
                          >
                            <div className="text-sm font-semibold text-gray-700">Anfragen</div>
                            <div className="mt-2 text-2xl font-medium text-gray-900 tabular-nums leading-none">
                              {effectiveLeadCount}
                            </div>
                          </button>

                          <div className="h-[110px] rounded-xl border border-gray-200 bg-white text-center shadow-sm flex flex-col items-center justify-center">
                            <div className="text-sm font-semibold text-gray-700">Pro Anfrage</div>
                            <div className="mt-2 text-2xl font-medium text-gray-900 tabular-nums leading-none">
                              {formatEuroAmount(singleCampaign.cost_per_lead)} €
                            </div>
                          </div>

                          <div className="h-[110px] rounded-xl border border-gray-200 bg-white text-center shadow-sm flex flex-col items-center justify-center">
                            <div className="text-sm font-semibold text-gray-700">Gesamtausgaben</div>
                            <div className="mt-2 text-2xl font-medium text-gray-900 tabular-nums leading-none">
                              {formatEuroAmount(totalCost)} €
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="mt-12 flex justify-center">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => handleDetailsClick(singleCampaign.id)}
                          className="w-full max-w-[360px] h-11 rounded-lg bg-gray-50 text-gray-700 border-gray-200 shadow-none hover:bg-gray-100"
                        >
                          Details anzeigen
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-gradient-to-br from-gray-50 via-white to-gray-100">
      <div className="min-h-screen">
        {/* Premium Preview Header Bar (glassmorphism) */}
        <div className="sticky top-0 z-40 text-white">
          <div className="bg-[#002d51] border-b border-[#003d61] shadow-[0_10px_30px_rgba(0,0,0,0.25)]">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3">
              <div className="flex items-center gap-3">
                {/* Left: Back + brand */}
                <div className="w-[160px] flex items-center justify-start gap-3">
                  {activeView !== 'list' ? (
                    <button
                      onClick={handleBackToList}
                      className="h-10 px-3 rounded-full border border-white/15 bg-white/10 hover:bg-white/15 hover:border-white/25 transition-all inline-flex items-center gap-2 focus:outline-none focus:ring-2 focus:ring-white/30 active:scale-[0.98]"
                      title="Zurück zur Übersicht"
                    >
                      <ArrowLeft size={18} />
                      <span className="hidden sm:inline font-medium">Zurück</span>
                    </button>
                  ) : (
                    <div className="hidden sm:flex items-center gap-2 text-white/80">
                      <div className="h-2 w-2 rounded-full bg-emerald-300 shadow-[0_0_18px_rgba(52,211,153,0.55)]" />
                      <span className="text-xs tracking-wide uppercase">Preview</span>
                    </div>
                  )}
                </div>

                {/* Center: Title */}
                <div className="flex-1 min-w-0 text-center">
                  <div className="text-sm sm:text-base font-semibold truncate drop-shadow-[0_1px_1px_rgba(0,0,0,0.25)]">
                    {headerTitle}
                  </div>
                  <div className="text-xs text-white/70 truncate">{headerSubtitle}</div>
                </div>

                {/* Right: Close */}
                <div className="w-[160px] flex items-center justify-end">
                  <button
                    onClick={onClose}
                    className="h-10 w-10 rounded-full border border-white/15 bg-white/10 hover:bg-red-500/20 hover:border-red-200/40 transition-all inline-flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-white/30 active:scale-[0.98]"
                    aria-label="Vorschau schließen"
                    title="Schließen"
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Content Area - Side by Side Layout */}
        <div className="w-full h-[calc(100vh-80px)] px-6 py-8 overflow-hidden">
          <div
            className={`grid gap-6 h-full ${
              (activeView === 'leads' || activeView === 'details') && selectedCampaignId
                ? 'grid-cols-1 lg:grid-cols-2'
                : 'grid-cols-1'
            }`}
          >
            {/* Left: Campaign List (or full width when no detail view) */}
            <div className="overflow-y-auto pr-4">
              {campaigns.length === 0 ? (
                <div className="bg-white rounded-xl shadow-lg p-12 border border-gray-200">
                  <div className="text-center">
                    <h3 className="text-lg font-medium text-gray-900 mb-2">Keine Kampagnen gefunden</h3>
                    <p className="text-gray-500">Es sind keine Kampagnen zum Anzeigen vorhanden.</p>
                  </div>
                </div>
              ) : (
                <div className="space-y-8">
                  {campaigns.map((campaign, index) => (
                    <div
                      key={campaign.id}
                      ref={(el) => {
                        campaignRefs.current[index] = el;
                      }}
                      className={`bg-white rounded-xl shadow-lg hover:shadow-xl transition-all duration-300 p-6 border-2 ${
                        currentIndex === index
                          ? 'border-blue-500 ring-2 ring-blue-200'
                          : 'border-gray-200'
                      }`}
                    >
                      <div className="bg-gray-50 rounded-lg p-6">
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                          {/* Part 1: Advisor Profile & Campaign Image */}
                          <div className="flex flex-col items-center space-y-4 bg-gray-100 p-4 rounded-lg">
                            {/* Advisor Profile */}
                            <div className="w-full p-3">
                              <div className="flex items-center gap-3 mb-3">
                                <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-gray-200 flex-shrink-0">
                                  <img
                                    src={campaign.advisor?.avatar_url || '/images/agent-2.jpg'}
                                    alt={campaign.advisor?.name || 'Advisor'}
                                    className="w-full h-full object-cover"
                                    onError={(e) => {
                                      e.currentTarget.src = '/images/agent-2.jpg';
                                    }}
                                  />
                                </div>
                                <div>
                                  <h3 className="font-semibold text-gray-900">
                                    {campaign.advisor?.name || 'Advisor'}
                                  </h3>
                                </div>
                              </div>
                            </div>

                            {/* Campaign Image */}
                            {campaign.ad_image ? (
                              <div className="w-full max-w-[280px] rounded-lg overflow-hidden border-2 border-gray-200 bg-white">
                                <img
                                  src={campaign.ad_image}
                                  alt={campaign.name}
                                  className="w-full h-auto object-contain"
                                />
                              </div>
                            ) : (
                              <div className="w-full max-w-[280px] h-40 rounded-lg bg-white flex items-center justify-center border-2 border-gray-200">
                                <span className="text-gray-400 text-sm">No image</span>
                              </div>
                            )}
                          </div>

                          {/* Part 2: Leads Card with Statistics */}
                          <div className="space-y-4 bg-gray-100 p-4 rounded-lg lg:col-span-2">
                            {/* Pipeline Type - Outside card */}
                            <div className="text-sm font-semibold text-gray-700 mb-2">
                              Pipeline Type:{' '}
                              <span className="text-blue-600">{campaign.type}</span>
                            </div>

                            {/* Leads Info Card */}
                            <div className="bg-white rounded-lg p-6 shadow-sm">
                              <div className="flex items-center gap-2 mb-4">
                                <TrendingUp className="w-5 h-5 text-gray-600" />
                                <h4 className="text-base font-bold text-gray-700 uppercase">
                                  LEADS
                                </h4>
                              </div>
                              <hr className="border-gray-200 mb-6" />

                              {/* Campaign Name with Image */}
                              <div className="mb-6">
                                <div className="flex items-center gap-4 mb-3">
                                  {campaign.ad_image ? (
                                    <div className="w-14 h-14 rounded border-2 border-gray-300 overflow-hidden flex-shrink-0 bg-gray-50">
                                      <img
                                        src={campaign.ad_image}
                                        alt={campaign.name}
                                        className="w-full h-full object-cover"
                                      />
                                    </div>
                                  ) : (
                                    <div className="w-14 h-14 bg-blue-600 rounded flex items-center justify-center flex-shrink-0">
                                      <svg
                                        className="w-7 h-7 text-white"
                                        fill="none"
                                        stroke="currentColor"
                                        viewBox="0 0 24 24"
                                      >
                                        <path
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                          strokeWidth={2}
                                          d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
                                        />
                                      </svg>
                                    </div>
                                  )}
                                  <h3 className="text-xl font-bold text-gray-900">
                                    {campaign.name}
                                  </h3>
                                </div>
                              </div>

                              {/* Stats Grid */}
                              <div className="grid grid-cols-[1fr_1.6fr_1fr] gap-2">
                                <button
                                  onClick={() => handleLeadsClick(campaign.id)}
                                  className="bg-gray-50 p-4 rounded-lg hover:bg-blue-50 focus:outline-none focus:ring-0 border-none cursor-pointer"
                                >
                                  <div className="text-center">
                                    <p className="text-3xl font-bold text-gray-900 mb-2">
                                      {(() => {
                                        const months = Math.max(1, parseInt(String(campaign.period || '1'), 10) || 1);
                                        const { start, end } = getDefaultRangeForPeriodMonths(months);
                                        const { leads } = computeBudgetTotals({
                                          dailyBudget: Number(campaign.daily_budget ?? 0),
                                          cpl: Number(campaign.cost_per_lead ?? 0),
                                          start,
                                          end,
                                        });

                                        return campaign.actual_lead_count ?? leads;
                                      })()}
                                    </p>
                                    <p className="text-sm text-gray-600 text-center leading-tight">
                                      Leads
                                    </p>
                                  </div>
                                </button>
                                <div className="bg-gray-50 p-4 rounded-lg">
                                  <div className="text-center">
                                    <p className="text-2xl font-bold text-gray-900 mb-2">
                                      {campaign.cost_per_lead.toLocaleString('en-US', {
                                        minimumFractionDigits: 0,
                                        maximumFractionDigits: 2,
                                      })}
                                      €
                                    </p>
                                    <p className="text-xs text-gray-600 text-center leading-tight">
                                      Cost per Lead <br /> (CPL)
                                    </p>
                                  </div>
                                </div>
                                <div className="bg-gray-50 p-4 rounded-lg">
                                  <div className="text-center">
                                    <p className="text-2xl font-bold text-gray-900 mb-2">
                                      {(() => {
                                        const months = Math.max(1, parseInt(String(campaign.period || '1'), 10) || 1);
                                        const { start, end } = getDefaultRangeForPeriodMonths(months);
                                        const { totalCost } = computeBudgetTotals({
                                          dailyBudget: Number(campaign.daily_budget ?? 0),
                                          cpl: Number(campaign.cost_per_lead ?? 0),
                                          start,
                                          end,
                                        });

                                        const total = totalCost;
                                        return total.toLocaleString('en-US', {
                                          minimumFractionDigits: 0,
                                          maximumFractionDigits: 2,
                                        });
                                      })()}
                                      €
                                    </p>
                                    <p className="text-xs text-gray-600 text-center leading-tight">
                                      Full Cost
                                    </p>
                                  </div>
                                </div>
                              </div>
                            </div>

                            {/* Statistics Card */}
                            <div className="bg-white rounded-lg p-4 border border-gray-200 shadow-sm mt-4">
                              <h4 className="text-sm font-bold text-gray-700 uppercase mb-3">
                                Statistics
                              </h4>
                              <button
                                onClick={() => handleDetailsClick(campaign.id)}
                                className="w-full px-4 py-2 text-white rounded-lg hover:opacity-90 transition-opacity font-medium"
                                style={{ backgroundColor: '#002d51' }}
                              >
                                Details
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Right: Leads or Details View - Only shown when activeView is leads/details */}
            {((activeView === 'leads' || activeView === 'details') && selectedCampaignId) && (
              <div className="overflow-y-auto">
                {activeView === 'leads' ? (
                  /* Leads View - Embedded */
                  <div className="bg-white rounded-xl shadow-lg overflow-hidden border border-gray-200 min-h-full">
                    <iframe
                      src={`/admin/ad-campaign-presentation/${selectedCampaignId}/leads?preview=true`}
                      className="w-full h-full min-h-screen border-0"
                      title="Campaign Leads"
                      sandbox="allow-same-origin allow-scripts allow-forms"
                    />
                  </div>
                ) : (
                  /* Details View - Embedded */
                  <div className="bg-white rounded-xl shadow-lg overflow-hidden border border-gray-200 min-h-full">
                    <iframe
                      src={`/admin/ad-campaign-presentation/${selectedCampaignId}/details?preview=true`}
                      className="w-full h-full min-h-screen border-0"
                      title="Campaign Details"
                      sandbox="allow-same-origin allow-scripts allow-forms"
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
