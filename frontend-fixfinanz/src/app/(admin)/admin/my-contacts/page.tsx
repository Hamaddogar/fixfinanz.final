// app/admin/my-contacts/page.tsx
"use client";

import React, { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "@/redux/store";
import {
  fetchCustomersWithAdditionalData,
  removeCustomerFromPipeline,
} from "@/redux/slices/customersSlice";
import { toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import ContactModal from "../../components/Contact/ContactModal";
import ImportContactModal from "../../components/pipeline/ImportContactModel";
import ViewEditContactModal from "../../components/pipeline/ContactModel";
import { fetchPipelines } from "@/redux/slices/pipelineSlice";
import { fetchUsersByConsultant } from "@/redux/slices/usersSlice";
import { fetchStagesByPipeline } from "@/redux/slices/stageSlice";
import {
  ChevronDown,
  Eye,
  Filter as FilterIcon,
  MoreVertical,
  Pencil,
  Search,
  Trash2,
  User as UserIcon,
  UserPlus,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
// Reusing the FilterButton component from your code
interface FilterButtonProps {
  icon: React.ReactNode;
  label: string;
  items: Array<{
    label: string;
    value: string;
  }>;
  onSelect: (value: string) => void;
  isActive?: boolean;
  activeValue?: string;
}

const FilterButton: React.FC<FilterButtonProps> = ({
  icon,
  label,
  items,
  onSelect,
  isActive = false,
  activeValue,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const handleItemClick = (value: string) => {
    onSelect(value);
    setIsOpen(false);
  };

  const activeItem = items.find((item) => item.value === activeValue);
  const buttonLabel = activeItem ? activeItem.label : label;

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`px-4 py-2.5 rounded-lg flex items-center gap-2 transition-all duration-200 text-sm font-medium shadow-sm ${
          isActive
            ? "bg-[#002d51] text-white border-2 border-[#004080] shadow-md transform scale-[1.02]"
            : "bg-white text-[#002d51] border border-[#002d51] hover:bg-[#f8fafc] hover:border-[#004080]"
        }`}
      >
        <span className="text-base">{icon}</span>
        <span className="whitespace-nowrap">{buttonLabel}</span>
        <ChevronDown
          className={`h-4 w-4 transition-transform duration-200 ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </button>

      {isOpen && (
        <div className="absolute left-0 mt-2 w-full min-w-[200px] bg-white rounded-lg shadow-xl z-20 border border-gray-200 overflow-hidden">
          <div className="py-2">
            {items.map((item, index) => (
              <div
                key={index}
                onClick={() => handleItemClick(item.value)}
                className={`px-4 py-3 hover:bg-[#f8fafc] cursor-pointer transition-colors duration-150 text-sm ${
                  activeValue === item.value
                    ? "bg-[#002d51] text-white font-medium"
                    : "text-gray-700 hover:text-[#002d51]"
                }`}
              >
                {item.label}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

// Contact interface
interface Contact {
  // Primary user identifier (users.id) when available; falls back to customers.user_id
  id: string;
  // Related customer identifier (customers.id) used for customer-specific APIs (status, invitation, pipeline removal)
  customerId?: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  customerType: "lead" | "user";
  // Lead classification (normal/ceo/advisor). Only meaningful for customerType="lead".
  leadType?: "normal" | "ceo" | "advisor";
  pipeline: string;
  pipelineId?: string;
  stageId?: string;
  stageName?: string;
  source: string;
  lastLogin: string | null;
  assignedAdvisor: string;
  company?: string;
  notes?: string;
  status?: string;
  createdAt?: string;
  updatedAt?: string;
  additional_data?: any;
}

// Deduplicate contacts so each real person appears only once in the list,
// even if the backend returns multiple technical rows (e.g. from Meta leads
// or multiple customer_stage records). We use a stable key based on
// normalized phone/email and fall back to customerId/id.
const dedupeContacts = (input: Contact[]): Contact[] => {
  const normalizePhoneForKey = (phone?: string | null) =>
    (phone || "").toString().replace(/\D/g, "");

  const pickBetterString = (a: string | undefined, b: string | undefined) => {
    const av = String(a ?? "").trim();
    const bv = String(b ?? "").trim();
    const badA = !av || av === "-";
    const badB = !bv || bv === "-";
    if (badA && !badB) return bv;
    if (!badA && badB) return av;
    return av || bv;
  };

  const merge = (existing: Contact, incoming: Contact): Contact => {
    return {
      ...existing,
      ...incoming,
      // Prefer non-empty strings
      firstName: pickBetterString(existing.firstName, incoming.firstName),
      lastName: pickBetterString(existing.lastName, incoming.lastName),
      email: pickBetterString(existing.email, incoming.email),
      phone: pickBetterString(existing.phone, incoming.phone),
      pipeline: pickBetterString(existing.pipeline, incoming.pipeline),
      // Prefer IDs if present
      customerId: existing.customerId || incoming.customerId,
      pipelineId: existing.pipelineId || incoming.pipelineId,
      stageName: existing.stageName || incoming.stageName,
      // Preserve leadType if either row has it
      leadType: existing.leadType || incoming.leadType,
      // Preserve status/createdAt if present
      status: existing.status || incoming.status,
      createdAt: existing.createdAt || incoming.createdAt,
      updatedAt: existing.updatedAt || incoming.updatedAt,
    };
  };

  const byKey = new Map<string, Contact>();

  for (const contact of input) {
    const phoneKey = normalizePhoneForKey(contact.phone);
    const emailKey = (contact.email || "").toString().toLowerCase().trim();
    const fallbackKey = contact.customerId || contact.id;
    const key = phoneKey || emailKey || fallbackKey;

    if (!key) {
      // If we truly have no stable identifier, keep the row using a synthetic key
      // based on its position. This should be extremely rare.
      const syntheticKey = `synthetic-${byKey.size}`;
      if (!byKey.has(syntheticKey)) {
        byKey.set(syntheticKey, contact);
      }
      continue;
    }

    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, contact);
    } else {
      byKey.set(key, merge(existing, contact));
    }
  }

  return Array.from(byKey.values());
};

// Helper to parse Meta additional_data and flatten field_data so
// name-related keys (full_name, first_name, etc.) are accessible.
const parseAdditionalData = (data: any) => {
  if (!data) return {};

  const flattenFieldData = (obj: any) => {
    if (!obj || typeof obj !== "object") return obj;
    const fieldArray = (obj as any).field_data;
    if (!Array.isArray(fieldArray)) return obj;

    const flat: Record<string, unknown> = {};
    for (const entry of fieldArray) {
      if (!entry || typeof entry !== "object") continue;
      const name = (entry as any).name as string | undefined;
      const values = (entry as any).values as unknown[] | undefined;
      if (!name) continue;
      const value = Array.isArray(values) && values.length > 0 ? values[0] : undefined;
      if (value !== undefined && value !== null && value !== "") {
        flat[name] = value;
      }
    }

    return { ...obj, ...flat };
  };

  try {
    // If it's already an object, return it (after flattening Meta-style field_data)
    if (typeof data === "object" && data !== null) {
      return flattenFieldData(data);
    }

    // If it's a string, try to parse it (handle multiple levels of escaping)
    if (typeof data === "string") {
      let parsedData: any = data;

      try {
        parsedData = JSON.parse(data);
        if (typeof parsedData === "object") {
          return flattenFieldData(parsedData);
        }
      } catch {
        try {
          const unescaped = data
            .replace(/\\\\/g, "\\")
            .replace(/\\"/g, '"');

          parsedData = JSON.parse(unescaped);
          if (typeof parsedData === "object") {
            return flattenFieldData(parsedData);
          }
        } catch {
          try {
            const moreUnescaped = data
              .replace(/\\\\\\\\/g, "\\")
              .replace(/\\\\"/g, '"')
              .replace(/\\u([0-9a-fA-F]{4})/g, (match, code) => {
                return String.fromCharCode(parseInt(code, 16));
              });

            parsedData = JSON.parse(moreUnescaped);
            return flattenFieldData(parsedData);
          } catch (finalError) {
            console.warn("Failed to parse additional_data after all attempts:", finalError);
            console.warn("Original data:", data);
            return {};
          }
        }
      }
    }

    return {};
  } catch (error) {
    console.warn("Failed to parse additional_data:", error);
    console.warn("Data:", data);
    return {};
  }
};

// Helper to derive a stable first/last name for a contact using both
// the base user/customer names and Meta additional_data.
const deriveContactName = (
  user: { first_name?: string | null; last_name?: string | null },
  additionalData: any
) => {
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
  const safeToString = (val: unknown): string => {
    if (typeof val === "string") return val;
    if (typeof val === "number") return String(val);
    return "";
  };

  const normalizeRawName = (raw: unknown): string => {
    const s = safeToString(raw).trim();
    if (!s) return "";
    const lower = s.toLowerCase().replace(/[.\s_-]+/g, " ").trim();
    // Treat obvious placeholders as "no name" so Meta data can override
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

  const getFromAdditional = (keys: string[]): string => {
    if (!additionalData || typeof additionalData !== "object") return "";
    for (const key of keys) {
      if (
        Object.prototype.hasOwnProperty.call(additionalData, key) &&
        (additionalData as any)[key] !== undefined &&
        (additionalData as any)[key] !== null &&
        (additionalData as any)[key] !== ""
      ) {
        return safeToString((additionalData as any)[key]);
      }
    }
    return "";
  };

  // Direct values from the user row (but ignore placeholders like "Unknown")
  const directFirst = normalizeRawName(user.first_name);
  const directLast = normalizeRawName(user.last_name);

  // Fallbacks from additional_data
  const adFirst = normalizeRawName(getFromAdditional([
    "first_name",
    "firstname",
    "First Name",
    "first-name",
    "vorname",
    "Vorname",
  ]));
  const adLast = normalizeRawName(getFromAdditional([
    "last_name",
    "lastname",
    "Last Name",
    "last-name",
    "nachname",
    "Nachname",
  ]));
  const full = normalizeRawName(getFromAdditional([
    "full_name",
    "fullname",
    "Full Name",
    "Full name",
    "full name",
    "full-name",
    "name",
    "Name",
  ]));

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

  const firstName = (directFirst || adFirst || firstFromFull || "").trim();
  const lastName = (directLast || adLast || lastFromFull || "").trim();

  return { firstName, lastName };
};

// Minimal shape expected by ViewEditContactModal
interface ViewContact {
  id: string;
  firstName: string;
  lastName: string;
  company: string;
  phone: string;
  email: string;
  lead_type?: "normal" | "ceo" | "advisor";
  stage: string;
  leadSource: string;
  createdAt: string;
  updatedAt?: string;
  pipeline_id: string;
  stage_id: string;
  user?: { id: string };
  lead_email?: string;
  lead_phone?: string;
  platform?: string;
  additional_data?: any;
  customer: {
    id: string;
    company_name: string | null;
    website: string;
    status: string;
    lead_type?: "normal" | "ceo" | "advisor";
    platform?: string;
    additional_data?: any;
  };
}

const MyContactsPage: React.FC = () => {
  const dispatch = useDispatch<AppDispatch>();
  const { customers } = useSelector((state: RootState) => state.customers);
  const usersLoading = useSelector((state: RootState) => state.users.isLoading);
  const { user } = useSelector((state: RootState) => state.auth);
  const usersByConsultant = useSelector(
    (state: RootState) => state.users.users
  );
  const totalBackendContacts = useSelector(
    (state: RootState) => state.users.totalUsers
  );
  const router = useRouter();

  type LocalFilters = {
    page: number;
    limit: number;
    customerType?: string;
    pipeline?: string;
    stage?: string;
    source?: string;
  };
  const [searchTerm, setSearchTerm] = useState("");
  const [localFilters, setLocalFilters] = useState<LocalFilters>({
    page: 1,
    limit: 20,
  });
  const mapCustomerTypeToBackend = (value?: string) => {
    if (!value) return undefined;
    if (value === "lead-ceo" || value === "lead-kunden") return "lead";
    return value;
  };
  const matchesCustomerTypeFilter = (contact: Contact, value?: string) => {
    if (!value || value === "all") return true;
    if (value === "user") return contact.customerType === "user";
    if (value === "lead") return contact.customerType === "lead";
    if (value === "lead-ceo") {
      return (
        contact.customerType === "lead" &&
        String(contact.leadType || "")
          .trim()
          .toLowerCase()
          .includes("ceo")
      );
    }
    if (value === "lead-kunden") {
      return (
        contact.customerType === "lead" &&
        !String(contact.leadType || "")
          .trim()
          .toLowerCase()
          .includes("ceo")
      );
    }
    return contact.customerType === value;
  };

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [isViewOpen, setIsViewOpen] = useState(false);
  const [selectedForView, setSelectedForView] = useState<ViewContact | null>(
    null
  );

  // Local contacts derived from Redux
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [filteredContacts, setFilteredContacts] = useState<Contact[]>([]);
  const [pageItems, setPageItems] = useState<Contact[]>([]);

  // Keep the open modal in sync with the latest contact data so that changes
  // persisted in another view (e.g. Pipeline) are reflected after a refetch.
  useEffect(() => {
    if (!selectedForView || !isViewOpen) return;
    const fresh = contacts.find((c) => c.id === selectedForView.id);
    if (!fresh) return;
    // Only update if the source/platform actually changed
    if (fresh.source !== selectedForView.platform) {
      setSelectedForView((prev) =>
        prev
          ? {
              ...prev,
              platform: fresh.source,
              leadSource: fresh.source,
              customer: {
                ...prev.customer,
                platform: fresh.source,
              },
            }
          : null,
      );
    }
  }, [contacts, selectedForView?.id, isViewOpen]);

  // Optimistic label fallback: if the backend list endpoints don't return lead_type,
  // remember what the user selected for newly created leads (current session).
  const LEAD_TYPE_HINTS_STORAGE_KEY = "fixfinanz.my-contacts.lead-type-hints.v1";

  const readLeadTypeHints = (): {
    byEmail: Record<string, Contact["leadType"]>;
    byPhone: Record<string, Contact["leadType"]>;
  } => {
    try {
      const raw = localStorage.getItem(LEAD_TYPE_HINTS_STORAGE_KEY);
      if (!raw) return { byEmail: {}, byPhone: {} };
      const parsed = JSON.parse(raw);
      const byEmail = (parsed?.byEmail && typeof parsed.byEmail === "object")
        ? (parsed.byEmail as Record<string, Contact["leadType"]>)
        : {};
      const byPhone = (parsed?.byPhone && typeof parsed.byPhone === "object")
        ? (parsed.byPhone as Record<string, Contact["leadType"]>)
        : {};
      return { byEmail, byPhone };
    } catch {
      return { byEmail: {}, byPhone: {} };
    }
  };

  const initialHints = readLeadTypeHints();

  const [createdLeadTypeByEmail, setCreatedLeadTypeByEmail] = useState<
    Record<string, Contact["leadType"]>
  >(initialHints.byEmail);
  const [createdLeadTypeByPhone, setCreatedLeadTypeByPhone] = useState<
    Record<string, Contact["leadType"]>
  >(initialHints.byPhone);

  useEffect(() => {
    try {
      localStorage.setItem(
        LEAD_TYPE_HINTS_STORAGE_KEY,
        JSON.stringify({ byEmail: createdLeadTypeByEmail, byPhone: createdLeadTypeByPhone }),
      );
    } catch {
      // ignore
    }
  }, [createdLeadTypeByEmail, createdLeadTypeByPhone]);

  // Cache derived lead types so they don't "flip" when a later API response
  // omits lead_type/additional_data.
  const leadTypeCacheRef = useRef<Record<string, Contact["leadType"]>>({});

  const { pipelines } = useSelector((state: RootState) => state.pipeline);
  const { stages } = useSelector((state: RootState) => state.stage);

  useEffect(() => {
    dispatch(fetchPipelines());
  }, [dispatch]);

  // Load enriched customer rows (includes additional_data) so we can reliably
  // label special lead types (e.g. Advisor lead) even when other endpoints omit lead_type.
  useEffect(() => {
    if (!user?.id) return;
    void dispatch(fetchCustomersWithAdditionalData({ consultant_id: user.id }));
  }, [dispatch, user?.id]);

  useEffect(() => {
    if (pipelines?.length && localFilters.pipeline) {
      dispatch(fetchStagesByPipeline(localFilters.pipeline));
    }
  }, [pipelines, localFilters.pipeline, dispatch]);

  // Fetch advisor contacts when user/filters change (backend pagination + search)
  // This fetches ALL customers assigned to the consultant (both users and leads)
  // - Users: converted customers (is_converted === true) or those who have logged in
  // - Leads: non-converted customers (is_converted === false) who haven't logged in
  // The customer_type filter is only applied when a specific type is selected
  useEffect(() => {
    if (user?.id) {
      const backendCustomerType = mapCustomerTypeToBackend(localFilters.customerType);
      void dispatch(
        fetchUsersByConsultant({
          consultantId: user.id,
          search: searchTerm,
          page: localFilters.page,
          limit: localFilters.limit,
          pipeline_id: localFilters.pipeline,
          source: localFilters.source,
          customer_type: backendCustomerType, // If undefined, returns both users and leads
        })
      );
    }
  }, [
    dispatch,
    user?.id,
    searchTerm,
    localFilters.page,
    localFilters.limit,
    localFilters.pipeline,
    localFilters.source,
    localFilters.customerType,
  ]);

  // Guard: allow all advisor roles and admin to access My Contacts
  useEffect(() => {
    if (!user || !user.role) return;

    const allowedRoles: string[] = [
      "financial-advisor",
      "premium-financial-advisor",
      "free-financial-advisor",
      "agency-financial-advisor",
      "manager",
      "co-admin",
      "admin",
    ];

    if (!allowedRoles.includes(user.role)) {
      router.push("/not-found");
    }
  }, [user, router]);

  // Map Redux customers to local UI model
  useEffect(() => {
    // If we have no data from either source, return early
    if ((!customers || customers.length === 0) && (!usersByConsultant || usersByConsultant.length === 0))
      return;
    type CustomerApiLite = {
      id?: string;
      user_id?: string | null; // If user_id exists, customer has an account (is a user)
      first_name?: string;
      last_name?: string;
      email?: string;
      phone?: string;
      status?: string;
      is_converted?: boolean;
      platform?: string; // Top-level platform field
      // Lead classification (normal/ceo/advisor). Only meaningful for leads.
      lead_type?: string | null;
      pipeline?: { name?: string } | null;
      pipeline_name?: string;
      source?: string;
      additional_data?: { source?: string } | null;
      last_login?: string | null;
      consultant_id?: string;
      created_at?: string;
      updated_at?: string;
      users?: {
        id: string; // public.users.id (primary user identifier)
        first_name?: string;
        last_name?: string;
        email?: string | null; // User has email (registered user)
        phone?: string | null; // User has phone (registered user)
        lead_email?: string; // Lead has lead_email (not registered)
        lead_phone?: string; // Lead has lead_phone (not registered)
        last_login?: string | null;
        email_verified?: boolean;
        lead_type?: string | null;
      };
      stage?: { pipeline?: { name?: string } };
      // In the users-by-consultant response this holds the real customers row
      // (customers.id, platform, etc.). We prefer this when resolving
      // customer‑specific APIs like invite, status, and pipeline removal.
      customer?: { id?: string; platform?: string; lead_type?: string | null };
      // Some endpoints might expose a top-level customer_id instead of
      // nesting under customer.
      customer_id?: string;
    };
    const arrayA = (customers as unknown as CustomerApiLite[]) || [];
    const arrayB = (usersByConsultant as unknown as CustomerApiLite[]) || [];

    // IMPORTANT: table rows must come ONLY from the server-paginated endpoint.
    // Otherwise page-size can break (e.g. page 2 showing more than selected limit).
    // We still use arrayA only for enrichment lookups.
    const sourceArray: CustomerApiLite[] = arrayB;

    const normalizePhoneForKey = (phone: unknown) =>
      String(phone ?? "")
        .toString()
        .replace(/\D/g, "");

    const enrichByCustomerId = new Map<string, CustomerApiLite>();
    const enrichByUserId = new Map<string, CustomerApiLite>();
    const enrichByEmail = new Map<string, CustomerApiLite>();
    const enrichByPhone = new Map<string, CustomerApiLite>();

    for (const item of arrayA) {
      const cid = String(
        (item as any)?.customer?.id ?? (item as any)?.customer_id ?? item?.id ?? "",
      );
      const uid = String(
        (item as any)?.users?.id ?? (item as any)?.user_id ?? (item as any)?.user?.id ?? "",
      );
      const emailKey = String(
        (item as any)?.lead_email ??
          (item as any)?.email ??
          (item as any)?.users?.lead_email ??
          (item as any)?.users?.email ??
          (item as any)?.user?.lead_email ??
          (item as any)?.user?.email ??
          "",
      )
        .trim()
        .toLowerCase();
      const phoneKey = normalizePhoneForKey(
        (item as any)?.lead_phone ??
          (item as any)?.phone ??
          (item as any)?.users?.lead_phone ??
          (item as any)?.users?.phone ??
          (item as any)?.user?.lead_phone ??
          (item as any)?.user?.phone ??
          "",
      );

      if (cid && cid !== "undefined") enrichByCustomerId.set(cid, item);
      if (uid && uid !== "undefined") enrichByUserId.set(uid, item);
      if (emailKey) enrichByEmail.set(emailKey, item);
      if (phoneKey) enrichByPhone.set(phoneKey, item);
    }

    // Get pipeline name from active filter if stages data is missing
    const activePipeline = localFilters.pipeline && localFilters.pipeline !== "all"
      ? pipelines?.find((p: { id: string | number; name: string }) => String(p.id) === String(localFilters.pipeline))
      : null;
    const activePipelineName = activePipeline?.name || null;
    const activePipelineId = localFilters.pipeline && localFilters.pipeline !== "all"
      ? String(localFilters.pipeline)
      : null;

    // Map all customers to Contact format
    // Both users (converted customers) and leads (non-converted) are included
    const mapped: Contact[] = sourceArray.map((c: CustomerApiLite) => {
      // Get last login info for display
      const nestedLastLogin = c.users?.last_login;
      const topLevelLastLogin = c.last_login;

      // Resolve stable identifiers
      // - userId: public.users.id (primary identity for profile/comprehensive updates)
      // - customerId: customers.id (used by customer APIs like invite, status, pipeline removal)
      const userId = (c.users?.id || c.user_id || c.id || "") as string;
      // IMPORTANT:
      //   In the users-by-consultant payload, `id` often refers to users.id
      //   while the related customers row is nested under `customer.id` or in
      //   a separate `customer_id` field. The invite/status/pipeline APIs all
      //   expect customers.id, so we must prefer those fields and only fall
      //   back to the top-level id when no dedicated customer identifier is
      //   available (e.g. in pure /customers responses).
      const customerId = (
        (c as any)?.customer?.id ||
        (c as any)?.customer_id ||
        c.id ||
        undefined
      ) as string | undefined;

      const emailKeyFromRow = String(
        (c as any)?.lead_email ??
          (c as any)?.email ??
          (c as any)?.users?.lead_email ??
          (c as any)?.users?.email ??
          (c as any)?.user?.lead_email ??
          (c as any)?.user?.email ??
          "",
      )
        .trim()
        .toLowerCase();

      const phoneKeyFromRow = normalizePhoneForKey(
        (c as any)?.lead_phone ??
          (c as any)?.phone ??
          (c as any)?.users?.lead_phone ??
          (c as any)?.users?.phone ??
          (c as any)?.user?.lead_phone ??
          (c as any)?.user?.phone ??
          "",
      );

      const enriched =
        (customerId ? enrichByCustomerId.get(String(customerId)) : undefined) ||
        (userId ? enrichByUserId.get(String(userId)) : undefined) ||
        (emailKeyFromRow ? enrichByEmail.get(emailKeyFromRow) : undefined) ||
        (phoneKeyFromRow ? enrichByPhone.get(phoneKeyFromRow) : undefined) ||
        undefined;

      // Determine customer type based on registration status
      // - "user": customer has actually registered / logged in
      //   (customers.is_converted === true OR any last_login exists)
      // - "lead": everything else (no registered account yet, incl. Meta leads)
      const isConverted = c.is_converted === true;
      const hasLoginActivity = Boolean(topLevelLastLogin || nestedLastLogin);

      let ct: Contact["customerType"];
      if (isConverted || hasLoginActivity) {
        ct = "user";
      } else {
        ct = "lead";
      }

      // Parse additional_data once and reuse it for name + lead type.
      // Prefer the primary row, but fall back to enriched customer data when missing.
      const additionalData = parseAdditionalData(
        (c as any).additional_data ?? (enriched as any)?.additional_data,
      );

      // Compute effective email/phone once and use them for stable keys.
      const effectiveEmail: string =
        (c as any)?.lead_email ||
        c.email ||
        c.users?.lead_email ||
        c.users?.email ||
        (c as any)?.user?.lead_email ||
        (c as any)?.user?.email ||
        (enriched as any)?.lead_email ||
        (enriched as any)?.email ||
        (enriched as any)?.users?.lead_email ||
        (enriched as any)?.users?.email ||
        (enriched as any)?.user?.lead_email ||
        (enriched as any)?.user?.email ||
        "-";

      const effectivePhone: string =
        (c as any)?.lead_phone ||
        c.phone ||
        c.users?.lead_phone ||
        c.users?.phone ||
        (c as any)?.user?.lead_phone ||
        (c as any)?.user?.phone ||
        (enriched as any)?.lead_phone ||
        (enriched as any)?.phone ||
        (enriched as any)?.users?.lead_phone ||
        (enriched as any)?.users?.phone ||
        (enriched as any)?.user?.lead_phone ||
        (enriched as any)?.user?.phone ||
        "-";

      const emailKeyStable =
        effectiveEmail && effectiveEmail !== "-"
          ? String(effectiveEmail).trim().toLowerCase()
          : "";
      const phoneKeyStable = normalizePhoneForKey(effectivePhone);

      // Lead type (normal / ceo / advisor)
      // NOTE: different endpoints may return this with different key casing.
      const cachedLeadType =
        (customerId && leadTypeCacheRef.current[String(customerId)]) ||
        (userId && leadTypeCacheRef.current[String(userId)]) ||
        (emailKeyStable && leadTypeCacheRef.current[emailKeyStable]) ||
        (phoneKeyStable && leadTypeCacheRef.current[phoneKeyStable]) ||
        (emailKeyFromRow && leadTypeCacheRef.current[emailKeyFromRow]) ||
        (phoneKeyFromRow && leadTypeCacheRef.current[phoneKeyFromRow]) ||
        undefined;

      const fallbackLeadType =
        (emailKeyStable && createdLeadTypeByEmail[emailKeyStable]) ||
        (phoneKeyStable && createdLeadTypeByPhone[phoneKeyStable]) ||
        (emailKeyFromRow && createdLeadTypeByEmail[emailKeyFromRow]) ||
        (phoneKeyFromRow && createdLeadTypeByPhone[phoneKeyFromRow]) ||
        cachedLeadType ||
        undefined;

      // Normalize lead type across various sources / legacy formats.
      // We intentionally look at additional_data.meta_campaign_type + meta_campaign.type
      // because some DBs may not yet allow 'advisor' in customers.lead_type.
      const rawLeadType = String(
        (additionalData as any)?.lead_type ??
          (additionalData as any)?.leadType ??
          (additionalData as any)?.meta_campaign_type ??
          (additionalData as any)?.meta_campaign?.type ??
          (c as any)?.lead_type ??
          (c as any)?.leadType ??
          (c as any)?.users?.lead_type ??
          (c as any)?.users?.leadType ??
          (c as any)?.user?.lead_type ??
          (c as any)?.user?.leadType ??
          (c as any)?.customer?.lead_type ??
          (c as any)?.customer?.leadType ??
          (enriched as any)?.lead_type ??
          (enriched as any)?.leadType ??
          (enriched as any)?.users?.lead_type ??
          (enriched as any)?.users?.leadType ??
          (enriched as any)?.customer?.lead_type ??
          (enriched as any)?.customer?.leadType ??
          fallbackLeadType ??
          "",
      )
        .trim()
        .toLowerCase();

      const leadType: Contact["leadType"] = (() => {
        if (!rawLeadType) return undefined;
        // be tolerant to values like "advisor lead" / "advisor_lead"
        if (rawLeadType.includes("advisor")) return "advisor";
        if (rawLeadType.includes("ceo")) return "ceo";
        if (
          rawLeadType.includes("normal") ||
          rawLeadType.includes("role11") ||
          rawLeadType.includes("role_11") ||
          rawLeadType.includes("role 11") ||
          rawLeadType === "11"
        ) {
          return "normal";
        }
        return undefined;
      })();

      // Persist derived lead type so it remains stable even if a later response
      // doesn't include lead_type fields.
      if (leadType) {
        if (customerId) leadTypeCacheRef.current[String(customerId)] = leadType;
        if (userId) leadTypeCacheRef.current[String(userId)] = leadType;
        if (emailKeyStable) leadTypeCacheRef.current[emailKeyStable] = leadType;
        if (phoneKeyStable) leadTypeCacheRef.current[phoneKeyStable] = leadType;
        if (emailKeyFromRow) leadTypeCacheRef.current[emailKeyFromRow] = leadType;
        if (phoneKeyFromRow) leadTypeCacheRef.current[phoneKeyFromRow] = leadType;
      }

      const anyC = c as unknown as {
        users?: {
          customer_stage?: Array<{
            stages?: {
              name?: string;
              pipelines?: { id?: string; name?: string };
            };
            stage_id?: string;
          }>;
        };
        stage?: { pipeline?: { name?: string } };
        pipeline?: { name?: string };
        pipeline_name?: string;
      };
      const csItem = Array.isArray(anyC.users?.customer_stage)
        ? anyC.users?.customer_stage[0]
        : anyC.users?.customer_stage;
      const stageObj = csItem?.stages;
      const pipeObj = stageObj?.pipelines || anyC.stage?.pipeline;

      // If stages is null but we have stage_id, try to find stage name from stages list
      let stageName = stageObj?.name;
      if (!stageName && csItem?.stage_id && stages?.length) {
        const foundStage = stages.find((s: { id: string; name: string }) => s.id === csItem.stage_id);
        stageName = foundStage?.name;
      }

      // Get pipeline info from data first
      // Only use active pipeline filter as last resort when:
      // 1. We have an active pipeline filter (backend filtered by pipeline_id)
      // 2. AND stages is null (can't get pipeline from stage data)
      // 3. AND no pipeline info found in other fields
      // 4. AND we have a pipeline_id filter (ensures backend actually filtered)
      // This prevents assigning wrong pipeline to contacts
      const hasPipelineFilter = localFilters.pipeline && localFilters.pipeline !== "all";
      const pipelineName = pipeObj?.name
        || anyC.pipeline?.name
        || anyC.pipeline_name
        || (stageObj === null && !pipeObj && !anyC.pipeline && !anyC.pipeline_name && hasPipelineFilter && activePipelineName ? activePipelineName : null)
        || "-";
      const pipelineId = (pipeObj as { id?: string } | undefined)?.id
        || (stageObj === null && !pipeObj && hasPipelineFilter && activePipelineId ? activePipelineId : null)
        || undefined;

      // Derive display name using the same rules as the pipeline view so
      // Meta leads with only additional_data names (or placeholder "Unknown")
      // still show a proper name.
      const nameSource = {
        first_name:
          c.users?.first_name ??
          (c as any)?.user?.first_name ??
          (enriched as any)?.users?.first_name ??
          (enriched as any)?.user?.first_name ??
          c.first_name ??
          (enriched as any)?.first_name ??
          null,
        last_name:
          c.users?.last_name ??
          (c as any)?.user?.last_name ??
          (enriched as any)?.users?.last_name ??
          (enriched as any)?.user?.last_name ??
          c.last_name ??
          (enriched as any)?.last_name ??
          null,
      };
      const { firstName, lastName } = deriveContactName(nameSource, additionalData);

      return {
        id: userId,
        customerId,
        firstName,
        lastName,
        // Display registered email/phone first, then fall back to lead_email/lead_phone.
        // If the primary row is missing those fields, use enriched customer data.
        email: effectiveEmail,
        phone: effectivePhone,
        customerType: ct,
        leadType,
        pipeline: pipelineName,
        pipelineId: pipelineId,
        stageId: csItem?.stage_id || undefined,
        stageName: stageName || undefined,
        source:
          c.platform ||
          c.source ||
          c.additional_data?.source ||
          (c as unknown as { customer?: { platform?: string } }).customer
            ?.platform ||
          "-",
        lastLogin: topLevelLastLogin || nestedLastLogin || null,
        assignedAdvisor: c.consultant_id || user?.id || "",
        status: c.status,
        createdAt: (additionalData as any)?.created_time || c.created_at || "",
        updatedAt: c.updated_at,
        additional_data: c.additional_data || (enriched as any)?.additional_data || null,
      };
    });

    // Do not dedupe normal server-paged rows, otherwise a page of 10 can shrink
    // to 8 when technical duplicates exist in a single page response.
    const normalizedRows = arrayB.length > 0 ? mapped : dedupeContacts(mapped);
    setContacts(normalizedRows);

    // Re-apply current filters and search so UI persists after data changes
    // Note: Pipeline, source, and customer_type are already filtered by backend,
    // so we only need to apply client-side filtering for search and stage
    let filtered = [...normalizedRows];
    if (searchTerm) {
      filtered = filtered.filter(
        (contact) => matchesContactSearch(contact, searchTerm)
      );
    }
    // Customer type - backend might filter by customer_type, but we can still apply client-side
    // as a safety check or for local-only filtering
    if (localFilters.customerType && localFilters.customerType !== "all") {
      filtered = filtered.filter(
        (contact) => matchesCustomerTypeFilter(contact, localFilters.customerType)
      );
    }
    // Pipeline - backend already filtered by pipeline_id, so skip client-side filtering
    // This prevents filtering out contacts with null stages that still belong to the pipeline
    // if (localFilters.pipeline && localFilters.pipeline !== "all") {
    //   filtered = filtered.filter(...)
    // }
    
    // Stage - backend doesn't filter by stage, so apply client-side
    if (localFilters.stage && localFilters.stage !== "all") {
      filtered = filtered.filter(
        (contact) =>
          (contact.stageName || "").toLowerCase() ===
          localFilters.stage!.toLowerCase()
      );
    }
    // Source - backend already filtered by source param if provided, but we can still filter
    // Only filter if source was explicitly set (not from backend filter)
    if (localFilters.source && localFilters.source !== "all") {
      filtered = filtered.filter(
        (contact) =>
          contact.source.toLowerCase() === localFilters.source!.toLowerCase()
      );
    }
    setFilteredContacts(filtered);
  }, [
    customers,
    usersByConsultant,
    user?.id,
    localFilters.customerType,
    localFilters.pipeline,
    localFilters.stage,
    localFilters.source,
    searchTerm,
    pipelines, // Include pipelines in dependencies so we can use active filter
    stages, // Include stages in dependencies so we can look up stage names by ID
    createdLeadTypeByEmail,
    createdLeadTypeByPhone,
  ]);

  // Recompute current page items - backend provides paged data
  useEffect(() => {
    setPageItems(filteredContacts.slice(0, localFilters.limit));
  }, [filteredContacts, localFilters.limit]);

  // Filter options
  const customerTypeItems = [
    { label: "Alle Typen", value: "all" },
    { label: "Kunden Lead", value: "lead-kunden" },
    { label: "CEO Lead", value: "lead-ceo" },
    { label: "Nutzer", value: "user" },
  ];

  const pipelineItems = [
    { label: "Alle Pipelines", value: "all" },
    ...(pipelines || [])
      // show only current advisor's pipelines when user_id is available
      .filter((p: { id: string | number; name: string; user_id?: string }) =>
        user?.id ? String(p.user_id) === String(user.id) : true
      )
      // de-duplicate by name/id just in case
      .filter((p, idx, arr) => arr.findIndex((q) => q.id === p.id) === idx)
      .map((p: { id: string | number; name: string }) => ({
        label: p.name,
        value: String(p.id),
      })),
  ];

  // Swap positions of "Standard" and "New Stage +" only (keep other stages as-is)
  const swappedStages = [...(stages || [])];
  if (swappedStages.length >= 2) {
    const indexStandard = swappedStages.findIndex((s) => s.name === "Standard");
    const indexNewStage = swappedStages.findIndex((s) => s.name === "New Stage +");
    if (indexStandard !== -1 && indexNewStage !== -1) {
      const tmp = swappedStages[indexStandard];
      swappedStages[indexStandard] = swappedStages[indexNewStage];
      swappedStages[indexNewStage] = tmp;
    }
  }

  const stageItems = [
    { label: "Alle Stages", value: "all" },
    ...swappedStages.map((s: { id: string; name: string }) => ({
      label: s.name,
      value: s.name,
    })),
  ];

  const sourceItems = [
    { label: "Alle Quellen", value: "all" },
    { label: "Facebook", value: "fb" },
    { label: "Instagram", value: "ig" },
    { label: "Manuell", value: "manual" },
    { label: "Profil", value: "profile" },
    { label: "Funnel", value: "funnel" },
  ];

  const renderSourceEmoji = (src: string): React.ReactNode => {
    const v = (src || "").toString();
    switch (v) {
      case "fb":
        return (
          <span className="inline-flex items-center gap-1">
            <img
              src="https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTjvzC_QRv6moAhgNb5C6e3yicKgFND1g2RwA&s"
              alt="Facebook"
              className="w-4 h-4 rounded"
            />
          </span>
        );
      case "ig":
        return (
          <span className="inline-flex items-center gap-1">
            <img
              src="https://upload.wikimedia.org/wikipedia/commons/thumb/a/a5/Instagram_icon.png/2048px-Instagram_icon.png"
              alt="Instagram"
              className="w-4 h-4 rounded"
            />
          </span>
        );
      case "manual":
        return (
          <span className="inline-flex items-center gap-1.5">
            <Wrench className="h-4 w-4 text-gray-500" />
            Manual
          </span>
        );
      case "profile":
        return (
          <span className="inline-flex items-center gap-1.5">
            <UserIcon className="h-4 w-4 text-gray-500" />
            Profile
          </span>
        );
      case "funnel":
        return (
          <span className="inline-flex items-center gap-1.5">
            <FilterIcon className="h-4 w-4 text-gray-500" />
            Funnel
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5">
            <Wrench className="h-4 w-4 text-gray-500" />
            Manual
          </span>
        );
    }
  };

  const onDeleteContact = async (contact: Contact) => {
    const isRealUser = contact.customerType !== "lead";
    const confirmMsg = isRealUser
      ? "Remove this user from your pipeline? The user account will not be deleted."
      : "Delete this lead? This can be undone only by admin.";

    // Use the correct customer identifier for pipeline removal. The backend
    // remove-from-pipeline endpoint expects customers.id, not users.id.
    const customerIdForRemoval = contact.customerId || contact.id;
    const ok = window.confirm(confirmMsg);
    if (!ok) return;

    if (isRealUser) {
      try {
        await (dispatch(
          removeCustomerFromPipeline(customerIdForRemoval)
        ) as unknown as Promise<unknown>);
      } catch {
        // ignore
      }
      setContacts((prev) => prev.filter((c) => c.id !== contact.id));
      setFilteredContacts((prev) => prev.filter((c) => c.id !== contact.id));
      toast.success("Removed from your pipeline");
      return;
    }

    try {
      // Only unlink from pipeline so it disappears from the advisor's pipeline
      await (dispatch(
        removeCustomerFromPipeline(customerIdForRemoval)
      ) as unknown as Promise<unknown>);
    } catch {
      // ignore network failures for now; list will still update optimistically
    }
    setContacts((prev) => prev.filter((c) => c.id !== contact.id));
    setFilteredContacts((prev) => prev.filter((c) => c.id !== contact.id));
    toast.success("Removed from your pipeline");
  };

  // Apply filters
  const applyFilters = (newFilters: Partial<LocalFilters>) => {
    const updatedFilters: LocalFilters = {
      ...localFilters,
      ...newFilters,
    } as LocalFilters;
    if (!("page" in newFilters)) {
      updatedFilters.page = 1;
    }

    setLocalFilters(updatedFilters);
    // Here you would typically dispatch an action to fetch filtered contacts
    filterContacts(updatedFilters, searchTerm);
  };

  // Filter contacts based on current filters and search term
  const filterContacts = (filters: LocalFilters, search: string) => {
    let filtered = [...contacts];

    // Apply search filter
    if (search) {
      filtered = filtered.filter(
        (contact) => matchesContactSearch(contact, search)
      );
    }

    // Apply customer type filter
    if (filters.customerType && filters.customerType !== "all") {
      filtered = filtered.filter(
        (contact) => matchesCustomerTypeFilter(contact, filters.customerType)
      );
    }

    // Apply pipeline filter
    if (filters.pipeline && filters.pipeline !== "all") {
      filtered = filtered.filter(
        (contact) =>
          contact.pipelineId === filters.pipeline ||
          contact.pipeline
            .toLowerCase()
            .includes(filters.pipeline!.toLowerCase())
      );
    }

    // Apply stage filter
    if (filters.stage && filters.stage !== "all") {
      filtered = filtered.filter(
        (contact) =>
          (contact.stageName || "").toLowerCase() ===
          filters.stage!.toLowerCase()
      );
    }

    // Apply source filter
    if (filters.source && filters.source !== "all") {
      filtered = filtered.filter(
        (contact) =>
          contact.source.toLowerCase() === filters.source!.toLowerCase()
      );
    }

    setFilteredContacts(filtered);
  };

  // Handle search with debounce
  const searchTimeout = useRef<NodeJS.Timeout | null>(null);
  const handleSearch = (term: string) => {
    setSearchTerm(term);
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    searchTimeout.current = setTimeout(() => {
      // Backend search scoped to consultant
      if (user?.id) {
        // Reset all filters when searching - search should work across all data
        applyFilters({
          pipeline: undefined,
          stage: undefined,
          source: undefined,
          customerType: undefined,
          page: 1,
        });
        void dispatch(
          fetchUsersByConsultant({
            consultantId: user.id,
            search: term,
            page: 1,
            limit: localFilters.limit,
          })
        );
      }
    }, 300);
  };

  // Handle filter selections
  const handleCustomerTypeFilter = (value: string) => {
    const v = value === "all" ? undefined : value;
    applyFilters({ customerType: v, page: 1 });
  };

  const handlePipelineFilter = (value: string) => {
    const v = value === "all" ? undefined : value;
    // Reset stage filter when pipeline changes, since stages belong to specific pipelines
    applyFilters({ pipeline: v, stage: undefined, page: 1 });
    if (v) dispatch(fetchStagesByPipeline(v));
  };

  const handleSourceFilter = (value: string) => {
    const v = value === "all" ? undefined : value;
    applyFilters({ source: v, page: 1 });
  };

  const handleReset = () => {
    const resetFilters: LocalFilters = {
      page: 1,
      limit: 20,
    };
    setLocalFilters(resetFilters);
    setSearchTerm("");
    setFilteredContacts(contacts);
  };

  const handleNewContact = () => {
    setIsModalOpen(true);
  };

  // Placeholder for future delete/edit actions handled in next tasks

  // Count active filters
  const activeFiltersCount = (
    Object.keys(localFilters) as Array<keyof LocalFilters>
  ).filter(
    (key) =>
      key !== "page" && key !== "limit" && localFilters[key] !== undefined
  ).length;

  // Get badge color based on customer type
  const getCustomerTypeBadge = (type: string) => {
    switch (type) {
      case "lead":
        return "bg-red-100 text-red-800 border-red-200";
      case "user":
        return "bg-blue-100 text-blue-800 border-blue-200";
      default:
        return "bg-gray-100 text-gray-800 border-gray-200";
    }
  };

  const getCustomerTypeLabel = (contact: Contact) => {
    if (contact.customerType === "user") return "User";
    if (contact.customerType !== "lead") return "Lead";
    const normalizedLeadType = String(contact.leadType || "")
      .trim()
      .toLowerCase();

    if (normalizedLeadType.includes("ceo")) return "CEO Lead";
    if (
      normalizedLeadType.includes("normal") ||
      normalizedLeadType.includes("advisor") ||
      normalizedLeadType.includes("role11") ||
      normalizedLeadType.includes("role_11") ||
      normalizedLeadType.includes("role 11") ||
      normalizedLeadType === "11"
    ) {
      return "Kunden Lead";
    }
    // Financial advisor leads should default to customer lead label if no specific type is present.
    return "Kunden Lead";
  };

  const matchesContactSearch = (contact: Contact, term: string) => {
    const query = term.trim().toLowerCase();
    if (!query) return true;

    const typeLabel = getCustomerTypeLabel(contact).toLowerCase();
    const leadTypeRaw = String(contact.leadType || "")
      .trim()
      .toLowerCase();

    const leadTypeKeywords: string[] = [];
    if (typeLabel === "ceo lead" || leadTypeRaw.includes("ceo")) {
      leadTypeKeywords.push("ceo", "ceo lead");
    } else if (contact.customerType === "lead") {
      leadTypeKeywords.push(
        "kunden",
        "kunden lead",
        "customer lead",
        "normal",
        "normal lead",
        "role 11",
        "role11"
      );
    } else {
      leadTypeKeywords.push("user", "nutzer");
    }

    const searchableText = [
      `${contact.firstName} ${contact.lastName}`,
      contact.email,
      contact.phone,
      typeLabel,
      leadTypeRaw,
      ...leadTypeKeywords,
    ]
      .join(" ")
      .toLowerCase();

    return searchableText.includes(query);
  };

  // Normalize raw platform/source values to canonical short codes
  // so the modal dropdown always receives a known value.
  const normalizeSourceForModal = (val?: string | null): string => {
    const v = (val || "").toString().toLowerCase();
    if (v === "fb" || v === "facebook") return "fb";
    if (v === "ig" || v === "instagram") return "ig";
    if (v === "meta") return "fb";
    if (v === "funnel" || v === "form" || v === "form builder") return "funnel";
    if (v === "profile" || v === "profile leads" || v === "profile_leads") return "profile";
    return "manual";
  };

  const openContactModalForAction = (contact: Contact) => {
    const normalizedSource = normalizeSourceForModal(contact.source);
    const mapped: ViewContact = {
      id: contact.id,
      firstName: contact.firstName,
      lastName: contact.lastName,
      company: contact.company || "",
      phone: contact.phone,
      email: contact.email,
      lead_type: contact.leadType,
      stage: contact.stageName || "",
      leadSource: normalizedSource,
      createdAt: contact.createdAt || "",
      updatedAt: contact.updatedAt || "",
      pipeline_id: contact.pipelineId || "",
      stage_id: contact.stageId || "",
      lead_email: contact.email,
      lead_phone: contact.phone,
      platform: normalizedSource,
      additional_data: contact.additional_data || null,
      // user.id represents the underlying users.id
      user: { id: contact.id },
      // customer.id must be customers.id so that customer APIs
      // (invite, status, pipeline removal) work correctly.
      // If we don't yet have a customers row for this lead,
      // leave the id undefined so the Invite flow can auto-
      // create one from the underlying users.id.
      customer: {
        id: contact.customerId || "",
        company_name: contact.company || null,
        website: "",
        status: contact.status || "",
        lead_type: contact.leadType,
        platform: normalizedSource,
        additional_data: contact.additional_data || null,
      },
    };

    setSelectedForView(mapped);
    setIsViewOpen(true);
  };

  // Pagination must be based on backend totals (server-paginated endpoint),
  // otherwise page 1 can incorrectly appear as the full dataset (e.g. 10/20 of 600).
  const useLocalTotalFallback =
    totalBackendContacts === 0 &&
    usersByConsultant.length === 0 &&
    filteredContacts.length > 0;
  const totalContactsForPagination = useLocalTotalFallback
    ? filteredContacts.length
    : Math.max(0, totalBackendContacts);
  const totalPagesForPagination =
    totalContactsForPagination > 0
      ? Math.max(1, Math.ceil(totalContactsForPagination / localFilters.limit))
      : 0;
  const pageStart =
    totalContactsForPagination === 0
      ? 0
      : (localFilters.page - 1) * localFilters.limit + 1;
  const pageEnd =
    pageStart > 0 ? pageStart + pageItems.length - 1 : 0;
  const canGoNextPage =
    localFilters.page * localFilters.limit < totalContactsForPagination;

  const handlePageChange = (page: number) => {
    if (page < 1 || page > totalPagesForPagination) return;
    applyFilters({ page });
  };

  const handlePageSizeChange = (newPageSize: number) => {
    applyFilters({ limit: newPageSize, page: 1 });
  };

  const getPageNumbers = () => {
    const pages: (number | null)[] = [];
    const maxVisiblePages = 5;

    if (totalPagesForPagination <= maxVisiblePages) {
      for (let i = 1; i <= totalPagesForPagination; i++) {
        pages.push(i);
      }
      return pages;
    }

    pages.push(1);

    let startPage = Math.max(2, localFilters.page - 1);
    let endPage = Math.min(totalPagesForPagination - 1, localFilters.page + 1);

    if (localFilters.page <= 3) {
      endPage = Math.min(5, totalPagesForPagination - 1);
    }

    if (localFilters.page >= totalPagesForPagination - 2) {
      startPage = Math.max(2, totalPagesForPagination - 4);
    }

    if (startPage > 2) {
      pages.push(null);
    }

    for (let i = startPage; i <= endPage; i++) {
      pages.push(i);
    }

    if (endPage < totalPagesForPagination - 1) {
      pages.push(null);
    }

    pages.push(totalPagesForPagination);

    return pages;
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header Section */}
      <div className="bg-gradient-to-r from-[#f8fafc] to-[#f1f5f9] border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-6">
            <div className="flex items-center gap-3">
              <Users className="h-8 w-8 text-[#002d51]" />
              <h1 className="text-3xl font-bold text-[#002d51]">Meine Kontakte</h1>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                onClick={handleNewContact}
                className="px-4 py-2.5 bg-[#002d51] text-white rounded-lg flex items-center gap-2 hover:bg-[#004080] transition-colors duration-200 font-medium shadow-sm"
              >
                <UserPlus className="h-4 w-4" />
                Neuer Kontakt
              </button>
            </div>
          </div>

          {/* Search Bar */}
          <div className="mb-6">
            <div className="relative max-w-md">
              <Search className="absolute left-3 top-1/2 h-4 w-4 transform -translate-y-1/2 text-gray-400" />
              <Input
                type="text"
                placeholder="Nach Name oder E-Mail suchen..."
                value={searchTerm}
                onChange={(e) => handleSearch(e.target.value)}
                className="h-11 w-full border-gray-300 pl-10 pr-4 focus-visible:ring-[#002d51]"
              />
            </div>
          </div>

          {/* Filter Section */}
          <div className="bg-white rounded-xl shadow-lg border border-[#002d51]/10 p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="w-1 h-6 bg-[#002d51] rounded-full"></div>
                <h3 className="text-lg font-semibold text-[#002d51]">
                  Kontakte filtern
                </h3>
              </div>

              <div className="flex items-center gap-3">
                {activeFiltersCount > 0 && (
                  <span className="bg-[#002d51] text-white text-sm px-2 py-1 rounded-full font-medium">
                    {activeFiltersCount} Filter aktiv
                  </span>
                )}

                <button
                  onClick={handleReset}
                  className="bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 hover:border-red-300 px-3 py-1.5 rounded-lg flex items-center gap-2 transition-all duration-200 text-sm font-medium"
                >
                  <X className="h-4 w-4" />
                  Filter zurücksetzen
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <FilterButton
                icon={<Users className="h-4 w-4" />}
                label="Kundentyp"
                items={customerTypeItems}
                onSelect={handleCustomerTypeFilter}
                isActive={!!localFilters.customerType}
                activeValue={localFilters.customerType}
              />

              <FilterButton
                icon={<FilterIcon className="h-4 w-4" />}
                label="Pipeline"
                items={pipelineItems}
                onSelect={handlePipelineFilter}
                isActive={!!localFilters.pipeline}
                activeValue={localFilters.pipeline}
              />
              <FilterButton
                icon={<FilterIcon className="h-4 w-4" />}
                label="Stage"
                items={stageItems}
                onSelect={(value) =>
                  applyFilters({ stage: value === "all" ? undefined : value })
                }
                isActive={!!localFilters.stage}
                activeValue={localFilters.stage}
              />

              <FilterButton
                icon={<Search className="h-4 w-4" />}
                label="Quelle"
                items={sourceItems}
                onSelect={handleSourceFilter}
                isActive={!!localFilters.source}
                activeValue={localFilters.source}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Loading - match admin users page style */}
      {usersLoading && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-8 text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500 mx-auto"></div>
            <p className="mt-2 text-gray-600">Kontakte werden geladen...</p>
          </div>
        </div>
      )}

      {/* Table Section */}
      <div className="w-full px-4 sm:px-6 lg:px-8 py-6">
        <div className="bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden">
          {!usersLoading && (
            <div className="w-full overflow-x-auto">
              <Table className="w-full table-auto">
                <TableHeader className="bg-gray-50 border-b border-gray-200">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="px-3 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">
                      Name
                    </TableHead>
                    <TableHead className="px-3 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">
                      Kontakt
                    </TableHead>
                    <TableHead className="px-3 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">
                      Kundentyp
                    </TableHead>
                    <TableHead className="px-3 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">
                      Pipeline
                    </TableHead>
                    <TableHead className="px-3 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">
                      Stage
                    </TableHead>
                    <TableHead className="px-3 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">
                      Quelle
                    </TableHead>
                    <TableHead className="px-3 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">
                      Letzter Login
                    </TableHead>
                    <TableHead className="px-3 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">
                      Aktionen
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="bg-white divide-y divide-gray-200">
                  {pageItems.map((contact) => (
                    <TableRow
                      key={contact.id}
                      className="hover:bg-gray-50 transition-colors duration-150"
                    >
                      <TableCell className="px-3 py-3">
                        <div className="text-sm font-medium text-gray-900">
                          {contact.firstName} {contact.lastName}
                        </div>
                      </TableCell>
                      <TableCell className="px-3 py-3">
                        <div className="break-all text-sm text-gray-900">
                          {contact.email}
                        </div>
                        <div className="text-sm text-gray-500">
                          {contact.phone}
                        </div>
                      </TableCell>
                      <TableCell className="px-3 py-3">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${getCustomerTypeBadge(
                            contact.customerType
                          )}`}
                        >
                          {getCustomerTypeLabel(contact)}
                        </span>
                      </TableCell>
                      <TableCell className="break-words px-3 py-3 text-sm text-gray-900">
                        {contact.pipeline}
                      </TableCell>
                      <TableCell className="px-3 py-3 text-sm text-gray-900">
                        {contact.stageName || "-"}
                      </TableCell>
                      <TableCell className="px-3 py-3 text-sm text-gray-900">
                        {renderSourceEmoji(contact.source)}
                      </TableCell>
                      <TableCell className="px-3 py-3 text-sm text-gray-500">
                        {contact.lastLogin
                          ? new Date(contact.lastLogin).toLocaleDateString()
                          : "Never"}
                      </TableCell>
                      <TableCell className="px-3 py-3 text-sm font-medium">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-gray-600 hover:bg-gray-100 hover:text-gray-900"
                            >
                              <MoreVertical className="h-4 w-4" />
                              <span className="sr-only">Open menu</span>
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-40">
                            <DropdownMenuItem
                              className="cursor-pointer"
                              onClick={() => openContactModalForAction(contact)}
                            >
                              <Eye className="h-4 w-4" />
                              Preview
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              className="cursor-pointer"
                              onClick={() => openContactModalForAction(contact)}
                            >
                              <Pencil className="h-4 w-4" />
                              Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              className="cursor-pointer text-red-600 focus:text-red-600"
                              onClick={() => onDeleteContact(contact)}
                            >
                              <Trash2 className="h-4 w-4 text-red-600" />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          {!usersLoading && filteredContacts.length === 0 && (
            <div className="text-center py-12">
              <Users className="mx-auto mb-4 h-10 w-10 text-gray-400" />
              <p className="text-gray-500 text-lg">Keine Kontakte gefunden</p>
              <p className="text-gray-400 text-sm mt-2">
                {searchTerm || activeFiltersCount > 0
                  ? "Versuche deine Suche oder Filter anzupassen"
                  : "Beginne damit, deinen ersten Kontakt zu erstellen"}
              </p>
            </div>
          )}
          {/* Pagination */}
          {!usersLoading && totalContactsForPagination > 0 && (
            <div className="flex items-center justify-between px-6 py-4 border-t bg-gray-50">
              <div className="flex items-center gap-4">
                <div className="text-sm text-gray-600">
                  {`Zeige ${pageItems.length} Einträge (${pageStart} bis ${pageEnd}) von ${totalContactsForPagination}`}
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-gray-500">Anzeigen:</span>
                  <select
                    className="border border-gray-300 rounded px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    value={localFilters.limit}
                    onChange={(e) => handlePageSizeChange(Number(e.target.value))}
                  >
                    <option value={10}>10</option>
                    <option value={20}>20</option>
                    <option value={25}>25</option>
                    <option value={50}>50</option>
                    <option value={100}>100</option>
                  </select>
                  <span className="text-sm text-gray-500">pro Seite</span>
                </div>
              </div>
              {totalPagesForPagination > 1 && (
                <div className="flex">
                  <button
                    onClick={() => handlePageChange(localFilters.page - 1)}
                    disabled={localFilters.page === 1}
                    className={`relative px-3 py-1 border-gray-300 border text-sm ${localFilters.page === 1
                        ? "bg-gray-100 text-gray-400 cursor-not-allowed"
                        : "bg-white text-gray-500 hover:bg-gray-50"
                      }`}
                  >
                    Vorherige
                  </button>

                  {getPageNumbers().map((page, index) =>
                    page === null ? (
                      <span
                        key={`ellipsis-${index}`}
                        className="px-3 py-1 border-t border-b border-gray-300 text-gray-500 bg-white text-sm"
                      >
                        ...
                      </span>
                    ) : (
                      <button
                        key={`page-${page}`}
                        onClick={() => handlePageChange(page)}
                        className={`relative px-3 py-1 border border-gray-300 text-sm ${page === localFilters.page
                            ? "bg-[#002D51] text-white border-[#002D51] z-10"
                            : "bg-white text-gray-500 hover:bg-gray-50"
                          } ${index > 0 ? "-ml-px" : ""}`}
                      >
                        {page}
                      </button>
                    )
                  )}

                  <button
                    onClick={() => handlePageChange(localFilters.page + 1)}
                    disabled={!canGoNextPage}
                    className={`relative px-3 py-1 border-gray-300 border text-sm -ml-px ${!canGoNextPage
                        ? "bg-gray-100 text-gray-400 cursor-not-allowed"
                        : "bg-white text-gray-500 hover:bg-gray-50"
                      }`}
                  >
                    Nächste
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Contact Modal */}
      <ContactModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onContactAdded={async (payload) => {
          // Remember selected lead type for this new row (session only)
          // so the UI can label it even if backend list endpoints omit lead_type.
          if (payload?.leadType && payload.leadType === "advisor") {
            const emailKey = String(payload.email || "").trim().toLowerCase();
            const phoneKey = String(payload.phone || "").replace(/\D/g, "");
            if (emailKey) {
              setCreatedLeadTypeByEmail((prev) => ({
                ...prev,
                [emailKey]: "advisor",
              }));
            }
            if (phoneKey) {
              setCreatedLeadTypeByPhone((prev) => ({
                ...prev,
                [phoneKey]: "advisor",
              }));
            }
          }

          if (user?.id) {
            // Refresh customers-with-additional-data (used in other parts of the UI)
            await dispatch(
              fetchCustomersWithAdditionalData({ consultant_id: user.id })
            );
            // Also refresh the main contacts list for the current filters so the
            // new lead appears immediately in the selected pipeline and stage.
            await dispatch(
              fetchUsersByConsultant({
                consultantId: user.id,
                search: searchTerm,
                page: localFilters.page,
                limit: localFilters.limit,
                pipeline_id: localFilters.pipeline,
                source: localFilters.source,
                customer_type: mapCustomerTypeToBackend(localFilters.customerType),
              })
            );
          }
        }}
      />

      <ImportContactModal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        pipelines={(pipelines || []).map(
          (p: { id: number | string; name: string }) => ({
            id: String(p.id),
            name: p.name,
          })
        )}
        stages={(stages || []).map((s: { id: string; name: string }) => ({
          id: s.id,
          name: s.name,
        }))}
        onImportComplete={async () => {
          if (user?.id) {
            await dispatch(
              fetchCustomersWithAdditionalData({ consultant_id: user.id })
            );
            await dispatch(
              fetchUsersByConsultant({ consultantId: user.id, stage_id: "" })
            );
          }
        }}
      />

      <ViewEditContactModal
        isOpen={isViewOpen}
        onClose={() => setIsViewOpen(false)}
        contact={selectedForView}
        currentPipelineId={undefined}
        onStatusUpdate={async () => {
          if (user?.id) {
            await dispatch(
              fetchCustomersWithAdditionalData({ consultant_id: user.id })
            );
            // Also refresh the user list for updated contacts
            await dispatch(
              fetchUsersByConsultant({
                consultantId: user.id,
                search: searchTerm,
                page: localFilters.page,
                limit: localFilters.limit,
                pipeline_id: localFilters.pipeline,
                source: localFilters.source,
                customer_type: mapCustomerTypeToBackend(localFilters.customerType),
              })
            );
          }
        }}
      />
    </div>
  );
};

export default MyContactsPage;
