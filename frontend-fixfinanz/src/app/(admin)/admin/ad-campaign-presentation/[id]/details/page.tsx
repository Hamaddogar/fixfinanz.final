'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { ArrowLeft, CalendarDays, DollarSign, Users, X } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, XAxis } from 'recharts';
import { Bar, Line, Doughnut } from 'react-chartjs-2';

import { useIsMobile } from '@/hooks/use-mobile';

import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

interface MonthlyStats {
  month: string;
  total: number;
  Scheduled: number;
  Tracked: number;
  'Not Reached': number;
  Unsuitable: number;
}

interface TotalStats {
  totalLeads: number;
  scheduled: number;
  tracked: number;
  notReached: number;
  unsuitable: number;
}

interface CampaignInfo {
  id: string;
  name: string;
  period: string;
  costPerLead: number;
  dailyBudget?: number;
  totalBudget: number;
}

interface StatisticsData {
  campaign: CampaignInfo;
  monthlyStats: MonthlyStats[];
  totalStats: TotalStats;
  dateRange?: {
    startDate: string;
    endDate: string;
  };
}

type DailySeries = { labels: string[]; values: number[]; dates: Date[] };

type KpiStatCardProps = {
  icon: React.ElementType;
  label: string;
  value: React.ReactNode;
  caption: string;
};

const KpiStatCard = ({ icon: Icon, label, value, caption }: KpiStatCardProps) => {
  return (
    <Card className="h-[118px] rounded-2xl border border-[#E7F0FF] bg-gradient-to-b from-[#F2F7FF] to-[#F8FBFF] shadow-sm">
      <CardContent className="h-full px-7 py-6">
        <div className="flex h-full items-center gap-6">
          {/* Mock shows a simple icon on the left (no strong tile) */}
          <div className="shrink-0 text-[#86AFFF]">
            <Icon className="h-10 w-10" strokeWidth={2.25} />
          </div>

          <div className="flex-1 text-center">
            <div className="text-[12px] font-semibold text-slate-800">{label}</div>
            <div className="mt-1 text-[34px] font-normal text-slate-900 leading-none">
              {value}
            </div>
            <div className="mt-1 text-[12px] text-slate-500">{caption}</div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

const createSeededRng = (seed: number) => {
  // Simple LCG: deterministic pseudo-random numbers in [0, 1)
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
};

const hashStringToSeed = (value: string) => {
  // FNV-1a 32-bit hash
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

const generateDailyLeadCountsForMonth = (args: {
  monthTotal: number;
  daysInMonth: number;
  rng: () => number;
}) => {
  const { monthTotal, daysInMonth, rng } = args;

  if (monthTotal <= 0 || daysInMonth <= 0) {
    return Array.from({ length: Math.max(0, daysInMonth) }, () => 0);
  }

  // Goal: a continuous-looking line.
  // We generate a positive "weight" for every day, then allocate the monthly total proportionally.
  // This avoids the "needle" look caused by many 0-days.

  // Deterministic noise per day
  const weights = Array.from({ length: daysInMonth }, () => {
    // Mostly around 1.0, sometimes up to ~2.0
    const r = rng();
    return 0.75 + r * 1.25;
  });

  const weightSum = weights.reduce((a, b) => a + b, 0) || 1;

  // Initial proportional allocation (integers)
  const values = weights.map((w) => Math.floor((monthTotal * w) / weightSum));
  let used = values.reduce((a, b) => a + b, 0);
  let remaining = monthTotal - used;

  // Distribute remaining +1 leads to the largest fractional parts to keep it smooth
  const fractional = weights
    .map((w, i) => ({
      i,
      frac: (monthTotal * w) / weightSum - Math.floor((monthTotal * w) / weightSum),
    }))
    .sort((a, b) => b.frac - a.frac);

  for (let k = 0; k < fractional.length && remaining > 0; k++) {
    values[fractional[k].i] += 1;
    remaining -= 1;
  }

  // If monthTotal is large enough, enforce at least 1 lead/day for a continuous line
  // (we can only do this when monthTotal >= daysInMonth).
  if (monthTotal >= daysInMonth) {
    for (let i = 0; i < values.length; i++) {
      if (values[i] > 0) continue;

      // Find a donor day with >1
      const donor = values.findIndex((v) => v > 1);
      if (donor === -1) break;
      values[donor] -= 1;
      values[i] += 1;
    }
  }

  return values;
};

const fetchWithTimeout = async (
  input: RequestInfo | URL,
  init: RequestInit | undefined,
  timeoutMs = 30000,
) => {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...(init || {}), signal: controller.signal });
  } finally {
    clearTimeout(t);
  }
};

const parseMonthKeyToUtcMonthStart = (raw: string) => {
  const s = String(raw || '').trim();
  if (!s) return null;

  const monthShortEnToIdx: Record<string, number> = {
    jan: 0,
    feb: 1,
    mar: 2,
    apr: 3,
    may: 4,
    jun: 5,
    jul: 6,
    aug: 7,
    sep: 8,
    oct: 9,
    nov: 10,
    dec: 11,
  };

  // Common API format in this app: "Nov 2025" etc.
  if (/^[A-Za-z]{3}\s+\d{4}$/.test(s)) {
    const [mon, yearStr] = s.split(/\s+/);
    const monthIdx = monthShortEnToIdx[mon.toLowerCase()];
    const year = Number(yearStr);
    if (Number.isFinite(year) && monthIdx !== undefined) {
      return new Date(Date.UTC(year, monthIdx, 1));
    }
  }

  // yyyy-mm
  if (/^\d{4}-\d{2}$/.test(s)) {
    const [y, m] = s.split('-').map((x) => Number(x));
    if (Number.isFinite(y) && Number.isFinite(m) && m >= 1 && m <= 12) {
      return new Date(Date.UTC(y, m - 1, 1));
    }
  }

  // Fallback: parseable date -> normalize to UTC month start
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return null;
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
};

export default function CampaignDetailsPage() {
  const router = useRouter();
  const params = useParams();
  const id = String(params?.id ?? '');
  const [loading, setLoading] = useState(true);
  const [statistics, setStatistics] = useState<StatisticsData | null>(null);
  const isMobile = useIsMobile();
  const [timeRange, setTimeRange] = useState<'90d' | '30d' | '7d'>('90d');
  
  // Check if we're in preview mode
  const isPreviewMode =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('preview') === 'true';

  const rangeStart =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('startDate')
      : null;
  const rangeEnd =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('endDate')
      : null;

  useEffect(() => {
    if (id) {
      fetchStatistics();
    }
  }, [id, rangeStart, rangeEnd]);

  useEffect(() => {
    if (isMobile) {
      setTimeRange('7d');
    }
  }, [isMobile]);

  const fetchStatistics = async () => {
    try {
      const qs = new URLSearchParams();
      if (rangeStart) qs.set('startDate', rangeStart);
      if (rangeEnd) qs.set('endDate', rangeEnd);

      const response = await fetchWithTimeout(
        `${process.env.NEXT_PUBLIC_API_URL}/demo-campaigns/${id}/statistics${
          qs.toString() ? `?${qs.toString()}` : ''
        }`,
        {
          headers: {
            Authorization: `Bearer ${localStorage.getItem('token')}`,
          },
        },
      );

      if (response.ok) {
        const data = await response.json();
        setStatistics(data);

        // In preview mode (iframe), inform the cockpit about the currently-loaded range count
        if (isPreviewMode && typeof window !== 'undefined') {
          const count = Number(data?.totalStats?.totalLeads ?? 0);
          window.parent?.postMessage(
            {
              type: 'DEMO_CAMPAIGN_PREVIEW_RANGE_TOTAL_LEADS',
              count: Number.isFinite(count) ? count : 0,
              startDate: rangeStart,
              endDate: rangeEnd,
            },
            '*',
          );
        }
      } else {
        toast.error('Failed to load statistics');
      }
    } catch (error: any) {
      console.error('Error fetching statistics:', error);
      if (error?.name === 'AbortError') {
        toast.error('Loading timed out. Please try again.');
      } else {
        toast.error('Failed to load statistics');
      }
    } finally {
      setLoading(false);
    }
  };

  const parseRangeDateToUtc = (value: string) => {
    const v = String(value || '');
    if (/^\d{4}-\d{2}-\d{2}$/.test(v)) {
      return new Date(`${v}T00:00:00Z`);
    }
    return new Date(v);
  };

  // Must be called on EVERY render (even while loading) to avoid Hooks order mismatch.
  const dailySeries: DailySeries = useMemo(() => {
    const dateRange = statistics?.dateRange;
    const monthly = statistics?.monthlyStats ?? [];
    const totalLeads = statistics?.totalStats?.totalLeads ?? 0;
    const seedCampaignId = statistics?.campaign?.id || id;

    if (!dateRange || totalLeads <= 0) {
      return { labels: [], values: [], dates: [] };
    }

    const start = parseRangeDateToUtc(dateRange.startDate);
    const end = parseRangeDateToUtc(dateRange.endDate);

    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) {
      return { labels: [], values: [], dates: [] };
    }

    const monthKey = (d: Date) =>
      d.toLocaleString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });

    // Build a robust month map (handles different month string formats coming from API)
    const monthTotalsByKey = new Map<string, number>();
    for (const m of monthly) {
      const raw = String((m as any)?.month ?? '');
      const total = Number((m as any)?.total ?? 0);
      if (!raw) continue;
      monthTotalsByKey.set(raw, total);

      const parsed = new Date(`${raw} 1`);
      if (!Number.isNaN(parsed.getTime())) {
        monthTotalsByKey.set(monthKey(parsed), total);
      }
    }

    // Build date list (inclusive)
    const dates: Date[] = [];
    const cursor = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()));
    const endUtc = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate()));

    while (cursor <= endUtc) {
      dates.push(new Date(cursor));
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }

    const daysPerMonth = new Map<string, number>();
    for (const d of dates) {
      const key = monthKey(d);
      daysPerMonth.set(key, (daysPerMonth.get(key) ?? 0) + 1);
    }

    const monthKeys = Array.from(daysPerMonth.keys());
    const rawMonthSum = monthKeys.reduce((sum, k) => sum + (monthTotalsByKey.get(k) ?? 0), 0);
    const monthScale = rawMonthSum > 0 ? totalLeads / rawMonthSum : 1;

    // Build integer month totals that sum exactly to totalLeads.
    // This ensures the curve always reflects the underlying values (no float/rounding mismatch).
    const exactMonthTotals = monthKeys.map((mk) => {
      const monthTotalRaw = monthTotalsByKey.get(mk) ?? 0;
      return rawMonthSum > 0
        ? monthTotalRaw * monthScale
        : totalLeads * ((daysPerMonth.get(mk) ?? 0) / dates.length);
    });

    const monthTotalsInt = (() => {
      const base = exactMonthTotals.map((v) => Math.floor(Math.max(0, v)));
      let used = base.reduce((a, b) => a + b, 0);
      let remaining = Math.max(0, Math.round(totalLeads) - used);

      const frac = exactMonthTotals
        .map((v, i) => ({ i, f: Math.max(0, v) - base[i] }))
        .sort((a, b) => b.f - a.f);

      for (let k = 0; k < frac.length && remaining > 0; k++) {
        base[frac[k].i] += 1;
        remaining -= 1;
      }

      return base;
    })();

    // Allocate each month total into integer daily values (deterministic per campaign+range+month).
    const allocationsByMonth = new Map<string, number[]>();
    for (let i = 0; i < monthKeys.length; i++) {
      const mk = monthKeys[i];
      const daysInMonth = daysPerMonth.get(mk) ?? 0;
      const monthTotal = monthTotalsInt[i] ?? 0;

      const monthSeed = hashStringToSeed(
        `${seedCampaignId}-${dateRange.startDate}-${dateRange.endDate}-${mk}-daily`,
      );
      const monthRng = createSeededRng(monthSeed);

      allocationsByMonth.set(
        mk,
        generateDailyLeadCountsForMonth({ monthTotal, daysInMonth, rng: monthRng }),
      );
    }

    const values: number[] = [];
    const dayIndexByMonth = new Map<string, number>();

    for (let i = 0; i < dates.length; i++) {
      const d = dates[i];
      const mk = monthKey(d);
      const idx = dayIndexByMonth.get(mk) ?? 0;
      dayIndexByMonth.set(mk, idx + 1);

      const alloc = allocationsByMonth.get(mk);
      values.push(Number(alloc?.[idx] ?? 0));
    }

    const labels = dates.map((d) => {
      const month = d
        .toLocaleDateString('de-DE', { month: 'short', timeZone: 'UTC' })
        .replace(/\.$/, '');
      const day = d.toLocaleDateString('de-DE', { day: 'numeric', timeZone: 'UTC' });
      return `${month} ${day}`;
    });

    return { labels, values, dates };
  }, [
    id,
    statistics?.campaign?.id,
    statistics?.totalStats?.totalLeads,
    statistics?.monthlyStats,
    statistics?.dateRange?.startDate,
    statistics?.dateRange?.endDate,
  ]);

  const filteredDailySeries: DailySeries = useMemo(() => {
    if (!dailySeries.dates.length) return dailySeries;

    const referenceDate = dailySeries.dates[dailySeries.dates.length - 1] as Date;
    const ref = new Date(referenceDate);

    let daysToSubtract = 90;
    if (timeRange === '30d') {
      daysToSubtract = 30;
    } else if (timeRange === '7d') {
      daysToSubtract = 7;
    }

    const start = new Date(ref);
    start.setUTCDate(start.getUTCDate() - daysToSubtract);

    const firstIdx = Math.max(0, dailySeries.dates.findIndex((d) => d.getTime() >= start.getTime()));

    return {
      labels: dailySeries.labels.slice(firstIdx),
      values: dailySeries.values.slice(firstIdx),
      dates: dailySeries.dates.slice(firstIdx),
    };
  }, [dailySeries, timeRange]);

  const mobileDesktopBreakdown = useMemo(() => {
    // No real device split in API: keep it stable per campaign/range.
    const seedCampaignId = statistics?.campaign?.id || id;
    const seed = hashStringToSeed(
      `${seedCampaignId}-${statistics?.dateRange?.startDate ?? ''}-${statistics?.dateRange?.endDate ?? ''}-split`,
    );
    const rng = createSeededRng(seed);

    const base = 0.55 + (rng() - 0.5) * 0.1; // ~50–60%

    const mobile: number[] = [];
    const desktop: number[] = [];

    for (let i = 0; i < filteredDailySeries.values.length; i++) {
      const total = Math.max(0, Math.round(Number(filteredDailySeries.values[i] ?? 0)));
      const m = Math.min(total, Math.max(0, Math.round(total * base)));
      const d = Math.max(0, total - m);
      mobile.push(m);
      desktop.push(d);
    }

    return { mobile, desktop };
  }, [
    filteredDailySeries.values,
    statistics?.campaign?.id,
    statistics?.dateRange?.startDate,
    statistics?.dateRange?.endDate,
    id,
  ]);

  // IMPORTANT: keep all hooks above the early returns to avoid Hooks order mismatch.
  const monthlyBarItems = useMemo(() => {
    const monthly = statistics?.monthlyStats ?? [];

    const items = monthly
      .map((m) => {
        const d = parseMonthKeyToUtcMonthStart((m as any)?.month);
        return {
          raw: (m as any)?.month,
          date: d,
          total: Number((m as any)?.total ?? 0),
        };
      })
      .filter((x) => x.date);

    items.sort((a, b) => (a.date as Date).getTime() - (b.date as Date).getTime());

    // Match the mock style (6 rows)
    const last = items.slice(-6);

    return last.map((x) => {
      const dt = x.date as Date;
      return {
        monthLabel: dt.toLocaleDateString('de-DE', { month: 'long', timeZone: 'UTC' }),
        total: x.total,
        date: dt,
      };
    });
  }, [statistics?.monthlyStats]);

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!statistics) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-center">
          <h3 className="text-lg font-semibold text-gray-900 mb-2">No data available</h3>
          <button
            onClick={() => router.back()}
            className="text-blue-600 hover:text-blue-700"
          >
            Go back
          </button>
        </div>
      </div>
    );
  }

  const { campaign, monthlyStats, totalStats, dateRange } = statistics;

  const periodLabel = (() => {
    if (!dateRange) {
      if (!monthlyStats.length) return '';
      return `${monthlyStats[0].month} - ${
        monthlyStats[monthlyStats.length - 1]?.month ?? ''
      }`;
    }

    const start = new Date(dateRange.startDate);
    const end = new Date(dateRange.endDate);

    // Force UTC formatting so month/day never shifts with local timezone
    const formatDate = (d: Date) =>
      d.toLocaleDateString('de-DE', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        timeZone: 'UTC',
      });

    return `${formatDate(start)} - ${formatDate(end)}`;
  })();

  const dailyChartConfig = {
    desktop: {
      label: 'Desktop',
      color: '#93c5fd',
    },
    mobile: {
      label: 'Mobile',
      color: '#2563eb',
    },
  } satisfies ChartConfig;

  const dailyChartData = filteredDailySeries.dates.map((d, i) => {
    const ymd = d.toISOString().slice(0, 10);
    return {
      date: ymd,
      mobile: Number(mobileDesktopBreakdown.mobile[i] ?? 0),
      desktop: Number(mobileDesktopBreakdown.desktop[i] ?? 0),
    };
  });

  const parseChartYmdToUtcDate = (ymd: string) => {
    const dt = new Date(`${ymd}T00:00:00Z`);
    if (Number.isNaN(dt.getTime())) return new Date(ymd);
    return dt;
  };

  const formatDailyAxisLabel = (value: string) => {
    const date = parseChartYmdToUtcDate(String(value));
    const month = date
      .toLocaleDateString('de-DE', { month: 'short', timeZone: 'UTC' })
      .replace(/\.$/, '');
    const day = date.toLocaleDateString('de-DE', { day: 'numeric', timeZone: 'UTC' });
    return `${month} ${day}`;
  };

  // Doughnut chart for overall status distribution (German labels + legend order like the mock)
  const statusDistributionItems = [
    { label: 'Terminiert', value: totalStats.scheduled || 0, color: '#22c55e' },
    { label: 'Nicht erreicht', value: totalStats.notReached || 0, color: '#3b82f6' },
    { label: 'Follow up', value: totalStats.tracked || 0, color: '#eab308' },
    { label: 'Ungeeignet', value: totalStats.unsuitable || 0, color: '#ef4444' },
  ];

  const statusDistributionCounts = statusDistributionItems.map((i) => i.value);
  const statusDistributionTotal = statusDistributionCounts.reduce((a, b) => a + b, 0);

  const statusDistributionPercents = (() => {
    const total = statusDistributionTotal;
    if (total <= 0) return statusDistributionCounts.map(() => 0);

    const exact = statusDistributionCounts.map((v) => (v * 100) / total);
    const base = exact.map((v) => Math.floor(v));
    const frac = exact.map((v, i) => ({ i, f: v - base[i] }));

    let used = base.reduce((a, b) => a + b, 0);
    let remaining = 100 - used;

    frac.sort((a, b) => b.f - a.f);
    for (let k = 0; k < frac.length && remaining > 0; k++) {
      base[frac[k].i] += 1;
      remaining -= 1;
    }

    return base;
  })();

  const doughnutChartData = {
    labels: statusDistributionItems.map((i) => i.label),
    datasets: [
      {
        data: statusDistributionCounts,
        backgroundColor: statusDistributionItems.map((i) => i.color),
        hoverBackgroundColor: statusDistributionItems.map((i) => i.color),
        borderWidth: 2,
        borderColor: '#fff',
      },
    ],
  };

  const statusDistributionOptions = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '65%',
    radius: '70%',
    layout: {
      padding: {
        top: 8,
        bottom: 0,
        left: 0,
        right: 0,
      },
    },
    plugins: {
      legend: {
        position: 'bottom' as const,
        align: 'center' as const,
        labels: {
          usePointStyle: true,
          pointStyle: 'circle',
          boxWidth: 8,
          boxHeight: 8,
          padding: 18,
          color: 'rgba(15, 23, 42, 0.75)',
          font: {
            size: 12,
            weight: '600',
          },
        },
      },
      tooltip: {
        backgroundColor: 'rgba(255, 255, 255, 0.98)',
        titleColor: '#0f172a',
        bodyColor: '#0f172a',
        borderColor: 'rgba(15, 23, 42, 0.08)',
        borderWidth: 1,
        cornerRadius: 12,
        padding: 12,
        displayColors: true,
        callbacks: {
          label: (ctx: any) => {
            const idx = Number(ctx?.dataIndex ?? 0);
            const value = Number(ctx?.raw ?? 0);
            const pct = Number(statusDistributionPercents[idx] ?? 0);
            return `${ctx.label}: ${value} (${pct}%)`;
          },
        },
      },
    },
  };

  // Monthly charts (status breakdown) can be much larger than the daily series, so keep a separate scale.
  const monthlyTotals = monthlyStats.map((s) => s.total);
  const maxMonthly = monthlyTotals.length ? Math.max(...monthlyTotals) : 0;
  const monthlyYMin = 0;
  const monthlyYMax = Math.max(1, maxMonthly + Math.max(1, Math.round(maxMonthly * 0.2)));

  // Monthly chart options
  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom' as const,
      },
    },
    scales: {
      y: {
        beginAtZero: monthlyYMin === 0,
        suggestedMin: monthlyYMin,
        suggestedMax: monthlyYMax,
        ticks: {
          precision: 0,
          stepSize: Math.max(1, Math.round((monthlyYMax - monthlyYMin) / 4)) || 1,
        },
      },
      x: {
        ticks: {
          maxRotation: 0,
          minRotation: 0,
        },
      },
    },
  };


  const monthlyPeriodLabel = (() => {
    if (!monthlyBarItems.length) return '';
    const first = monthlyBarItems[0]?.date as Date;
    const last = monthlyBarItems[monthlyBarItems.length - 1]?.date as Date;

    const monthLong = (d: Date) =>
      d.toLocaleDateString('de-DE', { month: 'long', timeZone: 'UTC' });

    const y1 = first.getUTCFullYear();
    const y2 = last.getUTCFullYear();

    if (y1 === y2) {
      return `${monthLong(first)} - ${monthLong(last)} ${y1}`;
    }

    return `${monthLong(first)} ${y1} - ${monthLong(last)} ${y2}`;
  })();

  const monthlyBarLabels = monthlyBarItems.map((x) => x.monthLabel);
  const monthlyBarTotals = monthlyBarItems.map((x) => x.total);

  const barCustomLabelPlugin = {
    id: 'barCustomLabel',
    afterDatasetsDraw: (chart: any) => {
      const { ctx } = chart;
      const meta = chart.getDatasetMeta(0);
      if (!ctx || !meta?.data?.length) return;

      const fitText = (text: string, maxWidth: number) => {
        const t = String(text ?? '');
        if (maxWidth <= 0) return '';
        if (ctx.measureText(t).width <= maxWidth) return t;

        const ellipsis = '…';
        let out = t;
        while (out.length > 0 && ctx.measureText(out + ellipsis).width > maxWidth) {
          out = out.slice(0, -1);
        }
        return out ? out + ellipsis : '';
      };

      ctx.save();
      ctx.textBaseline = 'middle';

      for (let i = 0; i < meta.data.length; i++) {
        const bar = meta.data[i];
        const label = String(chart.data.labels?.[i] ?? '');
        const value = Number(chart.data.datasets?.[0]?.data?.[i] ?? 0);

        // Horizontal bar: base -> x, center y
        const xStart = Math.min(bar.base, bar.x);
        const xEnd = Math.max(bar.base, bar.x);
        const y = bar.y;
        const h = Number(bar?.height ?? 34);
        const w = Math.max(0, xEnd - xStart);

        // Month name (inside bar) - clip so it never renders outside the bar.
        ctx.save();
        ctx.beginPath();
        ctx.rect(xStart, y - h / 2, w, h);
        ctx.clip();

        ctx.fillStyle = 'rgba(255, 255, 255, 0.98)';
        ctx.font = '600 12px ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Arial';
        const inner = fitText(label, Math.max(0, w - 24));
        if (inner) {
          ctx.fillText(inner, xStart + 12, y);
        }
        ctx.restore();

        // Value (outside, to the right)
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.font = '400 12px ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Arial';
        ctx.fillText(`${Number.isFinite(value) ? value : 0}`, xEnd + 10, y);
      }

      ctx.restore();
    },
  };

  const monthlyLeadGenerationBarData = {
    labels: monthlyBarLabels,
    datasets: [
      {
        label: 'Leads',
        data: monthlyBarTotals,
        backgroundColor: '#2F7CF6',
        borderColor: '#2F7CF6',
        borderWidth: 1,
        borderRadius: 8,
        barThickness: 34,
      },
    ],
  };

  const monthlyLeadGenerationBarOptions = {
    responsive: true,
    maintainAspectRatio: false,
    indexAxis: 'y' as const,
    layout: {
      padding: {
        left: 8,
        right: 40,
        top: 0,
        bottom: 0,
      },
    },
    plugins: {
      legend: { display: false },
      tooltip: { enabled: false },
    },
    scales: {
      x: {
        ticks: { display: false },
        border: { display: false },
        grid: {
          color: 'rgba(15, 23, 42, 0.06)',
          drawTicks: false,
        },
      },
      y: {
        ticks: { display: false },
        border: { display: false },
        grid: { display: false },
      },
    },
  };

  const rangeDays = (() => {
    if (!dateRange) return 0;
    const s = new Date(dateRange.startDate);
    const e = new Date(dateRange.endDate);
    if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return 0;
    const diff = Math.floor((e.getTime() - s.getTime()) / (24 * 60 * 60 * 1000)) + 1;
    return Math.max(1, diff);
  })();

  const totalCost = rangeDays * (Number(campaign.dailyBudget) || 0);

  // KPI currency format (like the provided design):
  // - German style (thousands '.', decimals ',')
  // - no trailing ',00'
  const formatKpiEuro = (value: number) => {
    const n = Number(value);
    if (!Number.isFinite(n)) return '0';

    const cents = Math.round(n * 100);
    const isWhole = cents % 100 === 0;

    // Match provided UI: decimal comma, but no thousands separator.
    return n.toLocaleString('de-DE', {
      useGrouping: false,
      minimumFractionDigits: isWhole ? 0 : 2,
      maximumFractionDigits: isWhole ? 0 : 2,
    });
  };

  const handleClose = () => {
    if (isPreviewMode && typeof window !== 'undefined') {
      // Tell the parent (cockpit) to close the details view
      window.parent?.postMessage({ type: 'DEMO_CAMPAIGN_PREVIEW_CLOSE_DETAILS' }, '*');
      return;
    }
    router.back();
  };

  return (
    <main className="min-h-screen bg-white">
      <ToastContainer position="top-right" autoClose={3000} />

      <div
        className={
          isPreviewMode
            ? 'px-6 md:px-10 lg:px-12 2xl:px-16 py-6 mx-auto max-w-[1400px]'
            : 'p-6 mx-auto max-w-[1400px]'
        }
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-start gap-3">
            {!isPreviewMode && (
              <button
                type="button"
                onClick={() => router.back()}
                className="h-9 w-9 rounded-md border border-gray-200 bg-white hover:bg-gray-50 inline-flex items-center justify-center"
                aria-label="Zurück"
                title="Zurück"
              >
                <ArrowLeft size={18} />
              </button>
            )}

            <div>
              <h1 className="text-xl font-semibold text-gray-900">Kampagnen Details</h1>
              {campaign?.name && <p className="text-xs text-gray-500 mt-1">{campaign.name}</p>}
              {periodLabel && <p className="text-xs text-gray-500 mt-1">{periodLabel}</p>}
            </div>
          </div>

          {isPreviewMode && (
            <button
              type="button"
              onClick={handleClose}
              className="h-9 w-9 rounded-md border border-gray-200 bg-white hover:bg-gray-50 inline-flex items-center justify-center"
              aria-label="Schließen"
              title="Schließen"
            >
              <X size={18} />
            </button>
          )}
        </div>

        {/* Row 1: KPI Cards (new block design) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <KpiStatCard
            icon={Users}
            label="Anfragen"
            value={totalStats.totalLeads}
            caption="Leads (Gesamt)"
          />

          <KpiStatCard
            icon={CalendarDays}
            label="Laufzeit"
            value={`${rangeDays} Tage`}
            caption="Gesamtlaufzeit"
          />

          <KpiStatCard
            icon={Users}
            label="Leadpreis"
            value={`${formatKpiEuro(campaign.costPerLead)}€`}
            caption="Kosten pro Anfrage"
          />

          <KpiStatCard
            icon={Users}
            label="Anfragen"
            value={`${formatKpiEuro(totalCost)}€`}
            caption="Leads (Gesamt)"
          />
        </div>

        {/* Row 2: Daily Lead Count (shadcn chart-area-interactive header structure) */}
        <Card className="@container/card rounded-xl border border-slate-100 shadow-sm mb-8">
          <CardHeader className="border-b border-slate-100 px-6 py-4">
            <CardTitle className="text-sm font-semibold text-slate-900">
              Tägliche Lead Anzahl (<span className="font-normal">{rangeDays} Tage</span>)
            </CardTitle>
            <CardDescription className="text-xs text-slate-500">
              <span className="hidden @[540px]/card:block">
                {timeRange === '90d'
                  ? 'Gesamt für die letzten 3 Monate'
                  : timeRange === '30d'
                    ? 'Gesamt für die letzten 30 Tage'
                    : 'Gesamt für die letzten 7 Tage'}
              </span>
              <span className="@[540px]/card:hidden">
                {timeRange === '90d'
                  ? 'Letzte 3 Monate'
                  : timeRange === '30d'
                    ? 'Letzte 30 Tage'
                    : 'Letzte 7 Tage'}
              </span>
            </CardDescription>

            <CardAction className="right-6 top-4">
              <div className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 p-1">
                {(
                  [
                    { key: '90d' as const, label: 'Last 3 months' },
                    { key: '30d' as const, label: 'Last 30 days' },
                    { key: '7d' as const, label: 'Last 7 days' },
                  ]
                ).map((opt) => {
                  const active = timeRange === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setTimeRange(opt.key)}
                      className={`h-7 px-3 text-[11px] font-semibold rounded-sm transition-colors ${
                        active
                          ? 'bg-white text-slate-900 shadow-sm border border-slate-200'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </CardAction>
          </CardHeader>

          <CardContent className="px-2 pt-4 sm:px-6 sm:pt-6">
            <ChartContainer config={dailyChartConfig} className="aspect-auto h-[280px] w-full">
              <AreaChart data={dailyChartData}>
                <defs>
                  <linearGradient id="fillDesktop" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--color-desktop)" stopOpacity={1.0} />
                    <stop offset="95%" stopColor="var(--color-desktop)" stopOpacity={0.1} />
                  </linearGradient>
                  <linearGradient id="fillMobile" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--color-mobile)" stopOpacity={0.8} />
                    <stop offset="95%" stopColor="var(--color-mobile)" stopOpacity={0.1} />
                  </linearGradient>
                </defs>

                <CartesianGrid vertical={false} stroke="rgba(15, 23, 42, 0.06)" />

                <XAxis
                  dataKey="date"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={10}
                  minTickGap={32}
                  tickFormatter={formatDailyAxisLabel}
                />

                <ChartTooltip
                  cursor={false}
                  content={
                    <ChartTooltipContent
                      indicator="dot"
                      labelFormatter={(value) => formatDailyAxisLabel(String(value))}
                    />
                  }
                />

                <Area
                  dataKey="mobile"
                  type="monotone"
                  fill="url(#fillMobile)"
                  stroke="var(--color-mobile)"
                  strokeWidth={2}
                  stackId="a"
                  isAnimationActive
                />
                <Area
                  dataKey="desktop"
                  type="monotone"
                  fill="url(#fillDesktop)"
                  stroke="var(--color-desktop)"
                  strokeWidth={2}
                  stackId="a"
                  isAnimationActive
                />
              </AreaChart>
            </ChartContainer>

            <div className="mt-3 flex items-center justify-center gap-6 text-[11px] font-semibold text-slate-600">
              <span className="inline-flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#2563eb]" />
                Mobile
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#93c5fd]" />
                Desktop
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Row 3: doughnut (50%) + monthly lead generation (50%) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
            <h2 className="text-sm font-semibold text-gray-900">Lead Status Übersicht</h2>
            <div className="mt-4 flex items-center justify-center">
              <div className="h-[260px] w-full max-w-[560px]">
                <Doughnut data={doughnutChartData} options={statusDistributionOptions} />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
            <div>
              <h2 className="text-sm font-semibold text-gray-900">Monatliche Lead Generierung</h2>
              {monthlyPeriodLabel ? (
                <p className="text-xs text-gray-500 mt-1">{monthlyPeriodLabel}</p>
              ) : null}
            </div>
            <div className="h-[300px] mt-4">
              <Bar
                data={monthlyLeadGenerationBarData}
                options={monthlyLeadGenerationBarOptions}
                plugins={[barCustomLabelPlugin]}
              />
            </div>
          </div>
        </div>

        {/* Row 4: table */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
          <h2 className="text-sm font-semibold text-gray-900 mb-4">Monatliche Übersicht</h2>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr className="border-b border-gray-200">
                  <th className="text-left py-3 px-4 text-xs font-semibold text-gray-600">Monat</th>
                  <th className="text-center py-3 px-4 text-xs font-semibold text-gray-600">Total</th>
                  <th className="text-center py-3 px-4 text-xs font-semibold text-gray-600">Scheduled</th>
                  <th className="text-center py-3 px-4 text-xs font-semibold text-gray-600">Tracked</th>
                  <th className="text-center py-3 px-4 text-xs font-semibold text-gray-600">Not Reached</th>
                  <th className="text-center py-3 px-4 text-xs font-semibold text-gray-600">Unsuitable</th>
                </tr>
              </thead>
              <tbody>
                {monthlyStats.map((stat, index) => (
                  <tr key={index} className="border-b border-gray-100">
                    <td className="py-3 px-4 text-sm text-gray-900">{stat.month}</td>
                    <td className="py-3 px-4 text-sm text-center text-gray-900 font-medium">{stat.total}</td>
                    <td className="py-3 px-4 text-sm text-center text-gray-700">{stat.Scheduled}</td>
                    <td className="py-3 px-4 text-sm text-center text-gray-700">{stat.Tracked}</td>
                    <td className="py-3 px-4 text-sm text-center text-gray-700">{stat['Not Reached']}</td>
                    <td className="py-3 px-4 text-sm text-center text-gray-700">{stat.Unsuitable}</td>
                  </tr>
                ))}
                <tr className="bg-gray-50 font-semibold">
                  <td className="py-3 px-4 text-sm text-gray-900">Gesamt</td>
                  <td className="py-3 px-4 text-sm text-center text-gray-900">{totalStats.totalLeads}</td>
                  <td className="py-3 px-4 text-sm text-center text-gray-900">{totalStats.scheduled}</td>
                  <td className="py-3 px-4 text-sm text-center text-gray-900">{totalStats.tracked}</td>
                  <td className="py-3 px-4 text-sm text-center text-gray-900">{totalStats.notReached}</td>
                  <td className="py-3 px-4 text-sm text-center text-gray-900">{totalStats.unsuitable}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </main>
  );
}
