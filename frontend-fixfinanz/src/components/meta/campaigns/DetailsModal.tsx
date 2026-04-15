/* eslint-disable  @typescript-eslint/no-explicit-any */
// src/components/meta/campaigns/DetailsModal.tsx
"use client"

import React from "react"
import api from "@/redux/api/axiosConfig"
import { MetaCampaign } from "@/redux/slices/campaignSlice"
import {
  Activity,
  AlertCircle,
  BarChart3,
  Calendar,
  CreditCard,
  Euro,
  Eye,
  Hash,
  Loader2,
  Mail,
  MousePointer,
  Phone,
  RefreshCw,
  Target,
  TrendingUp,
  User,
  Users,
  ArrowLeft,
  MoreVertical,
} from "lucide-react"

import { FaFacebookF, FaInstagram } from "react-icons/fa"
import { toast } from "react-toastify"

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { Badge } from "@/components/ui/badge"

interface DetailsModalProps {
  isOpen: boolean
  onClose: () => void
  campaign: MetaCampaign
}

type MetaInsightsRow = {
  impressions: string
  clicks: string
  spend: string
  reach: string
  frequency: string
  cost_per_result: Array<{ indicator: string; [key: string]: any }>
  cpm: string
  cpp: string
  ctr: string
  date_start: string
  date_stop: string
  results: Array<{ indicator: string; [key: string]: any }>
}

type MetaCampaignInsights = MetaInsightsRow[]

type MetaAdAccountDetails = {
  id: string
  name: string
  account_status: number
  currency: string
  timezone_name: string
  funding_source?: string | number | null
  // Meta may return funding_source_details as an array, an object, or { data: [...] } depending on permissions/API.
  funding_source_details?: any
}

type MetaCampaignFromAccount = {
  id: string
  name: string
  status: string
  created_time: string
  updated_time: string
  start_time?: string
  stop_time?: string
  account_id: string
}

type MetaLead = {
  id: string
  created_time: string
  platform?: string
  field_data: Array<{ name: string; values: string[] }>
}

type ContactCustomer = {
  id: string
  first_name?: string
  last_name?: string
  email?: string
  lead_email?: string
  phone?: string
  lead_phone?: string
}

const ensureActPrefix = (id?: string | null) => {
  const clean = String(id || "").trim()
  if (!clean) return ""
  return clean.startsWith("act_") ? clean : `act_${clean}`
}

const formatGermanDateTime = (value?: string | null) => {
  if (!value) return "-"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "-"

  // Build "DD.MM.YYYY HH:mm" without a comma (Intl often injects one).
  const parts = new Intl.DateTimeFormat("de-DE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date)

  const byType = (type: string) => parts.find((p) => p.type === type)?.value || ""

  const dd = byType("day")
  const mm = byType("month")
  const yyyy = byType("year")
  const hh = byType("hour")
  const min = byType("minute")

  if (!dd || !mm || !yyyy || !hh || !min) return "-"
  return `${dd}.${mm}.${yyyy} ${hh}:${min}`
}

const extractLeadField = (lead: MetaLead, fieldName: string) => {
  const field = (lead.field_data || []).find((f) => f.name === fieldName)
  return field?.values?.[0] || ""
}

const extractLeadName = (lead: MetaLead) => {
  const fieldData = lead.field_data || []

  const fullName = fieldData.find((f) => f.name === "full_name")?.values?.[0]
  if (fullName) return fullName

  const firstName = fieldData.find((f) => f.name === "first_name")?.values?.[0] || ""
  const lastName = fieldData.find((f) => f.name === "last_name")?.values?.[0] || ""
  if (firstName || lastName) return `${firstName} ${lastName}`.trim()

  const anyName = fieldData.find(
    (f) => f.name.toLowerCase().includes("name") && f.values?.[0],
  )?.values?.[0]
  return anyName || "Unknown"
}

const normalizePlatformLabel = (platform?: string | null): "FB" | "IG" | "-" => {
  const p = String(platform || "").toLowerCase()
  if (!p) return "-"
  if (p.includes("insta") || p === "ig") return "IG"
  if (p.includes("face") || p === "fb") return "FB"
  return "-"
}

const PlatformIcon = ({ platform }: { platform: "FB" | "IG" | "-" }) => {
  if (platform === "FB") {
    return (
      <span
        className="inline-flex h-7 w-7 items-center justify-center rounded-md border bg-background"
        aria-label="Facebook"
        title="Facebook"
      >
        <FaFacebookF className="h-4 w-4 text-[#1877F2]" />
      </span>
    )
  }

  if (platform === "IG") {
    return (
      <span
        className="inline-flex h-7 w-7 items-center justify-center rounded-md border bg-background"
        aria-label="Instagram"
        title="Instagram"
      >
        <FaInstagram className="h-4 w-4 text-[#E1306C]" />
      </span>
    )
  }

  return <span className="text-muted-foreground">-</span>
}

const toNonEmptyString = (value: unknown): string | null => {
  if (value === null || value === undefined) return null
  const str = String(value).trim()
  return str ? str : null
}

const normalizeFundingSourceDetails = (value: any): any[] => {
  if (!value) return []

  if (Array.isArray(value)) {
    return value.flatMap((entry) => normalizeFundingSourceDetails(entry))
  }

  // In some cases (custom backend serialization), this can arrive stringified.
  if (typeof value === "string") {
    const trimmed = value.trim()
    if (!trimmed) return []

    try {
      return normalizeFundingSourceDetails(JSON.parse(trimmed))
    } catch {
      return []
    }
  }

  if (typeof value !== "object") return []

  if (Array.isArray(value?.data)) {
    return normalizeFundingSourceDetails(value.data)
  }

  if (value?.data && typeof value.data === "object") {
    return normalizeFundingSourceDetails(value.data)
  }

  if (value?.funding_source_details) {
    const nested = normalizeFundingSourceDetails(value.funding_source_details)
    if (nested.length > 0) return nested
  }

  if (value?.funding_source && typeof value.funding_source === "object") {
    const nested = normalizeFundingSourceDetails(value.funding_source)
    if (nested.length > 0) return nested
  }

  // Graph can also return a single object entry.
  return [value]
}

const getFundingSourceDetailsArray = (account?: MetaAdAccountDetails | null) => {
  const items = normalizeFundingSourceDetails(account?.funding_source_details)
  if (items.length > 0) return items

  // Fallback when detailed payload is unavailable but an ID exists.
  const fallbackFundingSourceId = toNonEmptyString(account?.funding_source)
  if (fallbackFundingSourceId) {
    return [{ id: fallbackFundingSourceId, funding_source_id: fallbackFundingSourceId }]
  }

  return []
}

const FUNDING_SOURCE_TYPE_LABELS: Record<number, string> = {
  0: "Unset",
  1: "Credit card",
  2: "Facebook wallet",
  3: "Facebook paid credit",
  4: "Facebook extended credit",
  5: "Order",
  6: "Invoice",
  7: "Facebook token",
  8: "External funding",
  9: "Fee",
  10: "FX",
  11: "Discount",
  12: "PayPal token",
  13: "PayPal billing agreement",
  14: "Unknown",
  15: "External deposit",
  16: "Tax",
  17: "Direct debit",
  18: "Dummy",
  19: "Altpay",
  20: "Stored balance",
}

const formatFundingSourceType = (value: any): string | null => {
  if (value === null || value === undefined) return null

  // Meta sometimes returns numeric codes.
  if (typeof value === "number" && Number.isFinite(value)) {
    return FUNDING_SOURCE_TYPE_LABELS[value] || `Type ${value}`
  }

  if (typeof value === "string") {
    const trimmed = value.trim()
    if (!trimmed) return null

    // Numeric string
    if (/^\d+$/.test(trimmed)) {
      const n = Number(trimmed)
      return Number.isFinite(n) ? FUNDING_SOURCE_TYPE_LABELS[n] || `Type ${trimmed}` : `Type ${trimmed}`
    }

    // Enum-ish string
    return trimmed
      .replace(/_/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase())
  }

  return null
}

const getPaymentMethodInfo = (account?: MetaAdAccountDetails | null) => {
  const items = getFundingSourceDetailsArray(account)
  if (items.length === 0) return null

  const candidates = items
    .map((rawItem) => {
      const item =
        rawItem &&
        typeof rawItem === "object" &&
        rawItem.funding_source &&
        typeof rawItem.funding_source === "object"
          ? rawItem.funding_source
          : rawItem

      const id = toNonEmptyString(
        item?.id || item?.funding_source_id || item?.payment_method_id || item?.payment_source_id,
      )
      const typeLabel = formatFundingSourceType(item?.type || item?.funding_source_type)
      const displayLabel = toNonEmptyString(
        item?.display_string ||
          item?.account_name ||
          item?.provider_name ||
          item?.name ||
          item?.payment_method_name ||
          item?.brand,
      )

      const label = displayLabel || (typeLabel && typeLabel !== "Unset" ? typeLabel : null) || id || null
      const score = (displayLabel ? 4 : 0) + (id ? 2 : 0) + (typeLabel && typeLabel !== "Unset" ? 1 : 0)

      return { label, id, typeLabel, score }
    })
    .filter((item) => item.label || item.id || item.typeLabel)

  if (candidates.length === 0) return null

  const best = candidates.reduce((acc, item) => (item.score > acc.score ? item : acc), candidates[0])
  const finalLabel = toNonEmptyString(best.label || best.id || best.typeLabel)
  if (!finalLabel) return null

  return {
    label: finalLabel,
    id: best.id || null,
    typeLabel: best.typeLabel || null,
  }
}


export const DetailsModal: React.FC<DetailsModalProps> = ({ isOpen, onClose, campaign }) => {
  const [tab, setTab] = React.useState<"general" | "campaigns" | "kpis">("general")

  // --- Internal meta_campaigns (CRM) data
  const [internalCampaign, setInternalCampaign] = React.useState<MetaCampaign | null>(null)
  const [internalCampaignLoading, setInternalCampaignLoading] = React.useState(false)
  const [internalCampaignError, setInternalCampaignError] = React.useState<string | null>(null)

  const [syncingLeads, setSyncingLeads] = React.useState(false)
  const [syncLeadsError, setSyncLeadsError] = React.useState<string | null>(null)

  // --- Meta account/campaign state (General + Campaigns tab)
  const [account, setAccount] = React.useState<MetaAdAccountDetails | null>(null)
  const [accountLoading, setAccountLoading] = React.useState(false)
  const [accountError, setAccountError] = React.useState<string | null>(null)

  const [accountCampaigns, setAccountCampaigns] = React.useState<MetaCampaignFromAccount[]>([])
  const [campaignsLoading, setCampaignsLoading] = React.useState(false)
  const [campaignsError, setCampaignsError] = React.useState<string | null>(null)

  const [metaCampaignDetails, setMetaCampaignDetails] = React.useState<MetaCampaignFromAccount | null>(null)

  const [contact, setContact] = React.useState<ContactCustomer | null>(null)

  // --- Tab 2 navigation state
  const [selectedMetaCampaign, setSelectedMetaCampaign] = React.useState<MetaCampaignFromAccount | null>(null)
  const [leadsLoading, setLeadsLoading] = React.useState(false)
  const [leadsError, setLeadsError] = React.useState<string | null>(null)
  const [leads, setLeads] = React.useState<MetaLead[]>([])


  // --- KPI overview state (Campaigns tab)
  const [campaignKpiById, setCampaignKpiById] = React.useState<
    Record<string, MetaInsightsRow | null | undefined>
  >({})
  const campaignKpiByIdRef = React.useRef<Record<string, MetaInsightsRow | null | undefined>>({})
  const [campaignKpiErrorById, setCampaignKpiErrorById] = React.useState<Record<string, string | undefined>>({})
  const campaignKpiInFlightRef = React.useRef<Set<string>>(new Set())
  const [campaignKpisLoading, setCampaignKpisLoading] = React.useState(false)
  const [campaignKpisError, setCampaignKpisError] = React.useState<string | null>(null)
  const [campaignKpisReloadKey, setCampaignKpisReloadKey] = React.useState(0)

  const [kpiDetailsOpen, setKpiDetailsOpen] = React.useState(false)
  const [kpiDetailsCampaign, setKpiDetailsCampaign] = React.useState<MetaCampaignFromAccount | null>(null)
  const [kpiDetailsRefreshing, setKpiDetailsRefreshing] = React.useState(false)
  const [kpiDetailsRefreshError, setKpiDetailsRefreshError] = React.useState<string | null>(null)
  const [kpiDetailsRefreshedAt, setKpiDetailsRefreshedAt] = React.useState<string | null>(null)

  // --- KPI state (Tab 3)
  const [insights, setInsights] = React.useState<MetaCampaignInsights | null>(null)
  const [insightsLoading, setInsightsLoading] = React.useState(false)
  const [insightsError, setInsightsError] = React.useState<string | null>(null)

  const fetchInternalCampaign = React.useCallback(async () => {
    const campaignId = String(campaign?.id || "").trim()
    const userId = String((campaign as any)?.user_id || "").trim()

    if (!campaignId || !userId) return

    setInternalCampaignLoading(true)
    setInternalCampaignError(null)

    try {
      const res = await api.get(`/meta-campaigns/${campaignId}?userId=${encodeURIComponent(userId)}`)
      setInternalCampaign((res.data || null) as MetaCampaign | null)
    } catch (err: any) {
      setInternalCampaignError(err?.response?.data?.message || err?.message || "Failed to load campaign")
      setInternalCampaign(null)
    } finally {
      setInternalCampaignLoading(false)
    }
  }, [campaign?.id, (campaign as any)?.user_id])

  const syncLeadsNow = React.useCallback(async () => {
    const campaignId = String(campaign?.id || "").trim()
    if (!campaignId) return null

    setSyncingLeads(true)
    setSyncLeadsError(null)

    try {
      const res = await api.post(`/leads-sync/campaign/${campaignId}`)

      // Refresh CRM lead count after sync
      await fetchInternalCampaign()

      const processedRaw = (res?.data as any)?.leadsProcessed
      const processed = Number(processedRaw)
      const safeProcessed = Number.isFinite(processed) ? processed : null

      toast.success(
        safeProcessed === null
          ? "Lead sync completed"
          : `Lead sync completed (${safeProcessed} processed)`,
      )

      return res?.data
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || "Campaign sync failed"
      setSyncLeadsError(msg)
      toast.error(msg)
      return null
    } finally {
      setSyncingLeads(false)
    }
  }, [campaign?.id, fetchInternalCampaign])

  const actAccountId = ensureActPrefix(campaign.account_id)

  const fetchInsights = React.useCallback(async () => {
    if (!campaign?.ads_id) return

    setInsightsLoading(true)
    setInsightsError(null)

    try {
      const response = await api.get(`/meta-graph/campaigns/${campaign.ads_id}/insights`)
      setInsights((response.data || []) as MetaCampaignInsights)
    } catch (err: any) {
      setInsightsError(err?.response?.data?.message || "Failed to load insights")
    } finally {
      setInsightsLoading(false)
    }
  }, [campaign?.ads_id])

  const fetchGeneralData = React.useCallback(async () => {
    if (!actAccountId) return

    setAccountLoading(true)
    setCampaignsLoading(true)
    setAccountError(null)
    setCampaignsError(null)

    try {
      const [accountRes, campaignsRes, metaCampaignRes, contactRes] = await Promise.all([
        api.get(`/meta-graph/accounts/${actAccountId}`),
        api.get(`/meta-graph/accounts/${actAccountId}/campaigns/all`).catch(() => ({ data: [] })),
        campaign?.ads_id
          ? api.get(`/meta-graph/campaigns/${campaign.ads_id}`).catch(() => ({ data: null }))
          : Promise.resolve({ data: null }),
        // Contact (linked customer) is optional
        (campaign as any)?.customer_id
          ? api.get(`/customers/${(campaign as any).customer_id}`).catch(() => ({ data: null }))
          : Promise.resolve({ data: null }),
      ])

      setAccount(accountRes.data as MetaAdAccountDetails)
      setAccountCampaigns((campaignsRes.data || []) as MetaCampaignFromAccount[])
      setMetaCampaignDetails((metaCampaignRes.data || null) as MetaCampaignFromAccount | null)
      setContact((contactRes.data || null) as ContactCustomer | null)
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || "Failed to load account data"
      setAccountError(msg)
      setCampaignsError(msg)
    } finally {
      setAccountLoading(false)
      setCampaignsLoading(false)
    }
  }, [actAccountId, campaign?.ads_id])

  const fetchLeadsForMetaCampaign = React.useCallback(async (metaCampaignId: string) => {
    setLeadsLoading(true)
    setLeadsError(null)
    setLeads([])

    try {
      const adsRes = await api.get(`/meta-graph/campaigns/${metaCampaignId}/ads`)
      const ads = Array.isArray(adsRes.data) ? adsRes.data : []

      let allLeads: MetaLead[] = []

      for (const ad of ads) {
        const formId = ad?.form_id || ad?.id
        if (!formId) continue

        try {
          const leadsRes = await api.get(`/meta-graph/forms/${formId}/leads`)
          const items = Array.isArray(leadsRes.data) ? (leadsRes.data as MetaLead[]) : []
          allLeads = allLeads.concat(items)
        } catch {
          // Continue even if one ad/form fails.
        }

        // Small delay to reduce risk of rate limiting
        await new Promise((r) => setTimeout(r, 75))
      }

      // Deduplicate by lead id
      const seen = new Set<string>()
      const unique = allLeads.filter((l) => {
        if (!l?.id) return false
        if (seen.has(l.id)) return false
        seen.add(l.id)
        return true
      })

      setLeads(unique)
    } catch (err: any) {
      setLeadsError(err?.response?.data?.message || err?.message || "Failed to load leads")
    } finally {
      setLeadsLoading(false)
    }
  }, [])

  React.useEffect(() => {
    if (!isOpen) return

    // Reset tab navigation each open
    setTab("general")
    setInternalCampaign(null)
    setInternalCampaignError(null)
    setSyncLeadsError(null)
    setSelectedMetaCampaign(null)
    setLeads([])
    setLeadsError(null)

    // Keep previously loaded KPI overview data to avoid reloading every time the dialog opens.
    // Users can manually reload from the Performance KPIs tab.
    setCampaignKpisError(null)
    setCampaignKpisLoading(false)
    setCampaignKpiErrorById({})
    campaignKpiInFlightRef.current.clear()
    setKpiDetailsOpen(false)
    setKpiDetailsCampaign(null)
    setKpiDetailsRefreshing(false)
    setKpiDetailsRefreshError(null)
    setKpiDetailsRefreshedAt(null)

    fetchGeneralData()
    fetchInsights()
    fetchInternalCampaign()
  }, [isOpen, fetchGeneralData, fetchInsights, fetchInternalCampaign])

  React.useEffect(() => {
    if (!selectedMetaCampaign?.id) return
    fetchLeadsForMetaCampaign(selectedMetaCampaign.id)
  }, [selectedMetaCampaign?.id, fetchLeadsForMetaCampaign])

  React.useEffect(() => {
    campaignKpiByIdRef.current = campaignKpiById
  }, [campaignKpiById])

  const sleep = React.useCallback((ms: number) => new Promise((r) => setTimeout(r, ms)), [])

  const fetchCampaignInsightsRow = React.useCallback(async (metaCampaignId: string) => {
    const response = await api.get(`/meta-graph/campaigns/${metaCampaignId}/insights`, {
      timeout: 20000,
    })
    const rows = Array.isArray(response.data) ? (response.data as MetaCampaignInsights) : []
    return rows && rows.length > 0 ? rows[0] : null
  }, [])

  const fetchCampaignInsightsRowWithRetry = React.useCallback(
    async (metaCampaignId: string) => {
      let lastErr: any = null

      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          return await fetchCampaignInsightsRow(metaCampaignId)
        } catch (err: any) {
          lastErr = err
          const status = err?.response?.status

          // Retry on rate limits / transient server errors.
          const retryable = status === 429 || (typeof status === "number" && status >= 500)
          if (attempt < 3 && retryable) {
            await sleep(250 * attempt)
            continue
          }

          throw err
        }
      }

      throw lastErr
    },
    [fetchCampaignInsightsRow, sleep],
  )

  React.useEffect(() => {
    if (!isOpen) return
    if (!accountCampaigns || accountCampaigns.length === 0) return

    let cancelled = false

    const run = async () => {
      // Refetch if a campaign is missing OR stuck as undefined (e.g. previous run got interrupted)
      const toFetch = accountCampaigns.filter((c) => {
        if (!c?.id) return false
        const existing = campaignKpiByIdRef.current[c.id]
        const inFlight = campaignKpiInFlightRef.current.has(c.id)
        return !inFlight && (existing === undefined || !Object.prototype.hasOwnProperty.call(campaignKpiByIdRef.current, c.id))
      })

      if (toFetch.length === 0) return

      // Mark rows as loading
      setCampaignKpiById((prev) => {
        const next = { ...prev }
        for (const c of toFetch) {
          if (c?.id) next[c.id] = undefined
        }
        return next
      })
      setCampaignKpiErrorById((prev) => {
        const next = { ...prev }
        for (const c of toFetch) {
          if (c?.id) delete next[c.id]
        }
        return next
      })

      setCampaignKpisLoading(true)
      setCampaignKpisError(null)

      try {
        const queue = [...toFetch]
        const concurrency = 4

        const worker = async () => {
          while (!cancelled && queue.length > 0) {
            const c = queue.shift()
            if (!c?.id) continue

            // prevent double-fetch
            if (campaignKpiInFlightRef.current.has(c.id)) continue
            campaignKpiInFlightRef.current.add(c.id)

            try {
              const row = await fetchCampaignInsightsRowWithRetry(c.id)
              if (cancelled) return
              setCampaignKpiById((prev) => ({ ...prev, [c.id]: row }))
            } catch (err: any) {
              if (cancelled) return
              setCampaignKpiById((prev) => ({ ...prev, [c.id]: null }))
              setCampaignKpiErrorById((prev) => ({
                ...prev,
                [c.id]: err?.response?.data?.message || err?.message || "Failed to load",
              }))
            } finally {
              campaignKpiInFlightRef.current.delete(c.id)
            }

            // Small delay to reduce risk of rate limiting
            await sleep(120)
          }
        }

        await Promise.all(Array.from({ length: concurrency }, worker))
      } catch (err: any) {
        if (!cancelled) {
          setCampaignKpisError(err?.response?.data?.message || err?.message || "Failed to load campaign KPIs")
        }
      } finally {
        // Always clear loading even if this run was cancelled mid-way.
        setCampaignKpisLoading(false)
      }
    }

    run()

    return () => {
      cancelled = true
      // If dependencies change mid-fetch, allow next run to refetch instead of staying stuck in "Loading".
      campaignKpiInFlightRef.current.clear()
      setCampaignKpisLoading(false)
    }
  }, [
    isOpen,
    accountCampaigns,
    campaignKpisReloadKey,
    fetchCampaignInsightsRowWithRetry,
    sleep,
  ])

  const kpiData = insights && insights.length > 0 ? insights[0] : null

  const formatNumber = (str?: string) => {
    if (!str) return "0"
    const num = Number(str)
    return Number.isFinite(num) ? num.toLocaleString() : "0"
  }

  const formatCurrency = (str?: string) => {
    const num = Number(str)
    if (!Number.isFinite(num)) return "0,00 €"

    // Requirement: show € AFTER the amount (no $ prefix)
    const formatted = new Intl.NumberFormat("de-DE", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(num)

    return `${formatted} €`
  }

  const formatPercent = (str?: string) => {
    if (!str) return "0%"
    const num = Number(str)
    return Number.isFinite(num) ? `${num.toFixed(2)}%` : "0%"
  }

  const formatFrequency = (str?: string) => {
    if (!str) return "0"
    const num = Number(str)
    return Number.isFinite(num) ? num.toFixed(1) : "0"
  }

  const calculateCPC = (spend?: string, clicks?: string) => {
    const spendNum = Number(spend)
    const clicksNum = Number(clicks)
    if (!Number.isFinite(spendNum) || !Number.isFinite(clicksNum) || clicksNum <= 0) return "0,00 €"
    return formatCurrency(String(spendNum / clicksNum))
  }

  const calculateCPM = (spend?: string, impressions?: string) => {
    const spendNum = Number(spend)
    const impNum = Number(impressions)
    if (!Number.isFinite(spendNum) || !Number.isFinite(impNum) || impNum <= 0) return "0,00 €"
    return formatCurrency(String((spendNum / impNum) * 1000))
  }

  const reservedLeadAnswerKeys = React.useMemo(
    () =>
      new Set([
        "full_name",
        "fullname",
        "first_name",
        "firstname",
        "last_name",
        "lastname",
        "email",
        "phone",
        "phone_number",
        "phonenumber",
        "platform",
      ]),
    [],
  )

  const normalizeLeadAnswerKey = React.useCallback(
    (key: string) => String(key).toLowerCase().replace(/\s+/g, "").replace(/_/g, ""),
    [],
  )

  const formatLeadAnswerQuestion = React.useCallback(
    (key: string) =>
      String(key)
        .replace(/_/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase()),
    [],
  )

  const leadAnswerColumns = React.useMemo(() => {
    const byKey = new Map<string, { key: string; label: string }>()

    for (const lead of leads) {
      for (const f of lead?.field_data || []) {
        if (!f?.name) continue
        const nk = normalizeLeadAnswerKey(f.name)
        if (!nk) continue
        if (reservedLeadAnswerKeys.has(nk)) continue

        if (!byKey.has(nk)) {
          byKey.set(nk, { key: nk, label: formatLeadAnswerQuestion(f.name) })
        }
      }
    }

    return Array.from(byKey.values()).sort((a, b) => a.label.localeCompare(b.label))
  }, [leads, formatLeadAnswerQuestion, normalizeLeadAnswerKey, reservedLeadAnswerKeys])

  const campaignPeriodStart =
    metaCampaignDetails?.start_time || metaCampaignDetails?.created_time || campaign.created_at
  const campaignPeriodStop =
    metaCampaignDetails?.stop_time || metaCampaignDetails?.updated_time || campaign.updated_at

  const paymentMethodInfo = getPaymentMethodInfo(account)

  const effectiveInternalCampaign = internalCampaign || campaign
  const crmLeadCount =
    (effectiveInternalCampaign as any)?.stages?.customer_stage_count ??
    (campaign as any)?.stages?.customer_stage_count ??
    0

  const ownerName = [campaign.users?.first_name, campaign.users?.last_name].filter(Boolean).join(" ") || "-"
  const contactName = contact
    ? [contact.first_name, contact.last_name].filter(Boolean).join(" ")
    : ""
  const contactEmail = contact?.lead_email || contact?.email || campaign.users?.email || "-"
  const contactPhone = contact?.lead_phone || contact?.phone || "-"
  const hasContactInfo =
    (contactName && contactName !== "-") ||
    (contactEmail && contactEmail !== "-") ||
    (contactPhone && contactPhone !== "-")

  return (
    <>
      <Dialog
        open={isOpen}
        onOpenChange={(open) => {
          if (!open) onClose()
        }}
      >
        <DialogContent className="p-0 !w-[950px] !max-w-[98vw] h-[700px] max-h-[92vh] overflow-hidden">
          <div className="flex h-full w-full min-h-0 flex-col">
            {/* Header */}
            <div className="shrink-0 bg-gradient-to-b from-muted/40 to-background">
              <div className="px-6 pt-6 pb-3">
                <DialogTitle className="w-full text-left text-2xl tracking-tight">
                  Marketingpaket – Details
                </DialogTitle>
              </div>
            </div>

            {/* Tabs + Scrollable content */}
            <Tabs
              value={tab}
              onValueChange={(v) => setTab(v as any)}
              className="flex min-h-0 flex-1 flex-col"
            >
              <div className="shrink-0 border-b px-6">
                <TabsList className="!flex w-full !justify-start gap-1 rounded-none bg-transparent p-0 text-left">
                  <TabsTrigger
                    value="general"
                    className="rounded-none border-b-2 border-transparent bg-transparent px-4 py-2 text-sm shadow-none text-muted-foreground data-[state=active]:border-primary data-[state=active]:text-foreground data-[state=active]:shadow-none"
                  >
                    General
                  </TabsTrigger>
                  <TabsTrigger
                    value="campaigns"
                    className="rounded-none border-b-2 border-transparent bg-transparent px-4 py-2 text-sm shadow-none text-muted-foreground data-[state=active]:border-primary data-[state=active]:text-foreground data-[state=active]:shadow-none"
                  >
                    Campaigns
                  </TabsTrigger>
                  <TabsTrigger
                    value="kpis"
                    className="rounded-none border-b-2 border-transparent bg-transparent px-4 py-2 text-sm shadow-none text-muted-foreground data-[state=active]:border-primary data-[state=active]:text-foreground data-[state=active]:shadow-none"
                  >
                    Performance KPIs
                  </TabsTrigger>
                </TabsList>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto px-6 pb-6 pt-6">
                <TabsContent value="general" className="mt-0 space-y-6">
              {accountError && (
                <div className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                  {accountError}
                </div>
              )}

              {accountLoading ? (
                <div className="flex items-center justify-center py-14">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Loading advertising account details...
                  </div>
                </div>
              ) : (
                <div className="rounded-xl">
                  <div className="p-0">
                    <div className="space-y-4">
                      {/* Owner */}
                      <div className="flex items-start gap-3">
                        <div className="shrink-0 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-100 bg-emerald-50 text-emerald-700">
                          <User className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs text-muted-foreground">Owner</div>
                          <div className="mt-0.5 text-sm font-medium break-words">{ownerName}</div>
                        </div>
                      </div>

                      {/* Contact */}
                      <div className="flex items-start gap-3">
                        <div className="shrink-0 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-indigo-100 bg-indigo-50 text-indigo-700">
                          <Mail className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs text-muted-foreground">Contact</div>
                          {hasContactInfo ? (
                            <div className="mt-0.5 space-y-1">
                              {contactName ? (
                                <div className="text-sm font-medium break-words">{contactName}</div>
                              ) : null}
                              <div className="text-sm text-muted-foreground break-words">{contactEmail}</div>
                              {contactPhone !== "-" ? (
                                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                  <Phone className="h-4 w-4" />
                                  <span className="break-words">{contactPhone}</span>
                                </div>
                              ) : null}
                            </div>
                          ) : (
                            <div className="mt-0.5 text-sm text-muted-foreground">
                              Contact information is not available for this record.
                            </div>
                          )}
                        </div>
                      </div>

                      <Separator />

                      {/* Advertising Account */}
                      <div className="flex items-start gap-3">
                        <div className="shrink-0 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-sky-100 bg-sky-50 text-sky-700">
                          <Hash className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs text-muted-foreground">Advertising Account</div>
                          <div className="mt-0.5 text-sm font-medium break-words">{actAccountId || "-"}</div>
                        </div>
                      </div>

                      {/* Payment Method */}
                      <div className="flex items-start gap-3">
                        <div className="shrink-0 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-cyan-100 bg-cyan-50 text-cyan-700">
                          <CreditCard className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs text-muted-foreground">Payment Method</div>
                          <div className="mt-0.5 text-sm font-medium break-words">
                            {paymentMethodInfo?.label ? (
                              <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <div className="break-words">{paymentMethodInfo.label}</div>
                                  {paymentMethodInfo.typeLabel &&
                                  paymentMethodInfo.typeLabel !== paymentMethodInfo.label ? (
                                    <Badge
                                      variant="outline"
                                      className="text-[11px] font-normal border-sky-200 bg-sky-50 text-sky-700"
                                    >
                                      {paymentMethodInfo.typeLabel}
                                    </Badge>
                                  ) : null}
                                </div>

                                {paymentMethodInfo.id && paymentMethodInfo.id !== paymentMethodInfo.label ? (
                                  <div className="text-xs text-muted-foreground">
                                    You pay with: {paymentMethodInfo.id}
                                  </div>
                                ) : null}
                              </div>
                            ) : (
                              <span className="text-muted-foreground">No payment method has been added</span>
                            )}
                          </div>
                        </div>
                      </div>

                      <Separator />

                      {/* Pipeline */}
                      <div className="flex items-start gap-3">
                        <div className="shrink-0 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-amber-100 bg-amber-50 text-amber-700">
                          <Target className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs text-muted-foreground">Pipeline</div>
                          <div className="mt-0.5 text-sm font-medium break-words">
                            {campaign.pipelines?.name || "-"}
                          </div>
                        </div>
                      </div>

                      {/* Stage */}
                      <div className="flex items-start gap-3">
                        <div className="shrink-0 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-orange-100 bg-orange-50 text-orange-700">
                          <Activity className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs text-muted-foreground">Stage</div>
                          <div className="mt-0.5 text-sm font-medium break-words">
                            {campaign.stages?.name || "-"}
                          </div>
                        </div>
                      </div>

                      {/* Leads (CRM) */}
                      <div className="flex items-start gap-3">
                        <div className="shrink-0 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-violet-100 bg-violet-50 text-violet-700">
                          <Users className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs text-muted-foreground">Leads (CRM)</div>
                          <div className="mt-0.5 text-sm font-medium break-words">
                            {internalCampaignLoading ? "Loading…" : String(crmLeadCount)}
                          </div>
                          {internalCampaignError || syncLeadsError ? (
                            <div className="mt-1 text-xs text-red-600">
                              {internalCampaignError || syncLeadsError}
                            </div>
                          ) : (
                            <div className="mt-1 text-xs text-muted-foreground">
                              Matches the lead count shown in the overview.
                            </div>
                          )}
                        </div>
                        <div className="shrink-0 flex items-center gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-8 px-2 gap-2"
                            disabled={internalCampaignLoading}
                            onClick={() => fetchInternalCampaign()}
                            title="Refresh lead count"
                          >
                            <RefreshCw
                              className={internalCampaignLoading ? "h-3 w-3 animate-spin" : "h-3 w-3"}
                            />
                            Refresh
                          </Button>

                          <Button
                            type="button"
                            size="sm"
                            variant="default"
                            className="h-8 px-2 gap-2"
                            disabled={syncingLeads}
                            onClick={() => syncLeadsNow()}
                            title="Sync leads now (pull latest from Meta)"
                          >
                            <RefreshCw className={syncingLeads ? "h-3 w-3 animate-spin" : "h-3 w-3"} />
                            Sync Leads
                          </Button>
                        </div>
                      </div>

                      <Separator />

                      {/* Period */}
                      <div className="flex items-start gap-3">
                        <div className="shrink-0 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-rose-100 bg-rose-50 text-rose-700">
                          <Calendar className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs text-muted-foreground">Campaign Period</div>
                          <div className="mt-1 space-y-1 text-sm">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-muted-foreground">Start:</span>
                              <span className="font-medium">{formatGermanDateTime(campaignPeriodStart)}</span>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-muted-foreground">End:</span>
                              <span className="font-medium">{formatGermanDateTime(campaignPeriodStop)}</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </TabsContent>

                  <TabsContent value="campaigns" className="space-y-4">
              {selectedMetaCampaign ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setSelectedMetaCampaign(null)
                          setLeads([])
                          setLeadsError(null)
                        }}
                        className="gap-2"
                      >
                        <ArrowLeft className="h-4 w-4" />
                        Back to Campaigns
                      </Button>

                      <div className="text-sm font-medium text-muted-foreground">
                        {selectedMetaCampaign.name} - Leads
                      </div>
                    </div>
                  </div>

                  {leadsLoading ? (
                    <div className="flex items-center justify-center py-14">
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Loading leads...
                      </div>
                    </div>
                  ) : leadsError ? (
                    <div className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                      {leadsError}
                    </div>
                  ) : leads.length === 0 ? (
                    <div className="rounded-lg border p-10 text-center text-sm text-muted-foreground">
                      No leads available
                    </div>
                  ) : (
                    <Card className="border-0 shadow-none bg-transparent">
                      <CardHeader className="px-0 pt-0">
                        <CardTitle className="text-base flex items-center justify-between gap-3">
                          <span>Leads</span>
                          <Badge
                            variant="outline"
                            className="h-5 border-sky-200 bg-sky-100 px-2 text-xs text-sky-700 hover:bg-sky-100"
                          >
                            CRM Leads: {crmLeadCount} · Meta Leads: {leads.length}
                          </Badge>
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="px-0">
                        {(() => {
                          // Build a grid-template so ALL columns always fit the modal width (no horizontal scroll).
                          // Columns shrink as needed and content wraps.
                          const template = [
                            "minmax(0, 1.1fr)", // Lead
                            "minmax(0, 1.6fr)", // Email/Phone
                            "minmax(0, 1fr)", // Created
                            "minmax(0, 1fr)", // Pipeline
                            ...leadAnswerColumns.map(() => "minmax(0, 1fr)"),
                            "minmax(0, 0.35fr)", // Platform
                          ].join(" ")

                          const Cell = ({
                            children,
                            className,
                            title,
                          }: {
                            children: React.ReactNode
                            className?: string
                            title?: string
                          }) => (
                            <div
                              className={
                                "px-2 py-2 border-r last:border-r-0 text-[12px] leading-snug break-words " +
                                (className || "")
                              }
                              title={title}
                            >
                              {children}
                            </div>
                          )

                          return (
                            <div className="rounded-md border overflow-hidden">
                              <div className="max-h-[520px] overflow-y-auto">
                                <div
                                  className="grid sticky top-0 z-10 bg-background border-b"
                                  style={{ gridTemplateColumns: template }}
                                >
                                  <Cell className="font-semibold text-muted-foreground">Lead</Cell>
                                  <Cell className="font-semibold text-muted-foreground">Email &amp; Phone</Cell>
                                  <Cell className="font-semibold text-muted-foreground">Created</Cell>
                                  <Cell className="font-semibold text-muted-foreground">Pipeline</Cell>
                                  {leadAnswerColumns.map((c) => (
                                    <Cell key={c.key} className="font-semibold text-muted-foreground" title={c.label}>
                                      {c.label}
                                    </Cell>
                                  ))}
                                  <Cell className="font-semibold text-muted-foreground text-right">Pl.</Cell>
                                </div>

                                {leads.map((lead) => {
                                  const email = extractLeadField(lead, "email") || "-"
                                  const phone =
                                    extractLeadField(lead, "phone_number") ||
                                    extractLeadField(lead, "phone") ||
                                    "-"
                                  const platform = normalizePlatformLabel(lead.platform)

                                  const additionalAnswers = (lead.field_data || []).reduce<Record<string, string>>(
                                    (acc, f) => {
                                      if (!f?.name) return acc
                                      const nk = normalizeLeadAnswerKey(f.name)
                                      if (!nk) return acc
                                      if (reservedLeadAnswerKeys.has(nk)) return acc

                                      acc[nk] = (f.values || []).join(", ") || "-"
                                      return acc
                                    },
                                    {},
                                  )

                                  return (
                                    <div
                                      key={lead.id}
                                      className="grid border-b last:border-b-0 bg-background"
                                      style={{ gridTemplateColumns: template }}
                                    >
                                      <Cell className="font-medium" title={extractLeadName(lead)}>
                                        {extractLeadName(lead)}
                                      </Cell>
                                      <Cell>
                                        <div className="space-y-0.5">
                                          <div className="break-words" title={email}>
                                            {email}
                                          </div>
                                          <div className="text-muted-foreground break-words" title={phone}>
                                            {phone}
                                          </div>
                                        </div>
                                      </Cell>
                                      <Cell className="whitespace-nowrap">
                                        {formatGermanDateTime(lead.created_time)}
                                      </Cell>
                                      <Cell className="whitespace-nowrap">
                                        {campaign.pipelines?.name || "-"}
                                      </Cell>
                                      {leadAnswerColumns.map((c) => (
                                        <Cell key={c.key}>{additionalAnswers[c.key] ?? "-"}</Cell>
                                      ))}
                                      <Cell className="text-right">
                                        <div className="inline-flex justify-end"> <PlatformIcon platform={platform} /> </div>
                                      </Cell>
                                    </div>
                                  )
                                })}
                              </div>
                            </div>
                          )
                        })()}
                      </CardContent>
                    </Card>
                  )}
                </div>
              ) : (
                <>
                  {campaignsError && (
                    <div className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                      {campaignsError}
                    </div>
                  )}

                  {campaignsLoading ? (
                    <div className="flex items-center justify-center py-10">
                      <Loader2 className="h-5 w-5 animate-spin" />
                    </div>
                  ) : accountCampaigns.length === 0 ? (
                    <div className="rounded-lg border p-10 text-center text-sm text-muted-foreground">
                      No campaigns found
                    </div>
                  ) : (
                    <Card className="border-0 shadow-none bg-transparent">
                      <CardHeader className="px-0 pt-0">
                        <CardTitle className="text-base flex items-center justify-between gap-3">
                          <span>Campaigns</span>
                          <Badge
                            variant="outline"
                            className="h-5 border-sky-200 bg-sky-100 px-2 text-xs text-sky-700 hover:bg-sky-100"
                          >
                            Total Campaigns: {accountCampaigns.length}
                          </Badge>
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="px-0">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Campaign Name</TableHead>
                              <TableHead>Created At</TableHead>
                              <TableHead className="text-right">Actions</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {accountCampaigns.map((c) => (
                              <TableRow key={c.id}>
                                <TableCell className="font-medium">{c.name}</TableCell>
                                <TableCell>{formatGermanDateTime(c.created_time)}</TableCell>
                                <TableCell className="text-right">
                                  <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                      <Button variant="ghost" size="icon" aria-label="Actions">
                                        <MoreVertical className="h-4 w-4" />
                                      </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end">
                                      <DropdownMenuItem
                                        onClick={() => {
                                          setSelectedMetaCampaign(c)
                                        }}
                                      >
                                        Leads
                                      </DropdownMenuItem>
                                    </DropdownMenuContent>
                                  </DropdownMenu>
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </CardContent>
                    </Card>
                  )}
                </>
              )}
            </TabsContent>

                  <TabsContent value="kpis" className="space-y-6">
              {campaignKpisError ? (
                <div className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                  {campaignKpisError}
                </div>
              ) : null}

              {/* Performance KPIs overview (all campaigns) */}
              {campaignsLoading ? (
                <div className="flex items-center justify-center py-10">
                  <Loader2 className="h-5 w-5 animate-spin" />
                </div>
              ) : accountCampaigns.length === 0 ? (
                <div className="rounded-lg border p-10 text-center text-sm text-muted-foreground">
                  No campaigns found
                </div>
              ) : (
                <Card className="border-0 shadow-none bg-transparent">
                  <CardHeader className="px-0 pt-0">
                    <CardTitle className="text-base flex items-center justify-between gap-3">
                      <span>Performance KPIs</span>
                      <div className="flex items-center gap-2">
                        {campaignKpisLoading ? (
                          <Badge variant="outline" className="h-5 px-2 text-xs">
                            <span className="inline-flex items-center gap-2">
                              <Loader2 className="h-3 w-3 animate-spin" />
                              {(() => {
                                const total = accountCampaigns.length
                                const loaded = accountCampaigns.reduce((acc, c) => {
                                  const v = c?.id ? campaignKpiById[c.id] : undefined
                                  return acc + (v !== undefined ? 1 : 0)
                                }, 0)
                                return `Loading ${loaded}/${total}`
                              })()}
                            </span>
                          </Badge>
                        ) : (
                          <Badge
                            variant="outline"
                            className="h-5 border-sky-200 bg-sky-100 px-2 text-xs text-sky-700 hover:bg-sky-100"
                          >
                            Campaigns: {accountCampaigns.length}
                          </Badge>
                        )}

                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-7 px-2 gap-2"
                          onClick={() => {
                            setCampaignKpiById({})
                            campaignKpiByIdRef.current = {}
                            setCampaignKpiErrorById({})
                            campaignKpiInFlightRef.current.clear()
                            setCampaignKpisError(null)
                            setCampaignKpisReloadKey((v) => v + 1)
                          }}
                        >
                          <RefreshCw className="h-3 w-3" />
                          Reload
                        </Button>
                      </div>
                    </CardTitle>
                    <div className="text-xs text-muted-foreground">
                      Scroll to see all campaigns and KPIs.
                    </div>
                  </CardHeader>
                  <CardContent className="px-0">
                    <div className="max-h-[420px] overflow-auto rounded-md">
                      <Table className="w-full table-fixed text-xs">
                          <TableHeader>
                            <TableRow>
                              <TableHead className="sticky top-0 z-10 bg-background px-2 py-2 whitespace-nowrap w-[240px]">
                                Campaign
                              </TableHead>
                              <TableHead className="sticky top-0 z-10 bg-background px-2 py-2 text-right whitespace-nowrap w-[96px]">
                                Spend
                              </TableHead>
                              <TableHead className="sticky top-0 z-10 bg-background px-2 py-2 text-right whitespace-nowrap w-[70px]">
                                Clicks
                              </TableHead>
                              <TableHead className="sticky top-0 z-10 bg-background px-2 py-2 text-right whitespace-nowrap w-[70px]">
                                CPC
                              </TableHead>
                              <TableHead className="sticky top-0 z-10 bg-background px-2 py-2 text-right whitespace-nowrap w-[100px]">
                                Impr.
                              </TableHead>
                              <TableHead className="sticky top-0 z-10 bg-background px-2 py-2 text-right whitespace-nowrap w-[80px]">
                                CPM
                              </TableHead>
                              <TableHead className="sticky top-0 z-10 bg-background px-2 py-2 text-right whitespace-nowrap w-[70px]">
                                CTR
                              </TableHead>
                              <TableHead className="sticky top-0 right-0 z-20 bg-background px-2 py-2 text-right whitespace-nowrap w-[56px]">
                                
                              </TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {accountCampaigns.map((c) => {
                              const row = campaignKpiById[c.id]
                              const loadingCell = campaignKpisLoading && row === undefined

                              const spend = row?.spend
                              const clicks = row?.clicks
                              const impressions = row?.impressions

                              const cpm = row?.cpm ? formatCurrency(row.cpm) : calculateCPM(spend, impressions)

                              return (
                                <TableRow key={c.id}>
                                  <TableCell className="font-medium px-2 py-2">
                                    <div className="truncate" title={c.name}>
                                      {c.name}
                                    </div>
                                  </TableCell>
                                  <TableCell className="px-2 py-2 text-right tabular-nums whitespace-nowrap">
                                    {loadingCell ? (
                                      <span className="inline-flex items-center justify-end gap-2 text-muted-foreground">
                                        <Loader2 className="h-3 w-3 animate-spin" />
                                        Loading
                                      </span>
                                    ) : row ? (
                                      formatCurrency(spend)
                                    ) : (
                                      "-"
                                    )}
                                  </TableCell>
                                  <TableCell className="px-2 py-2 text-right tabular-nums whitespace-nowrap">
                                    {loadingCell ? "…" : row ? formatNumber(clicks) : "-"}
                                  </TableCell>
                                  <TableCell className="px-2 py-2 text-right tabular-nums whitespace-nowrap">
                                    {loadingCell ? "…" : row ? calculateCPC(spend, clicks) : "-"}
                                  </TableCell>
                                  <TableCell className="px-2 py-2 text-right tabular-nums whitespace-nowrap">
                                    {loadingCell ? "…" : row ? formatNumber(impressions) : "-"}
                                  </TableCell>
                                  <TableCell className="px-2 py-2 text-right tabular-nums whitespace-nowrap">
                                    {loadingCell ? "…" : row ? cpm : "-"}
                                  </TableCell>
                                  <TableCell className="px-2 py-2 text-right tabular-nums whitespace-nowrap">
                                    {loadingCell ? "…" : row ? formatPercent(row.ctr) : "-"}
                                  </TableCell>
                                  <TableCell className="sticky right-0 z-10 bg-background px-1 py-1 text-right">
                                    <DropdownMenu>
                                      <DropdownMenuTrigger asChild>
                                        <Button variant="ghost" size="icon" aria-label="Actions" className="h-8 w-8">
                                          <MoreVertical className="h-4 w-4" />
                                        </Button>
                                      </DropdownMenuTrigger>
                                      <DropdownMenuContent align="end">
                                        <DropdownMenuItem
                                          onClick={async () => {
                                            setKpiDetailsCampaign(c)
                                            setKpiDetailsOpen(true)

                                            // Ensure KPI data exists for the details view
                                            if (!Object.prototype.hasOwnProperty.call(
                                              campaignKpiByIdRef.current,
                                              c.id,
                                            )) {
                                              const r = await fetchCampaignInsightsRow(c.id)
                                              setCampaignKpiById((prev) => ({ ...prev, [c.id]: r }))
                                            }
                                          }}
                                        >
                                          View KPI details
                                        </DropdownMenuItem>
                                      </DropdownMenuContent>
                                    </DropdownMenu>
                                  </TableCell>
                                </TableRow>
                              )
                            })}
                          </TableBody>
                        </Table>
                    </div>
                  </CardContent>
                </Card>
              )}

            </TabsContent>
              </div>
            </Tabs>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={kpiDetailsOpen}
        onOpenChange={(open) => {
          setKpiDetailsOpen(open)
          if (!open) {
            setKpiDetailsCampaign(null)
            setKpiDetailsRefreshing(false)
            setKpiDetailsRefreshError(null)
            setKpiDetailsRefreshedAt(null)
          }
        }}
      >
        <DialogContent className="!w-[96vw] !max-w-5xl max-h-[82vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Performance KPI Details</DialogTitle>
          </DialogHeader>

          {kpiDetailsCampaign ? (
            (() => {
              const row = campaignKpiById[kpiDetailsCampaign.id]

              if (row === undefined) {
                return (
                  <div className="flex items-center justify-center py-14">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Loading KPI details...
                    </div>
                  </div>
                )
              }

              if (!row) {
                return (
                  <div className="rounded-lg border bg-background p-6 text-sm text-muted-foreground">
                    No KPI data is available for this campaign.
                  </div>
                )
              }

              const cpm = row.cpm ? formatCurrency(row.cpm) : calculateCPM(row.spend, row.impressions)

              return (
                <div className="space-y-6">
                  <div className="rounded-lg border p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="text-sm font-medium">{kpiDetailsCampaign.name}</div>
                        <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            {row.date_start} to {row.date_stop}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        {kpiDetailsRefreshError ? (
                          <div className="text-xs text-red-600">{kpiDetailsRefreshError}</div>
                        ) : kpiDetailsRefreshedAt ? (
                          <div className="text-xs text-muted-foreground">
                            Updated {new Date(kpiDetailsRefreshedAt).toLocaleString("de-DE")}
                          </div>
                        ) : null}

                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={kpiDetailsRefreshing}
                          onClick={async () => {
                            setKpiDetailsRefreshing(true)
                            setKpiDetailsRefreshError(null)

                            try {
                              const response = await api.get(
                                `/meta-graph/campaigns/${kpiDetailsCampaign.id}/insights`,
                              )
                              const rows = Array.isArray(response.data)
                                ? (response.data as MetaCampaignInsights)
                                : []
                              const refreshed = rows && rows.length > 0 ? rows[0] : null

                              setCampaignKpiById((prev) => ({
                                ...prev,
                                [kpiDetailsCampaign.id]: refreshed,
                              }))
                              setKpiDetailsRefreshedAt(new Date().toISOString())
                            } catch (err: any) {
                              setKpiDetailsRefreshError(
                                err?.response?.data?.message || err?.message || "Refresh failed",
                              )
                            } finally {
                              setKpiDetailsRefreshing(false)
                            }
                          }}
                          className="gap-2"
                        >
                          <RefreshCw className={kpiDetailsRefreshing ? "h-3 w-3 animate-spin" : "h-3 w-3"} />
                          Refresh
                        </Button>
                      </div>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-sm font-semibold text-gray-700 mb-3">KPIs</h3>
                    <div className="grid grid-cols-2 gap-3 xsm:grid-cols-1">
                      <div className="bg-gradient-to-br from-green-50 to-green-100 border border-green-200 rounded-lg p-4">
                        <div className="flex items-center gap-2 mb-2">
                          <Euro className="w-5 h-5 text-green-600" />
                          <span className="text-xs font-medium text-green-700">TOTAL SPEND</span>
                        </div>
                        <div className="text-xl font-bold text-green-900">{formatCurrency(row.spend)}</div>
                      </div>

                      <div className="bg-gradient-to-br from-blue-50 to-blue-100 border border-blue-200 rounded-lg p-4">
                        <div className="flex items-center gap-2 mb-2">
                          <MousePointer className="w-5 h-5 text-blue-600" />
                          <span className="text-xs font-medium text-blue-700">CLICKS</span>
                        </div>
                        <div className="text-xl font-bold text-blue-900">{formatNumber(row.clicks)}</div>
                        <div className="text-xs text-blue-600 mt-1">CPC: {calculateCPC(row.spend, row.clicks)}</div>
                      </div>

                      <div className="bg-gradient-to-br from-purple-50 to-purple-100 border border-purple-200 rounded-lg p-4">
                        <div className="flex items-center gap-2 mb-2">
                          <Eye className="w-5 h-5 text-purple-600" />
                          <span className="text-xs font-medium text-purple-700">IMPRESSIONS</span>
                        </div>
                        <div className="text-xl font-bold text-purple-900">{formatNumber(row.impressions)}</div>
                        <div className="text-xs text-purple-600 mt-1">CPM: {cpm}</div>
                      </div>

                      <div className="bg-gradient-to-br from-orange-50 to-orange-100 border border-orange-200 rounded-lg p-4">
                        <div className="flex items-center gap-2 mb-2">
                          <TrendingUp className="w-5 h-5 text-orange-600" />
                          <span className="text-xs font-medium text-orange-700">CLICK RATE</span>
                        </div>
                        <div className="text-xl font-bold text-orange-900">{formatPercent(row.ctr)}</div>
                        <div className="text-xs text-orange-600 mt-1">CTR</div>
                      </div>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-sm font-semibold text-gray-700 mb-3">Audience & Cost</h3>
                    <div className="grid grid-cols-3 gap-3 xsm:grid-cols-1">
                      <div className="bg-gradient-to-br from-indigo-50 to-indigo-100 border border-indigo-200 rounded-lg p-3">
                        <div className="flex items-center gap-1 mb-1">
                          <Users className="w-4 h-4 text-indigo-600" />
                          <span className="text-xs font-medium text-indigo-700">REACH</span>
                        </div>
                        <div className="text-lg font-bold text-indigo-900">{formatNumber(row.reach)}</div>
                        <div className="text-xs text-indigo-600">Unique Users</div>
                      </div>

                      <div className="bg-gradient-to-br from-pink-50 to-pink-100 border border-pink-200 rounded-lg p-3">
                        <div className="flex items-center gap-1 mb-1">
                          <BarChart3 className="w-4 h-4 text-pink-600" />
                          <span className="text-xs font-medium text-pink-700">FREQUENCY</span>
                        </div>
                        <div className="text-lg font-bold text-pink-900">{formatFrequency(row.frequency)}</div>
                        <div className="text-xs text-pink-600">Avg/User</div>
                      </div>

                      <div className="bg-gradient-to-br from-red-50 to-red-100 border border-red-200 rounded-lg p-3">
                        <div className="flex items-center gap-1 mb-1">
                          <Target className="w-4 h-4 text-red-600" />
                          <span className="text-xs font-medium text-red-700">COST/LEAD</span>
                        </div>
                        <div className="text-lg font-bold text-red-900">{formatCurrency(row.cpp)}</div>
                        <div className="text-xs text-red-600">CPP</div>
                      </div>
                    </div>
                  </div>
                </div>
              )
            })()
          ) : (
            <div className="text-sm text-muted-foreground">No campaign selected.</div>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
