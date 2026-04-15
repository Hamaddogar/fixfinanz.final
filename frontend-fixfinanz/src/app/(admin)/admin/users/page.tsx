"use client";

import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import Header from "./table/Header";
import UserTable from "./table/UserTable";
import Pagination from "./table/Pagination";
import {
  fetchUsersInfo,
  localUpdateApproval,
  setCurrentFilters,
  setCurrentPage,
  FetchUsersInfoParams,
} from "@/redux/slices/usersSlice";
import { fetchLegalDocumentsByType } from "@/redux/slices/legalDocumentsSlice";
import { RootState } from "@/redux/store";
import { AppDispatch } from "@/redux/store";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

export default function UsersPage() {
  const dispatch = useDispatch<AppDispatch>();
  const {
    users,
    isLoading,
    error,
    totalPages,
    currentFilters,
  } = useSelector((state: RootState) => state.users);

  const [activeTab, setActiveTab] = useState<
    "advisors" | "users" | "leads" | "ceo-leads" | "advisor-leads"
  >("advisors");

  // Full tab change: updates tab, resets base filters for that tab and fetches
  const handleTabChange = (
    tab: "advisors" | "users" | "leads" | "ceo-leads" | "advisor-leads",
  ) => {
    setActiveTab(tab);

    const base: FetchUsersInfoParams = {
      page: 1,
      limit: currentFilters.limit || 20,
    };

    if (tab === "advisors") {
      base.role_group = "advisors";
    } else if (tab === "users") {
      base.role = "user";
      base.signup = true;
      base.lead_type = undefined;
    } else if (tab === "leads") {
      base.role = "user";
      base.signup = false;
      // Only normal leads. This keeps pagination/counts correct and prevents
      // CEO leads from appearing in the Leads tab.
      base.lead_type = "normal";
    } else if (tab === "ceo-leads") {
      base.role = "user";
      base.signup = false;
      base.lead_type = "ceo";
    } else if (tab === "advisor-leads") {
      base.role = "user";
      base.signup = false;
      base.lead_type = "advisor";
    }

    dispatch(setCurrentPage(1));
    dispatch(setCurrentFilters(base));
    dispatch(fetchUsersInfo(base));
  };

  // Preload current active legal document versions so the table can compare
  // "accepted" vs "currently active" versions.
  useEffect(() => {
    dispatch(fetchLegalDocumentsByType("terms_and_conditions"));
    dispatch(fetchLegalDocumentsByType("privacy_policy"));
    dispatch(fetchLegalDocumentsByType("data_processing_agreement"));
  }, [dispatch]);

  // Initial load: default to Advisors tab
  useEffect(() => {
    handleTabChange("advisors");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Apply any client-side post-filters that are purely visual and cheap,
  // to guarantee correct behaviour even if the backend misses some rows.
  let filteredUsers = users ?? [];

  // Enforce Active / Inactive status on the client in addition to server-side filter
  if (currentFilters.is_active === true) {
    filteredUsers = filteredUsers.filter((u) => u.is_active === true);
  } else if (currentFilters.is_active === false) {
    filteredUsers = filteredUsers.filter((u) => u.is_active === false);
  }

  // Safety net: CEO Leads tab must ONLY show leads marked as lead_type='ceo'.
  // (Other lead tabs are filtered server-side, but we keep a client clamp as well.)
  if (activeTab === "ceo-leads") {
    filteredUsers = filteredUsers.filter((u: any) => u?.lead_type === "ceo");
  }

  if (activeTab === "advisor-leads") {
    filteredUsers = filteredUsers.filter((u: any) => u?.lead_type === "advisor");
  }

  // Hard clamp to the current page size so a single page can never render
  // more rows than selected in the paginator, even if another part of the
  // app accidentally polluted the shared users state.
  const currentPageSize = currentFilters.limit || 20;
  const visibleUsers = filteredUsers.slice(0, currentPageSize);

  const handleApprovalToggle = (userId: string) => {
    dispatch(localUpdateApproval(userId));
  };

  const handleDeleteUser = (userId: string) => {
    console.log(userId);
    // dispatch(deleteUser(userId));
  };

  // Show loading state
  const showLoadingState = isLoading;

  return (
    <div className="w-full h-full">
      <ToastContainer
        position="top-right"
        autoClose={3000}
        hideProgressBar={false}
        newestOnTop
        closeOnClick
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
        theme="light"
      />
      <div className="bg-white shadow rounded-lg overflow-x-hidden w-full px-8">
        {/* Header needs to know which tab is active so that Reset and filters
            always respect the tab's base query (Advisors / Users / Leads).
            It can also request a full tab change (including filters + fetch) */}
        <Header activeTab={activeTab} onTabChange={handleTabChange} />

        {/* Tabs: Advisors / Users / Leads / CEO Leads / Advisor Leads */}
        <div className="mt-4 mb-4">
            <div className="grid grid-cols-5 gap-4">
            {[
              { key: "advisors", label: "Finanzberater" },
              { key: "users", label: "Nutzer" },
              { key: "leads", label: "Leads" },
              { key: "ceo-leads", label: "CEO Leads" },
              { key: "advisor-leads", label: "Finanzberater Leads" },
            ].map((tab) => {
              const isActive =
                activeTab ===
                (tab.key as
                  | "advisors"
                  | "users"
                  | "leads"
                  | "ceo-leads"
                  | "advisor-leads");
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() =>
                    handleTabChange(
                      tab.key as
                        | "advisors"
                        | "users"
                        | "leads"
                        | "ceo-leads"
                        | "advisor-leads",
                    )
                  }
                  className={`w-full rounded-xl border px-4 py-3 text-sm font-semibold text-left transition-all duration-200 shadow-sm flex items-center justify-between ${
                    isActive
                      ? "bg-gradient-to-r from-[#002d51] to-[#004080] text-white border-transparent shadow-md scale-[1.01]"
                      : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-white hover:border-[#002d51]/40 hover:shadow-md"
                  }`}
                >
                  <span>{tab.label}</span>
                  {isActive && (
                    <span className="text-xs font-medium uppercase tracking-wide opacity-80">
                      Ausgewählt
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {showLoadingState && (
          <div className="text-center p-6">
            <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500 mx-auto"></div>
            <p className="mt-2 text-gray-600">Nutzer werden geladen...</p>
          </div>
        )}

        {error && (
          <div className="text-center p-6 text-red-500">
            <p className="font-medium">Fehler beim Laden der Nutzer</p>
            <p className="text-sm">{error}</p>
          </div>
        )}

        {!showLoadingState && (
          <div className="overflow-x-auto min-w-full">
            <UserTable
              users={visibleUsers}
              onApprovalToggle={handleApprovalToggle}
              onDelete={handleDeleteUser}
            />
          </div>
        )}

        {totalPages > 1 && !showLoadingState && <Pagination />}
      </div>
    </div>
  );
}
