"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "@/redux/store";
import {
  createMyCompany,
  fetchMyCompanies,
  setSelectedCompanyId,
  updateMyCompany,
} from "@/redux/slices/ceoCompaniesSlice";
import {
  fetchCompanyEmployees,
  inviteEmployee,
  removeEmployee,
  updateInvitedEmployee,
  CeoEmployeeRow,
} from "@/redux/slices/ceoEmployeesSlice";
import CompanyCreateModal from "@/components/ceo/CompanyCreateModal";
import InviteEmployeeModal, { InviteEmployeeForm } from "@/components/ceo/InviteEmployeeModal";
import TeamProPanel from "@/components/ceo/TeamProPanel";
import ConfirmationDialog from "@/components/shared/ConfirmationDialouge";
import AddressAutocomplete from "@/components/google-map/AddressAutocomplete";
import api from "@/redux/api/axiosConfig";
import { toast } from "react-toastify";
import NotFound from "@/components/shared/NotFound";
import { FaChartLine, FaChevronDown, FaCog, FaEye, FaInfoCircle, FaPen, FaTrash, FaUser } from "react-icons/fa";
import { FcGoogle } from "react-icons/fc";

type TabKey = "teampro" | "employees" | "company" | "general";

type GoogleBusinessLocationItem = {
  account_name: string;
  location_name: string;
  title?: string | null;
  storefront_address?: any;
  phone?: string | null;
  verification_state?: string | null;
  user_role?: string | null;
};

const formatGoogleAddress = (addr: any): string | null => {
  if (!addr) return null;

  const addressLines = Array.isArray(addr.addressLines)
    ? addr.addressLines.filter(Boolean)
    : [];

  const postalCode = addr.postalCode || addr.postal_code || "";
  const city = addr.locality || addr.city || "";
  const state = addr.administrativeArea || addr.state || "";
  const country = addr.regionCode || addr.country || "";

  const line1 = addressLines.join(", ");
  const line2 = [postalCode, city].filter(Boolean).join(" ");
  const line3 = [state, country].filter(Boolean).join(", ");

  return [line1, line2, line3].filter(Boolean).join(" • ") || null;
};

const AdvisorAdminGoogleCompany: React.FC = () => {
  const user = useSelector((s: RootState) => s.auth.user);
  const [status, setStatus] = useState<any>(null);
  const [locations, setLocations] = useState<GoogleBusinessLocationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [locationsLoading, setLocationsLoading] = useState(false);
  const [linkingName, setLinkingName] = useState<string | null>(null);

  const canUseGoogleIntegrations =
    user?.role === "admin" ||
    user?.role === "financial-advisor" ||
    user?.role === "premium-financial-advisor" ||
    user?.role === "free-financial-advisor" ||
    user?.role === "agency-financial-advisor";

  const loadStatus = async () => {
    if (!canUseGoogleIntegrations) return;
    try {
      setLoading(true);
      const res = await api.get("/google-integrations/status");
      setStatus(res.data);
    } catch {
      setStatus(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canUseGoogleIntegrations]);

  const connectGoogle = async () => {
    try {
      const res = await api.post("/google-integrations/oauth/url", {
        returnPath: "/my-company",
      });
      const url = res?.data?.url;
      if (!url) throw new Error("No OAuth URL returned");
      window.location.href = url;
    } catch (e: any) {
      toast.error(e?.response?.data?.message || "Failed to start Google connection");
    }
  };

  const disconnectGoogle = async () => {
    try {
      await api.post("/google-integrations/disconnect");
      toast.success("Google Verbindung getrennt");
      setLocations([]);
      await loadStatus();
    } catch (e: any) {
      toast.error(e?.response?.data?.message || "Google Verbindung konnte nicht getrennt werden");
    }
  };

  const fetchLocations = async () => {
    try {
      setLocationsLoading(true);
      const res = await api.get("/google-integrations/business/locations");
      setLocations(res?.data?.locations || []);
    } catch (e: any) {
      toast.error(e?.response?.data?.message || "Standorte konnten nicht abgerufen werden");
      setLocations([]);
    } finally {
      setLocationsLoading(false);
    }
  };

  const linkOffice = async (locationName: string) => {
    try {
      setLinkingName(locationName);
      await api.post("/google-integrations/business/link", {
        location_name: locationName,
      });
      toast.success("Unternehmen verknüpft. Bewertungen werden importiert...");
      await loadStatus();
    } catch (e: any) {
      toast.error(e?.response?.data?.message || "Unternehmen konnte nicht verknüpft werden");
    } finally {
      setLinkingName(null);
    }
  };

  const unlinkOffice = async () => {
    try {
      await api.post("/google-integrations/business/unlink");
      toast.success("Unternehmen getrennt");
      await loadStatus();
    } catch (e: any) {
      toast.error(e?.response?.data?.message || "Unternehmen konnte nicht getrennt werden");
    }
  };

  if (!canUseGoogleIntegrations) {
    return <NotFound />;
  }

  return (
    <div className="w-full space-y-6">
      <div className="bg-white rounded-xl shadow border p-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold font-roboto text-secondary">
              Mein Unternehmen (Google Business Profile)
            </h2>
            <p className="text-sm text-gray-600 font-roboto mt-1">
              Verknüpfen Sie Ihr verifiziertes Google Business Profil.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {!status?.connected ? (
              <button
                type="button"
                onClick={connectGoogle}
                className="inline-flex items-center gap-2 rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-[#1a73e8] shadow-sm hover:bg-gray-50 disabled:opacity-60"
                disabled={loading}
              >
                <FcGoogle className="h-5 w-5" />
                {loading ? "Lädt..." : "Anmelden mit Google"}
              </button>
            ) : (
              <>
                <span className="text-xs px-2 py-1 rounded-full bg-green-100 text-green-700 font-semibold">
                  Verknüpft
                </span>
                <button
                  type="button"
                  onClick={disconnectGoogle}
                  className="rounded-md bg-red-600 hover:bg-red-700 text-white px-4 py-2 text-sm font-semibold"
                >
                  Verbindung trennen
                </button>
              </>
            )}
          </div>
        </div>

        {status?.connected && status?.google_email && (
          <p className="mt-3 text-xs text-gray-500">Verbunden als: {status.google_email}</p>
        )}
      </div>

      {status?.connected && (
        <div className="bg-white rounded-xl shadow border p-6">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-secondary">Unternehmen verknüpfen</h3>
              <p className="text-sm text-gray-600">
                Nur VERIFIZIERTE Standorte, bei denen Ihre Rolle INHABER oder ADMIN ist, werden angezeigt.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={fetchLocations}
                className="rounded-md bg-gray-900 hover:bg-gray-800 text-white px-4 py-2 text-sm font-semibold disabled:opacity-60"
                disabled={locationsLoading}
              >
                {locationsLoading ? "Lädt..." : "Meine Standorte abrufen"}
              </button>
              {status?.linked_office && (
                <button
                  type="button"
                  onClick={unlinkOffice}
                  className="rounded-md bg-yellow-600 hover:bg-yellow-700 text-white px-4 py-2 text-sm font-semibold"
                >
                  Unternehmen trennen
                </button>
              )}
            </div>
          </div>

          {status?.linked_office && (
            <div className="mt-4 p-4 rounded-lg bg-green-50 border border-green-200">
              <p className="font-semibold text-green-800">
                Verknüpft: {status?.linked_office?.title || status?.linked_office?.location_name}
              </p>

              {(() => {
                const addressText = formatGoogleAddress(status?.linked_office?.address_json);
                if (!addressText) return null;
                return <p className="text-xs text-green-800 mt-1">{addressText}</p>;
              })()}

              {status?.linked_office?.verification_state && (
                <p className="text-xs text-green-700 mt-1">
                  Verifiziert: {status.linked_office.verification_state}
                </p>
              )}
            </div>
          )}

          <div className="mt-4 space-y-3">
            {locations.length === 0 ? (
              <p className="text-sm text-gray-500">
                {locationsLoading
                  ? "Standorte werden geladen..."
                  : "Noch keine Standorte geladen."}
              </p>
            ) : (
              locations.map((l) => (
                <div
                  key={l.location_name}
                  className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 rounded-lg border p-4"
                >
                  <div>
                    <p className="font-semibold text-secondary">
                      {l.title || l.location_name}
                    </p>
                    <p className="text-xs text-gray-500">
                      {l.verification_state || ""} • {l.user_role || ""}
                    </p>
                    {(() => {
                      const addressText = formatGoogleAddress(l.storefront_address);
                      if (!addressText) return null;
                      return <p className="text-xs text-gray-500 mt-1">{addressText}</p>;
                    })()}
                  </div>
                  <button
                    type="button"
                    onClick={() => linkOffice(l.location_name)}
                    disabled={linkingName === l.location_name}
                    className="rounded-md bg-[#198754] hover:bg-[#157347] text-white px-4 py-2 text-sm font-semibold disabled:opacity-60"
                  >
                    {linkingName === l.location_name ? "Verknüpfen..." : "Dieses Unternehmen verknüpfen"}
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

const cardClass = "rounded-xl";

// Tabs
// Requirement:
// - TeamPro tab background is always #00a79d (no bg hover changes)
// - Hover only shows a bottom line (#1476bb)
const tabLinkBase =
  "group relative inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold font-roboto transition whitespace-nowrap";

const teamProTabClass =
  "bg-[#00a79d] text-white border-[#00a79d] shadow-[0_10px_20px_rgba(0,167,157,0.20)] hover:bg-[#00a79d]";

const tabLinkActive =
  "bg-white text-[#1477BC] border-[#C2DBFE] shadow-[0_8px_18px_rgba(20,119,188,0.10)]";

const tabLinkInactive =
  "bg-white text-gray-700 border-gray-200 hover:bg-white";

// Underline should appear OUTSIDE the card border (below the tabs row).
// We place it below the button and push it down far enough to cross the card padding/border.
const tabLineBase =
  "pointer-events-none absolute left-3 right-3 top-full mt-3 h-[3px] rounded-full bg-[#1476bb] opacity-0 transition-opacity duration-150 z-20 group-hover:opacity-100";

const statusChip = (row: CeoEmployeeRow) => {
  const accepted = row.invitation_status === "accepted" || row.users.signup === true;
  if (accepted) {
    return (
      <span className="inline-flex items-center px-2 py-1 text-xs font-semibold rounded-full bg-green-100 text-green-700">
        Registriert
      </span>
    );
  }

  // Treat an employee as "invitation sent" if either the enum-style
  // invitation_status is "sent" *or* we have a non-null
  // customers.invitation_sent_at timestamp from the backend.
  const hasSentInvitation =
    row.invitation_status === "sent" || Boolean(row.invitation_sent_at);

  if (hasSentInvitation) {
    return (
      <span className="inline-flex items-center px-2 py-1 text-xs font-semibold rounded-full bg-yellow-100 text-yellow-800">
        Invitation sent
      </span>
    );
  }

  return (
    <span className="inline-flex items-center px-2 py-1 text-xs font-semibold rounded-full bg-gray-100 text-gray-700">
      Invite pending
    </span>
  );
};

export default function MyCompanyPage() {
  const dispatch = useDispatch<AppDispatch>();
  const user = useSelector((s: RootState) => s.auth.user);

  // Role-based UI:
  // - CEO keeps the existing company/employee/teampro management UI.
  // - Advisors/Admins see Google Business Profile linking UI.
  if (user && user.role !== "ceo") {
    return <AdvisorAdminGoogleCompany />;
  }

  const { companies, selectedCompanyId, loading: companiesLoading } = useSelector(
    (s: RootState) => s.ceoCompanies,
  );
  const {
    employees,
    listLoading: employeesListLoading,
    mutateLoading: employeesMutateLoading,
  } = useSelector((s: RootState) => s.ceoEmployees);

  const [tab, setTab] = useState<TabKey>("teampro");
  const [showCreateCompany, setShowCreateCompany] = useState(false);
  const [showInvite, setShowInvite] = useState(false);
  const [inviteTitle, setInviteTitle] = useState("Mitarbeiter einladen");
  const [inviteInitial, setInviteInitial] = useState<Partial<InviteEmployeeForm> | undefined>(undefined);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);

  const [deleteUserId, setDeleteUserId] = useState<string | null>(null);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);

  const selectedCompany = useMemo(
    () => companies.find((c: any) => c.id === selectedCompanyId) || null,
    [companies, selectedCompanyId],
  );

  useEffect(() => {
    if (user?.role !== "ceo") return;
    dispatch(fetchMyCompanies());
  }, [dispatch, user?.role]);

  useEffect(() => {
    if (!selectedCompanyId) return;
    dispatch(fetchCompanyEmployees({ companyId: selectedCompanyId }));
  }, [dispatch, selectedCompanyId]);

  const openInvite = () => {
    setInviteTitle("Mitarbeiter einladen");
    setInviteInitial(undefined);
    setEditingUserId(null);
    setShowInvite(true);
  };

  const openEdit = (row: CeoEmployeeRow) => {
    setInviteTitle("Mitarbeiter bearbeiten");
    setInviteInitial({
      first_name: row.users.first_name || "",
      last_name: row.users.last_name || "",
      email: row.users.email || row.users.lead_email || "",
      phone: row.users.phone || row.users.lead_phone || "",
    });
    setEditingUserId(row.user_id);
    setShowInvite(true);
  };

  const companyEmpty = !companiesLoading && companies.length === 0;

  // Firmendaten edit state
  const [editName, setEditName] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [editEmployees, setEditEmployees] = useState<string>("");

  useEffect(() => {
    if (!selectedCompany) return;
    setEditName(selectedCompany.name || "");
    setEditAddress(selectedCompany.address || "");
    setEditEmployees(
      selectedCompany.number_of_employees !== null && selectedCompany.number_of_employees !== undefined
        ? String(selectedCompany.number_of_employees)
        : "",
    );
  }, [selectedCompanyId]);

  const [advisorList, setAdvisorList] = useState<Array<{ id: string; first_name: string; last_name: string }> | null>(null);
  const [advisorLoading, setAdvisorLoading] = useState(false);
  const [selectedAdvisorId, setSelectedAdvisorId] = useState<string>("");

  useEffect(() => {
    // Load public advisors for selection UI (safe + no role restrictions)
    const load = async () => {
      setAdvisorLoading(true);
      try {
        const res = await api.get("/advisors/public", { params: { page: 1, limit: 50 } });
        const items = (res.data?.data || res.data?.advisors || res.data || []).map((a: any) => ({
          id: a.user_id || a.id,
          first_name: a.first_name || "",
          last_name: a.last_name || "",
        }));
        setAdvisorList(items);
      } catch {
        setAdvisorList([]);
      } finally {
        setAdvisorLoading(false);
      }
    };
    load();
  }, []);

  return (
    <div className="w-full space-y-6">
      {companyEmpty ? (
        <div className={`${cardClass} p-8 text-center`}>
          <h2 className="text-lg font-semibold font-roboto text-secondary">Keine Firma vorhanden</h2>
          <p className="text-sm text-gray-500 font-roboto mt-2">
            Erstellen Sie Ihre erste Firma, um Mitarbeiter einzuladen und Ihren Geschäftsbereich zu verwalten.
          </p>
          <button
            type="button"
            onClick={() => setShowCreateCompany(true)}
            className="mt-5 inline-flex rounded-lg bg-[#1477BC] hover:bg-[#0F5A93] text-white px-5 py-2.5 text-sm font-semibold font-roboto shadow-[0_2px_4px_rgba(20,119,188,0.25)]"
          >
            + Create Company
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Header row: tabs + +My Company + company dropdown */}
          <div className={`${cardClass} overflow-visible`}>
            <div className="p-5">
              <h2 className="text-lg font-semibold font-roboto text-secondary mb-4">
                Mein Unternehmen
              </h2>
              <div className="flex flex-wrap items-center justify-between gap-3">
                {/* Tabs (left) */}
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setTab("teampro")}
                    className={`${tabLinkBase} ${teamProTabClass}`}
                  >
                    <FaChartLine size={14} />
                    TeamPro
                    <span className={`${tabLineBase} ${tab === "teampro" ? "opacity-100" : ""}`} />
                  </button>

                  <button
                    type="button"
                    onClick={() => setTab("employees")}
                    className={`${tabLinkBase} ${tab === "employees" ? tabLinkActive : tabLinkInactive}`}
                  >
                    <FaUser size={14} />
                    Mitarbeiter
                    <span className={`${tabLineBase} ${tab === "employees" ? "opacity-100" : ""}`} />
                  </button>

                  <button
                    type="button"
                    onClick={() => setTab("company")}
                    className={`${tabLinkBase} ${tab === "company" ? tabLinkActive : tabLinkInactive}`}
                  >
                    <FaCog size={14} />
                    Firmendaten
                    <span className={`${tabLineBase} ${tab === "company" ? "opacity-100" : ""}`} />
                  </button>

                  {/*<button
                    type="button"
                    onClick={() => setTab("general")}
                    className={`${tabLinkBase} ${tab === "general" ? tabLinkActive : tabLinkInactive}`}
                  >
                    <FaInfoCircle size={14} />
                    Allgemeine Infos
                    <span className={`${tabLineBase} ${tab === "general" ? "opacity-100" : ""}`} />
                  </button>*/}
                </div>

                {/* Actions on the right: + My Company + company dropdown */}
                <div className="flex flex-wrap items-center gap-2 ml-auto">
                  <button
                    type="button"
                    onClick={() => setShowCreateCompany(true)}
                    className="h-9 inline-flex items-center justify-center rounded-md bg-[#1477BC] hover:bg-[#0F5A93] text-white px-3 text-xs font-semibold font-roboto shadow-[0_2px_4px_rgba(20,119,188,0.16)] hover:shadow-[0_6px_14px_rgba(20,119,188,0.22)] transition-all"
                  >
                    + Neue Firma
                  </button>

                  {!companyEmpty && companies.length > 0 && (
                    <div className="w-[180px]">
                      <label className="sr-only">Company</label>
                      <div className="relative">
                        <select
                          value={selectedCompanyId || ""}
                          onChange={(e) => dispatch(setSelectedCompanyId(e.target.value))}
                          className="w-full h-9 appearance-none rounded-md border border-gray-200 bg-white px-2.5 pr-7 text-xs font-roboto text-secondary shadow-[0_1px_2px_rgba(0,0,0,0.05)] focus:outline-none focus:ring-2 focus:ring-[#C2DBFE]"
                        >
                          {companies.map((c: any) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                        <FaChevronDown
                          size={10}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Tab content: TeamPro */}
          {tab === "teampro" && selectedCompanyId && (
            <TeamProPanel companyId={selectedCompanyId} />
          )}

          {/* Tab content: Employees */}
          {tab === "employees" && (
            <div className={`${cardClass} p-5`}>
              <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <div>
                  <h3 className="text-base font-semibold font-roboto text-secondary">Mitarbeiter</h3>
                  <p className="text-sm text-gray-500 font-roboto">Mitarbeiter einladen und verwalten</p>
                </div>
                <button
                  type="button"
                  onClick={openInvite}
                  disabled={!selectedCompanyId}
                  className="rounded-lg bg-[#1477BC] hover:bg-[#0F5A93] text-white px-4 py-2 text-sm font-semibold font-roboto shadow-[0_2px_4px_rgba(20,119,188,0.25)] disabled:opacity-60"
                >
                  + Mitarbeiter einladen
                </button>
              </div>

              <div className="mt-5 overflow-auto">
                <table className="w-full min-w-[760px] border-collapse">
                  <thead>
                    <tr className="border-b border-gray-100">
                      <th className="text-left text-xs font-semibold text-gray-500 font-roboto py-3">Name</th>
                      <th className="text-left text-xs font-semibold text-gray-500 font-roboto py-3">Kontakt</th>
                      <th className="text-left text-xs font-semibold text-gray-500 font-roboto py-3">Status</th>
                      <th className="text-right text-xs font-semibold text-gray-500 font-roboto py-3">Aktionen</th>
                    </tr>
                  </thead>
                  <tbody>
                    {employeesListLoading ? (
                      Array.from({ length: 4 }).map((_, i) => (
                        <tr key={i} className="border-b border-gray-50">
                          <td className="py-4"><div className="h-4 w-56 bg-gray-100 rounded animate-pulse" /></td>
                          <td className="py-4"><div className="h-4 w-64 bg-gray-100 rounded animate-pulse" /></td>
                          <td className="py-4"><div className="h-6 w-28 bg-gray-100 rounded-full animate-pulse" /></td>
                          <td className="py-4 text-right"><div className="h-8 w-24 bg-gray-100 rounded animate-pulse ml-auto" /></td>
                        </tr>
                      ))
                    ) : employees.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-8 text-center text-sm text-gray-500 font-roboto">
                          Keine Mitarbeiter gefunden.
                        </td>
                      </tr>
                    ) : (
                      employees.map((row: CeoEmployeeRow) => {
                        const fullName = `${row.users.first_name || ""} ${row.users.last_name || ""}`.trim() || "-";
                        const email = row.users.email || row.users.lead_email || "-";
                        const phone = row.users.phone || row.users.lead_phone || "-";
                        return (
                          <tr key={row.user_id} className="border-b border-gray-50">
                            <td className="py-4 text-sm font-roboto text-secondary">{fullName}</td>
                            <td className="py-4 text-sm font-roboto text-gray-600">
                              <div className="flex flex-col">
                                <span>{email}</span>
                                <span className="text-xs text-gray-400">{phone}</span>
                              </div>
                            </td>
                            <td className="py-4">{statusChip(row)}</td>
                            <td className="py-4 text-right">
                              <div className="inline-flex items-center gap-2">
                                {/* actions same as before */}
                                <button
                                  type="button"
                                  title="View"
                                  aria-label="View employee"
                                  onClick={() => {
                                    toast.info(`Employee: ${fullName}`);
                                  }}
                                  className="h-8 w-8 inline-flex items-center justify-center rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition focus:outline-none focus:ring-2 focus:ring-indigo-200"
                                >
                                  <FaEye size={15} />
                                </button>
                                <button
                                  type="button"
                                  title="Edit"
                                  aria-label="Edit employee"
                                  onClick={() => openEdit(row)}
                                  className="h-8 w-8 inline-flex items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition focus:outline-none focus:ring-2 focus:ring-emerald-200"
                                >
                                  <FaPen size={14} />
                                </button>
                                <button
                                  type="button"
                                  title="Delete"
                                  aria-label="Remove employee"
                                  onClick={() => {
                                    setDeleteUserId(row.user_id);
                                    setShowDeleteDialog(true);
                                  }}
                                  className="h-8 w-8 inline-flex items-center justify-center rounded-lg bg-red-50 text-red-700 hover:bg-red-100 transition focus:outline-none focus:ring-2 focus:ring-red-200"
                                >
                                  <FaTrash size={14} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Tab content: Company data */}
          {tab === "company" && selectedCompany && (
            <div className={`${cardClass} p-5`}>
              <h3 className="text-base font-semibold font-roboto text-secondary">Firmendaten</h3>
              <p className="text-sm text-gray-500 font-roboto mt-1">Firmendaten bearbeiten</p>

              <div className="mt-5 grid gap-4 md:grid-cols-2">
                <div>
                  <label className="text-sm font-medium text-gray-700 font-roboto">Firmenname</label>
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-roboto focus:outline-none focus:ring-2 focus:ring-[#C2DBFE]"
                  />
                </div>

                <div>
                  <label className="text-sm font-medium text-gray-700 font-roboto">Anzahl der Mitarbeiter</label>
                  <input
                    type="text"
                    value={editEmployees}
                    onChange={(e) => setEditEmployees(e.target.value.replace(/[^0-9]/g, ""))}
                    inputMode="numeric"
                    className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-roboto focus:outline-none focus:ring-2 focus:ring-[#C2DBFE]"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="text-sm font-medium text-gray-700 font-roboto">Adresse</label>
                  <div className="mt-1">
                    <AddressAutocomplete
                      value={editAddress}
                      onChange={setEditAddress}
                      onAddressSelected={(d: any) => {
                        const full = [d?.address, d?.postal_code, d?.city].filter(Boolean).join(", ");
                        if (full) setEditAddress(full);
                      }}
                      placeholder="Search address"
                      className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-roboto focus:ring-2 focus:outline-none focus:ring-[#C2DBFE]"
                    />
                  </div>
                </div>
              </div>

              <div className="mt-5">
                <button
                  type="button"
                  onClick={async () => {
                    if (!selectedCompany) return;
                    try {
                      await dispatch(
                        updateMyCompany({
                          id: selectedCompany.id,
                          data: {
                            name: editName.trim(),
                            address: editAddress.trim(),
                            number_of_employees: Number(editEmployees) || 0,
                          },
                        }) as any,
                      ).unwrap();
                      toast.success("Company updated");
                    } catch (e: any) {
                      toast.error(e?.message || String(e));
                    }
                  }}
                  className="rounded-lg bg-[#1477BC] hover:bg-[#0F5A93] text-white px-4 py-2 text-sm font-semibold font-roboto shadow-[0_2px_4px_rgba(20,119,188,0.25)]"
                >
                  Änderungen speichern
                </button>
              </div>
            </div>
          )}

          {tab === "general" && (
            <div className={`${cardClass} p-5`}>
              <h3 className="text-base font-semibold font-roboto text-secondary">Allgemeine Informationen</h3>
              <p className="text-sm text-gray-500 font-roboto mt-1">
                The CEO and all employees share the same financial advisor. Changing the advisor will propagate to employees.
              </p>

              <div className="mt-5 flex flex-col md:flex-row md:items-end gap-3">
                <div className="w-full">
                  <label className="text-sm font-medium text-gray-700 font-roboto">Select financial advisor</label>
                  <select
                    value={selectedAdvisorId}
                    onChange={(e) => setSelectedAdvisorId(e.target.value)}
                    disabled={advisorLoading}
                    className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-roboto text-secondary focus:outline-none focus:ring-2 focus:ring-[#C2DBFE]"
                  >
                    <option value="">Choose advisor...</option>
                    {(advisorList || []).map((a) => (
                      <option key={a.id} value={a.id}>
                        {`${a.first_name} ${a.last_name}`.trim() || a.id}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  disabled={!selectedAdvisorId}
                  onClick={async () => {
                    try {
                      await api.put("/business/ceo/consultant", { consultant_id: selectedAdvisorId });
                      toast.success("Advisor assigned and propagated");
                      if (selectedCompanyId) {
                        dispatch(fetchCompanyEmployees({ companyId: selectedCompanyId }));
                      }
                    } catch (e: any) {
                      toast.error(e?.response?.data?.message || "Failed to assign advisor");
                    }
                  }}
                  className="rounded-lg bg-[#1477BC] hover:bg-[#0F5A93] text-white px-4 py-2 text-sm font-semibold font-roboto shadow-[0_2px_4px_rgba(20,119,188,0.25)] disabled:opacity-60"
                >
                  Save advisor
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <CompanyCreateModal
        isOpen={showCreateCompany}
        onClose={() => setShowCreateCompany(false)}
        isLoading={companiesLoading}
        onSubmit={async (data) => {
          try {
            await dispatch(createMyCompany(data) as any).unwrap();
            toast.success("Firma erfolgreich erstellt");
            setShowCreateCompany(false);
          } catch (e: any) {
            toast.error(e?.message || String(e));
          }
        }}
      />

      <InviteEmployeeModal
        isOpen={showInvite}
        title={inviteTitle}
        initial={inviteInitial}
        onClose={() => setShowInvite(false)}
        isLoading={employeesMutateLoading}
        onSubmit={async (form) => {
          if (!selectedCompanyId) {
            toast.error("Please create/select a company first");
            return;
          }
          try {
            if (editingUserId) {
              await dispatch(updateInvitedEmployee({ companyId: selectedCompanyId, userId: editingUserId, data: form }) as any).unwrap();
              toast.success("Employee updated");
            } else {
              await dispatch(inviteEmployee({ companyId: selectedCompanyId, data: form }) as any).unwrap();
              // Use a per-recipient message so that multiple invitations in
              // quick succession each surface their own toast instead of being
              // potentially de-duplicated by the toast container.
              toast.success(`Invitation sent to ${form.email}`);
            }
            setShowInvite(false);
            dispatch(fetchCompanyEmployees({ companyId: selectedCompanyId }));
          } catch (e: any) {
            toast.error(e?.message || String(e));
          }
        }}
      />

      <ConfirmationDialog
        isOpen={showDeleteDialog}
        title="Remove employee?"
        message="This will remove the employee from the company. The employee can still keep their FixFinanz account."
        confirmText="Remove"
        cancelText="Cancel"
        onCancel={() => {
          setShowDeleteDialog(false);
          setDeleteUserId(null);
        }}
        onConfirm={async () => {
          if (!selectedCompanyId || !deleteUserId) return;
          try {
            await dispatch(removeEmployee({ companyId: selectedCompanyId, userId: deleteUserId }) as any).unwrap();
            toast.success("Employee removed");
          } catch (e: any) {
            toast.error(e?.message || String(e));
          } finally {
            setShowDeleteDialog(false);
            setDeleteUserId(null);
          }
        }}
      />
    </div>
  );
}
