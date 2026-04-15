"use client";
import { useMemo, useState, useEffect } from "react";
import { FaTools, FaUserFriends } from "react-icons/fa";
import { IoIosAdd, IoMdArrowDropdown } from "react-icons/io";
import Link from "next/link";
import { PiExportBold } from "react-icons/pi";
import PipelineModal from "../../components/pipeline/ManagePiplelineDialouge";
import NewDealModal from "../../components/pipeline/NewDealModel";
import ImportContactModal from "../../components/pipeline/ImportContactModel";
import AgencyMobileHeader from "../../components/pipeline/AgencyMobileHeader";
import { BsQuestionCircleFill } from "react-icons/bs";
import Image from "next/image";
import { IoCall } from "react-icons/io5";
import StrategyPreparationModal from "../../components/pipeline/StrategyPreprationModel";
import PhoneDialerModal from "../../components/pipeline/PhoneDialerModal";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "@/redux/store";
import { fetchFinancialAdvisorUsers } from "@/redux/slices/usersSlice";
import type { User } from "@/types/TUser";

interface AdvisorRow {
  id: string;
  firstName: string;
  lastName: string;
  company: string;
  phone: string;
  email: string;
  stage: string;
  lastActivity: string;
  leadOrigin: string;
  status: string;
  createdAt: string;
  advisorType: string;
  profileImg?: string;
}

export default function AgencyPipelinePage() {
  const dispatch = useDispatch<AppDispatch>();
  const { pipelines } = useSelector((state: RootState) => state.pipeline);
  const { stages } = useSelector((state: RootState) => state.stage);
  const {
    financialAdvisors,
    financialAdvisorLoading,
    financialAdvisorError,
    financialAdvisorCurrentPage,
    financialAdvisorTotalPages,
    totalFinancialAdvisors,
  } = useSelector((state: RootState) => state.users);
  const [isPipelineModalOpen, setIsPipelineModalOpen] = useState(false);
  const [isNewDealModalOpen, setIsNewDealModalOpen] = useState(false);
  const [isImportContactModalOpen, setIsImportContactModalOpen] =
    useState(false);
  const [isStrategyPreparationModalOpen, setIsStrategyPreparationModalOpen] =
    useState(false);
  const [isPhoneDialerModalOpen, setIsPhoneDialerModalOpen] = useState(false);
  const [selectedContact, setSelectedContact] = useState<
    | {
        name?: string;
        phone?: string;
        company?: string;
        email?: string;
      }
    | undefined
  >(undefined);
  const [isMobileView, setIsMobileView] = useState(false);

  const [search, setSearch] = useState("");
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    const checkIsMobile = () => {
      setIsMobileView(window.innerWidth < 999);
    };

    checkIsMobile();

    window.addEventListener("resize", checkIsMobile);

    return () => {
      window.removeEventListener("resize", checkIsMobile);
    };
  }, []);

  // Load financial advisors for Agency Pipeline (admin-only)
  useEffect(() => {
    dispatch(fetchFinancialAdvisorUsers({ page: 1, limit: pageSize }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch]);

  const handleCallClick = () => {
    setSelectedContact(undefined);
    setIsPhoneDialerModalOpen(true);
  };

  const formatDateTime = (iso?: string | null) => {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);

    return d
      .toLocaleString("de-DE", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      })
      .replace(",", " -")
      .padStart(2, "0")
      .concat(" Uhr");
  };

  const getLeadOriginLabel = (platform?: string | null): string => {
    const p = String(platform || "").toLowerCase().trim();
    if (p === "fb" || p === "facebook") return "Meta (Facebook)";
    if (p === "ig" || p === "instagram") return "Meta (Instagram)";
    if (p === "meta") return "Meta";
    // Default requirement: existing advisors are treated as manual
    return "Manual";
  };

  const getAdvisorTypeLabel = (role?: string | null): string => {
    const r = String(role || "").toLowerCase().trim();
    if (r === "free-financial-advisor") return "Free";
    if (r === "premium-financial-advisor") return "Premium";
    if (r === "agency-financial-advisor") return "Agency";
    if (r === "financial-advisor") return "Advisor";
    return r || "-";
  };

  const rows: AdvisorRow[] = useMemo(() => {
    const base = (financialAdvisors || [])
      .filter((u: User) => {
        const role = String(u.role || "").toLowerCase();
        return role.endsWith("financial-advisor");
      })
      .map((u: User) => {
        const phone = (u.phone || u.phoneNumber || "") as string;
        const company =
          (u.customers as any)?.company_name ||
          (u.profiles as any)?.company_name ||
          "-";
        const leadOrigin = getLeadOriginLabel((u as any).platform);

        return {
          id: u.id,
          firstName: u.first_name || u.profiles?.first_name || "",
          lastName: u.last_name || u.profiles?.last_name || "",
          company: company || "-",
          phone: phone || "-",
          email: u.email || "-",
          stage: "Standard",
          lastActivity: leadOrigin === "Manual" ? "Added manually" : "Meta",
          leadOrigin,
          status: u.is_active ? "Aktiv" : "Inaktiv",
          createdAt: formatDateTime(u.created_at),
          advisorType: getAdvisorTypeLabel(u.role),
          profileImg: u.avatar_url || u.profiles?.avatar_url || undefined,
        };
      });

    const q = search.trim().toLowerCase();
    if (!q) return base;

    return base.filter((r) => {
      const name = `${r.firstName} ${r.lastName}`.toLowerCase();
      return (
        name.includes(q) ||
        String(r.email || "").toLowerCase().includes(q) ||
        String(r.phone || "").toLowerCase().includes(q) ||
        String(r.company || "").toLowerCase().includes(q)
      );
    });
  }, [financialAdvisors, search]);

  // Defensive clamp: render at most `pageSize` rows even if the backend
  // mistakenly returns more than requested.
  const displayRows = useMemo(() => {
    return rows.slice(0, pageSize);
  }, [rows, pageSize]);

  const startEntry =
    totalFinancialAdvisors > 0 && displayRows.length > 0
      ? (financialAdvisorCurrentPage - 1) * pageSize + 1
      : 0;

  const endEntry = startEntry > 0 ? startEntry + displayRows.length - 1 : 0;

  const handlePageChange = (page: number) => {
    if (page < 1 || page > financialAdvisorTotalPages) return;
    dispatch(fetchFinancialAdvisorUsers({ page, limit: pageSize }));
  };

  const handlePageSizeChange = (newPageSize: number) => {
    setPageSize(newPageSize);
    dispatch(fetchFinancialAdvisorUsers({ page: 1, limit: newPageSize }));
  };

  const getPageNumbers = () => {
    const pages: (number | null)[] = [];
    const maxVisiblePages = 5;

    if (financialAdvisorTotalPages <= maxVisiblePages) {
      for (let i = 1; i <= financialAdvisorTotalPages; i++) {
        pages.push(i);
      }
      return pages;
    }

    pages.push(1);

    let startPage = Math.max(2, financialAdvisorCurrentPage - 1);
    let endPage = Math.min(
      financialAdvisorTotalPages - 1,
      financialAdvisorCurrentPage + 1
    );

    if (financialAdvisorCurrentPage <= 3) {
      endPage = Math.min(5, financialAdvisorTotalPages - 1);
    }

    if (financialAdvisorCurrentPage >= financialAdvisorTotalPages - 2) {
      startPage = Math.max(2, financialAdvisorTotalPages - 4);
    }

    if (startPage > 2) {
      pages.push(null);
    }

    for (let i = startPage; i <= endPage; i++) {
      pages.push(i);
    }

    if (endPage < financialAdvisorTotalPages - 1) {
      pages.push(null);
    }

    pages.push(financialAdvisorTotalPages);

    return pages;
  };

  const handleContactCallClick = (row: AdvisorRow) => {
    setSelectedContact({
      name: `${row.firstName} ${row.lastName}`,
      phone: row.phone,
      company: row.company,
      email: row.email,
    });
    setIsPhoneDialerModalOpen(true);
  };

  return (
    <div className="bg-gray-100">
      {isMobileView ? (
        <AgencyMobileHeader
          onManagePipelineClick={() => setIsPipelineModalOpen(true)}
          onStrategyPreparationClick={() =>
            setIsStrategyPreparationModalOpen(true)
          }
          onNewDealClick={() => setIsNewDealModalOpen(true)}
          onImportContactClick={() => setIsImportContactModalOpen(true)}
          contactCount={totalFinancialAdvisors}
        />
      ) : (
        <header className="bg-base text-white p-4">
          <div className="">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-8">
                <Link
                  href=""
                  onClick={(e) => {
                    e.preventDefault();
                    setIsPipelineModalOpen(true);
                  }}
                  className="flex items-center bg-[#FFC107] justify-center hover:bg-[#FFCA2C] text-black font-bold py-2 px-4 rounded"
                >
                  <span className="mr-2">
                    <FaTools />
                  </span>
                  <div>
                    <span className="block font-normal text-center ">
                      Pipelines verwalten
                    </span>
                  </div>
                </Link>

                <div className="flex items-center cursor-pointer">
                  <span className="mr-2 font-semibold">All Contacts</span>
                  <span className="bg-yellow-400 text-black rounded-full px-2 py-0.5 text-xs">
                    {totalFinancialAdvisors}
                  </span>
                </div>
                <div className="flex items-center cursor-pointer">
                  <span className="mr-2 font-semibold">Pipelines</span>
                  <IoMdArrowDropdown />
                </div>
              </div>

              <div className="flex items-center space-x-4">
                <Link
                  href=""
                  className="flex items-center font-semibold"
                  onClick={(e) => {
                    e.preventDefault();
                    setIsNewDealModalOpen(true);
                  }}
                >
                  <IoIosAdd size={28} className="mr-1" />
                  <span>New Deal</span>
                </Link>
                
                {/*
                <Link
                  href=""
                  onClick={(e) => {
                    e.preventDefault();
                    setIsImportContactModalOpen(true);
                  }}
                  className="flex items-center font-semibold"
                >
                  <PiExportBold size={24} className="mr-2" />
                  <span>Kontakt importieren</span>
                </Link>
                */}
                
                <Link
                  href=""
                  className="flex items-center font-semibold"
                  onClick={(e) => {
                    e.preventDefault();
                    setIsStrategyPreparationModalOpen(true);
                  }}
                >
                  <BsQuestionCircleFill size={20} className="mr-2" />
                  <span>Strategy preparation</span>
                </Link>
                <Link
                  href="/admin/co-admin-contact"
                  className="flex items-center bg-white w-[80px] p-2 rounded-md font-semibold"
                >
                  <Image
                    src="/images/icons/hubspot.png"
                    alt="hubspot"
                    width={80}
                    height={80}
                  />
                </Link>
                <Link
                  href=""
                  onClick={handleCallClick}
                  className="flex items-center bg-[#198754] p-2 rounded-md font-semibold text-white"
                >
                  <IoCall size={16} className="mr-1" /> Call
                </Link>

                <div className="relative">
                  <input
                    type="text"
                    placeholder="Suchen..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="bg-white text-gray-800 rounded-md py-2 px-4 w-full"
                  />
                </div>
              </div>
            </div>
          </div>
        </header>
      )}

      <main className="my-6 px-4 ">
        <div className="bg-white rounded-lg shadow-sm p-4 overflow-x-auto  w-full">
          <table className="min-w-full divide-y divide-gray-200 border-b border-gray-400 ">
            <thead>
              <tr>
                <th className="py-3 px-2 text-left">#</th>
                <th className="py-3 px-2 text-left font-bold text-[12px] text-primary">
                  Profiles
                </th>
                <th className="py-3 px-2 text-left font-bold text-[12px] text-primary">
                  Vorname
                </th>
                <th className="py-3 px-2 text-left font-bold text-[12px] text-primary">
                  Nachname
                </th>
                <th className="py-3 px-2 text-left font-bold text-[12px] text-primary">
                  Firma
                </th>
                <th className="py-3 px-2 text-left font-bold text-[12px] text-primary">
                  Telefon-Nr.
                </th>
                <th className="py-3 px-2 text-left font-bold text-[12px] text-primary">
                  E-Mail
                </th>
                <th className="py-3 px-2 text-left font-bold text-[12px] text-primary">
                  Stage
                </th>
                <th className="py-3 px-2 text-left font-bold text-[12px] text-primary">
                  Letzte Aktivität
                </th>
                <th className="py-3 px-2 text-left font-bold text-[12px] text-primary">
                  Lead-Herkunft
                </th>
                <th className="py-3 px-2 text-left font-bold text-[12px] text-primary">
                  Status
                </th>
                <th className="py-3 px-2 text-left font-bold text-[12px] text-primary">
                  Erstellt:
                </th>
                <th className="py-3 px-2 text-left font-bold text-[12px] text-primary">
                  Lead-Status
                </th>
                <th className="py-3 px-2 text-left font-bold text-[12px] text-primary">
                  Aktionen
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 border-b border-gray-300">
              {financialAdvisorLoading ? (
                <tr>
                  <td colSpan={13} className="py-16 text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500 mx-auto"></div>
                    <p className="mt-2 text-gray-600 text-sm">Loading advisors...</p>
                  </td>
                </tr>
              ) : displayRows.length === 0 ? (
                <tr>
                  <td colSpan={13} className="py-16 text-center">
                    <h2 className="text-2xl font-semibold text-primary mb-2">
                      Noch keine Kundenanfragen
                    </h2>
                    <p className="text-gray-600 text-xs mb-4">
                      Du hast derzeit keine neuen Kundenanfragen.
                    </p>
                    <button className="bg-[#ffc107] hover:bg-[#ffca2c] border-none text-black font-bold py-3 px-6 rounded-md flex items-center mx-auto">
                      <FaUserFriends className="mr-2" />
                      <span>Neue Kunden erhalten</span>
                    </button>
                  </td>
                </tr>
              ) : (
                displayRows.map((row, index) => (
                  <tr key={row.id} className="hover:bg-gray-50">
                    <td className="py-4 px-2 text-xs">{index + 1}</td>
                    <td className="py-4 px-2">
                      <div className="w-12 h-12 rounded-full overflow-hidden bg-gray-200">
                        {row.profileImg ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={row.profileImg}
                            alt={`${row.firstName} ${row.lastName}`}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-gray-500">
                            {(row.firstName || " ").charAt(0)}
                            {(row.lastName || " ").charAt(0)}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="py-4 px-2 text-xs">{row.firstName}</td>
                    <td className="py-4 px-2 text-xs">{row.lastName}</td>
                    <td className="py-4 px-2 text-xs">{row.company}</td>
                    <td className="py-4 px-2 text-xs">{row.phone}</td>
                    <td className="py-4 px-2 text-xs">{row.email}</td>
                    <td className="py-4 px-2 text-xs">
                      <span className="bg-[#ffc107] text-black px-3 py-1 rounded-full">
                        {row.stage}
                      </span>
                    </td>
                    <td className="py-4 px-2 text-xs">{row.lastActivity}</td>
                    <td className="py-4 px-2 text-xs">{row.leadOrigin}</td>
                    <td className="py-4 px-2 text-xs">
                      <span
                        className={`px-3 py-1 rounded-full ${
                          row.status === "Aktiv"
                            ? "bg-green-100 text-green-700"
                            : "bg-gray-100 text-gray-700"
                        }`}
                      >
                        {row.status}
                      </span>
                    </td>
                    <td className="py-4 px-2 text-xs">{row.createdAt}</td>
                    <td className="py-4 px-2 text-xs">{row.advisorType}</td>
                    <td className="py-4 px-2 text-xs">
                      <button
                        onClick={() => handleContactCallClick(row)}
                        className="bg-green-500 text-white p-1 rounded-full"
                        title="Call this advisor"
                      >
                        <IoCall size={16} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
          <div className="mt-4 flex justify-between items-center py-2 px-1">
            <div className="flex items-center gap-4">
              <div className="text-sm text-gray-500">
                Zeige {displayRows.length} Einträge ({startEntry} bis {endEntry}) von {totalFinancialAdvisors}
              </div>

              <div className="flex items-center gap-2">
                <span className="text-sm text-gray-500">Anzeigen:</span>
                <select
                  className="border border-gray-300 rounded px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  value={pageSize}
                  onChange={(e) => handlePageSizeChange(Number(e.target.value))}
                >
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                </select>
                <span className="text-sm text-gray-500">pro Seite</span>
              </div>
            </div>

            {financialAdvisorTotalPages > 1 && (
              <div className="flex">
                <button
                  onClick={() => handlePageChange(financialAdvisorCurrentPage - 1)}
                  disabled={financialAdvisorCurrentPage === 1}
                  className={`relative px-3 py-1 border-gray-300 border text-sm ${
                    financialAdvisorCurrentPage === 1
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
                      className={`relative px-3 py-1 border border-gray-300 text-sm ${
                        page === financialAdvisorCurrentPage
                          ? "bg-[#002D51] text-white border-[#002D51] z-10"
                          : "bg-white text-gray-500 hover:bg-gray-50"
                      } ${index > 0 ? "-ml-px" : ""}`}
                    >
                      {page}
                    </button>
                  )
                )}

                <button
                  onClick={() => handlePageChange(financialAdvisorCurrentPage + 1)}
                  disabled={financialAdvisorCurrentPage === financialAdvisorTotalPages}
                  className={`relative px-3 py-1 border-gray-300 border text-sm -ml-px ${
                    financialAdvisorCurrentPage === financialAdvisorTotalPages
                      ? "bg-gray-100 text-gray-400 cursor-not-allowed"
                      : "bg-white text-gray-500 hover:bg-gray-50"
                  }`}
                >
                  Nächste
                </button>
              </div>
            )}
          </div>
        </div>
      </main>

      <PipelineModal
        isOpen={isPipelineModalOpen}
        onClose={() => setIsPipelineModalOpen(false)}
        setIsCreatingPipeline={() => {}}
      />

      {/* Surface potential API error (admin-only endpoint) */}
      {financialAdvisorError && (
        <div className="px-4 pb-4 text-sm text-red-600">
          {financialAdvisorError}
        </div>
      )}

      <NewDealModal
        isOpen={isNewDealModalOpen}
        onClose={() => setIsNewDealModalOpen(false)}
      />

      <ImportContactModal
        isOpen={isImportContactModalOpen}
        onClose={() => setIsImportContactModalOpen(false)}
        pipelines={pipelines.map((p) => ({
          id: p.id.toString(),
          name: p.name,
        }))}
        stages={stages}
      />

      <StrategyPreparationModal
        isOpen={isStrategyPreparationModalOpen}
        onClose={() => setIsStrategyPreparationModalOpen(false)}
      />

      <PhoneDialerModal
        isOpen={isPhoneDialerModalOpen}
        onClose={() => setIsPhoneDialerModalOpen(false)}
        contactData={selectedContact}
      />
    </div>
  );
}
