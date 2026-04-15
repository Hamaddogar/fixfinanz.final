import React, { useState, useRef, useEffect, ReactNode } from "react";
import { FaUsers, FaUserCheck } from "react-icons/fa";
import { IoMdArrowDropdown } from "react-icons/io";
import { LiaTimesSolid } from "react-icons/lia";
import { LuCalendarDays } from "react-icons/lu";
import { MdVerified, MdFilePresent } from "react-icons/md";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "@/redux/store";
import {
  fetchUsersInfo,
  FetchUsersInfoParams,
  setCurrentFilters,
} from "@/redux/slices/usersSlice";

interface FilterButtonProps {
  icon: ReactNode;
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

  // Close dropdown when clicking outside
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

  // Find the active item to show in button
  const activeItem = items.find(item => item.value === activeValue);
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
        <IoMdArrowDropdown
          size={18}
          className={`transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>

      {isOpen && (
        <div className="absolute left-0 mt-2 w-full min-w-[200px] bg-white rounded-lg shadow-xl z-20 border border-gray-200 overflow-hidden">
          <div className="py-2">
            {items.map((item, index) => (
              <div
                key={index}
                onClick={() => handleItemClick(item.value)}
                className={`px-4 py-3 hover:bg-[#f8fafc] cursor-pointer transition-colors duration-150 text-sm ${activeValue === item.value
                  ? 'bg-[#002d51] text-white font-medium'
                  : 'text-gray-700 hover:text-[#002d51]'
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

interface StatusFilterProps {
  onSelect: (status: string) => void;
  currentStatus?: string;
  options?: Array<{
    label: string;
    value: string;
  }>;
}

const StatusFilter: React.FC<StatusFilterProps> = ({
  onSelect,
  currentStatus,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const statusOptions = [
    { label: "Aktive Nutzer", value: "active" },
    { label: "Inaktive Nutzer", value: "inactive" },
  ];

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

  const handleStatusSelect = (status: string) => {
    onSelect(status);
    setIsOpen(false);
  };

  const isActive = !!currentStatus;
  const activeStatusOption = statusOptions.find(opt => opt.value === currentStatus);
  const buttonLabel = isActive && activeStatusOption ? activeStatusOption.label : "Nutzerstatus";

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`px-4 py-2.5 rounded-lg flex items-center gap-2 transition-all duration-200 text-sm font-medium shadow-sm ${isActive
          ? "bg-[#002d51] text-white border-2 border-[#004080] shadow-md transform scale-[1.02]"
          : "bg-white text-[#002d51] border border-[#002d51] hover:bg-[#f8fafc] hover:border-[#004080]"
          }`}
      >
        <span className="text-base">
          {currentStatus === 'active' ? (
            <div className="w-3 h-3 bg-green-500 rounded-full"></div>
          ) : currentStatus === 'inactive' ? (
            <div className="w-3 h-3 bg-red-500 rounded-full"></div>
          ) : (
            <FaUserCheck />
          )}
        </span>
        <span className="whitespace-nowrap">{buttonLabel}</span>
        <IoMdArrowDropdown
          size={18}
          className={`transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>

      {/* Status Selection Dropdown */}
      {isOpen && (
        <div className="absolute left-0 mt-2 w-full min-w-[200px] bg-white rounded-lg shadow-xl z-20 border border-gray-200 overflow-hidden">
          <div className="py-2">
            <div className="px-4 py-2 bg-[#002d51] text-white text-sm font-medium">
              Nutzerstatus auswählen
            </div>
            {statusOptions.map((option, index) => (
              <div
                key={index}
                onClick={() => handleStatusSelect(option.value)}
                className={`px-4 py-3 hover:bg-[#f8fafc] cursor-pointer transition-colors duration-150 text-sm flex items-center gap-3 ${currentStatus === option.value
                  ? 'bg-[#002d51] text-white font-medium'
                  : 'text-gray-700 hover:text-[#002d51]'
                  }`}
              >
                <div className={`w-3 h-3 rounded-full ${option.value === 'active' ? 'bg-green-500' : 'bg-red-500'
                  }`}></div>
                {option.label}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

interface LargeActionButtonProps {
  icon: ReactNode;
  label: string;
  description: string;
  onClick: () => void;
  isActive?: boolean;
  activeColor: string;
}

const LargeActionButton: React.FC<LargeActionButtonProps> = ({
  icon,
  label,
  description,
  onClick,
  isActive = false,
  activeColor,
}) => {
  return (
    <button
      onClick={onClick}
      className={`relative overflow-hidden group p-4 rounded-xl border-2 transition-all duration-300 transform hover:scale-[1.02] ${isActive
        ? `${activeColor} border-opacity-50 shadow-lg`
        : "bg-white border-[#002d51]/20 hover:border-[#002d51]/40 hover:shadow-md"
        }`}
    >
      {/* Background gradient effect */}
      <div className={`absolute inset-0 opacity-0 group-hover:opacity-10 transition-opacity duration-300 ${isActive ? 'opacity-10' : ''
        } bg-gradient-to-br from-[#002d51] to-[#004080]`}></div>

      <div className="relative flex flex-col items-center text-center space-y-2">
        <div className={`text-3xl transition-colors duration-300 ${isActive ? 'text-white' : 'text-[#002d51] group-hover:text-[#004080]'
          }`}>
          {icon}
        </div>
        <div>
          <div className={`font-semibold text-sm transition-colors duration-300 ${isActive ? 'text-white' : 'text-[#002d51] group-hover:text-[#004080]'
            }`}>
            {label}
          </div>
          <div className={`text-xs mt-1 transition-colors duration-300 ${isActive ? 'text-white/80' : 'text-gray-600 group-hover:text-[#002d51]/80'
            }`}>
            {description}
          </div>
        </div>
      </div>

      {/* Active indicator */}
      {isActive && (
        <div className="absolute top-2 right-2">
          <div className="w-3 h-3 bg-white rounded-full animate-pulse"></div>
        </div>
      )}
    </button>
  );
};

interface UsersHeaderProps {
  activeTab: "advisors" | "users" | "leads" | "ceo-leads" | "advisor-leads";
  // Optional callback so role filter can switch the visible tab
  onTabChange?: (tab: "advisors" | "users" | "leads" | "ceo-leads" | "advisor-leads") => void;
}

const Header: React.FC<UsersHeaderProps> = ({ activeTab, onTabChange }) => {
  const dispatch = useDispatch<AppDispatch>();
  // Single source of truth for filters: always use Redux state so
  // header filters and pagination stay perfectly in sync.
  const currentFilters =
    useSelector((state: RootState) => state.users.currentFilters) ||
    ({ page: 1, limit: 20 } as FetchUsersInfoParams);

  // Apply filters and fetch data
  const applyFilters = (newFilters: Partial<FetchUsersInfoParams>) => {
    const updatedFilters = {
      ...currentFilters,
      ...newFilters,
      page: 1, // Reset to first page when applying new filters
    };
    
    // Remove undefined values from filters
    Object.keys(updatedFilters).forEach(key => {
      if (updatedFilters[key as keyof FetchUsersInfoParams] === undefined) {
        delete updatedFilters[key as keyof FetchUsersInfoParams];
      }
    });
    // Save filters to Redux state for pagination
    dispatch(setCurrentFilters(updatedFilters));
    dispatch(fetchUsersInfo(updatedFilters));
  };

  // Role filter options used in Advisors/Users/Leads tabs so users can filter
  // by any concrete role that exists in the system.
  const roleItems = [
    { label: "👑 Admin", value: "admin" },
    { label: "🛡️ Co-Admin", value: "co-admin" },
    { label: "📊 Manager", value: "manager" },
    { label: "💎 Premium Advisor", value: "premium-financial-advisor" },
    { label: "🆓 Free Advisor", value: "free-financial-advisor" },
    { label: "🏢 Agency Financial Advisor", value: "agency-financial-advisor" },
    { label: "💼 Financial Advisor", value: "financial-advisor" },
    { label: "👤 User", value: "user" },
    { label: "🌱 Lead", value: "lead" },
    { label: "👔 CEO Lead", value: "ceo-lead" },
    { label: "🧑‍💼 Advisor Lead", value: "advisor-lead" },
  ];

  console.debug("Role items:", roleItems);

  // Registration date filter options
  const registrationDateItems = [
    { label: "📅 Today", value: "today" },
    { label: "📊 Last 7 days", value: "last_7_days" },
    { label: "📈 Last 30 days", value: "last_month" },
    { label: "🗓️ Last 3 months", value: "last_3_months" },
    { label: "📋 Last year", value: "last_year" },
  ];

  console.debug("Registration date items:", registrationDateItems);

  const handleRoleFilter = (value: string) => {
    // Helper: treat current filters as an active "User", "Lead" or "CEO Lead" role filter
    const isUserFilterActive =
      currentFilters.role === "user" && currentFilters.signup === true;
    const isCeoLeadFilterActive =
      currentFilters.role === "user" &&
      currentFilters.signup === false &&
      currentFilters.lead_type === "ceo";
    const isAdvisorLeadFilterActive =
      currentFilters.role === "user" &&
      currentFilters.signup === false &&
      currentFilters.lead_type === "advisor";
    const isLeadFilterActive =
      currentFilters.role === "user" &&
      currentFilters.signup === false &&
      currentFilters.lead_type === "normal";
    const isAdvisorFilterActive =
      currentFilters.role_group === "advisors" && !currentFilters.role;

    // Lead = role "user" + signup = false, and visually switch to Leads tab
    if (value === "lead") {
      // Generic "Lead" role filter always drives the general Leads tab.
      onTabChange?.("leads");

      if (isLeadFilterActive) {
        // Toggle off Lead filter (clear role, signup, lead_type and any advisor grouping)
        applyFilters({
          role: undefined,
          signup: undefined,
          lead_type: undefined,
          role_group: undefined,
        });
      } else {
        // Activate Lead filter: role=user + signup=false + lead_type=normal
        // (server-side separation keeps pagination/counts correct)
        applyFilters({
          role_group: undefined,
          role: "user",
          signup: false,
          lead_type: "normal",
        });
      }
      return;
    }

    // CEO Lead = role "user" + signup = false + lead_type = 'ceo', and visually switch to CEO Leads tab
    if (value === "ceo-lead") {
      onTabChange?.("ceo-leads");

      if (isCeoLeadFilterActive) {
        // Toggle off CEO Lead filter (clear role, signup, lead_type and any advisor grouping)
        applyFilters({
          role: undefined,
          signup: undefined,
          lead_type: undefined,
          role_group: undefined,
        });
      } else {
        // Activate CEO Lead filter: role=user + signup=false + lead_type=ceo, drop any advisor grouping
        applyFilters({
          role_group: undefined,
          role: "user",
          signup: false,
          lead_type: "ceo",
        });
      }
      return;
    }

    // Advisor Lead = role "user" + signup = false + lead_type = 'advisor'
    if (value === "advisor-lead") {
      onTabChange?.("advisor-leads");

      if (isAdvisorLeadFilterActive) {
        // Toggle off Advisor Lead filter
        applyFilters({
          role: undefined,
          signup: undefined,
          lead_type: undefined,
          role_group: undefined,
        });
      } else {
        // Activate Advisor Lead filter: role=user + signup=false + lead_type=advisor
        applyFilters({
          role_group: undefined,
          role: "user",
          signup: false,
          lead_type: "advisor",
        });
      }
      return;
    }

    // User = role "user" + signup = true, and visually switch to Users tab
    if (value === "user") {
      onTabChange?.("users");

      if (isUserFilterActive) {
        // Toggle off User filter (clear role, signup, and any advisor grouping)
        applyFilters({
          role: undefined,
          signup: undefined,
          role_group: undefined,
        });
      } else {
        // Activate User filter: role=user + signup=true, make sure we drop any role_group
        applyFilters({
          role_group: undefined,
          role: "user",
          signup: true,
        });
      }
      return;
    }

    // Advisor = grouped advisor roles, and visually switch to Advisors tab
    if (value === "advisor") {
      onTabChange?.("advisors");

      if (isAdvisorFilterActive) {
        // Toggle off Advisor group filter
        applyFilters({
          role_group: undefined,
        });
      } else {
        // Activate Advisor group filter (admin, co-admin, manager, all advisors)
        applyFilters({
          role_group: "advisors",
          role: undefined,
          signup: undefined,
        });
      }
      return;
    }

    // Admin = explicit role filter, but still belongs to Advisors tab visually
    if (value === "admin") {
      onTabChange?.("advisors");

      if (currentFilters.role === "admin" && !currentFilters.role_group) {
        // Toggle off admin filter, but keep other filters (status, registration_date, etc.)
        applyFilters({
          role: undefined,
        });
      } else {
        // Set explicit admin role and clear any grouped/advisor or signup flags
        applyFilters({
          role: "admin",
          role_group: undefined,
          signup: undefined,
        });
      }
      return;
    }

    // Fallback behaviour for any other concrete roles
    // (co-admin, manager, premium/free/agency/financial-advisor, etc.).
    // These all belong to the Advisors tab visually.
    const advisorConcreteRoles = [
      "co-admin",
      "manager",
      "financial-advisor",
      "premium-financial-advisor",
      "free-financial-advisor",
      "agency-financial-advisor",
    ];

    if (advisorConcreteRoles.includes(value)) {
      onTabChange?.("advisors");
    }

    if (currentFilters.role === value) {
      // Toggle off this specific advisor role while keeping other filters
      applyFilters({
        role: undefined,
      });
    } else {
      // Set specific advisor role and clear any role_group/signup flags
      applyFilters({
        role: value,
        role_group: undefined,
        signup: undefined,
      });
    }
  };

  const handleStatusFilter = (status: string) => {
    // Toggle active / inactive while driving a real boolean is_active flag
    // that the backend understands. We also keep "status" only for UI state.
    if (status === "active") {
      if (currentFilters.status === "active") {
        // Turn off active filter
        applyFilters({ status: undefined, is_active: undefined });
      } else {
        // Set active
        applyFilters({ status: "active", is_active: true });
      }
    } else if (status === "inactive") {
      if (currentFilters.status === "inactive") {
        // Turn off inactive filter
        applyFilters({ status: undefined, is_active: undefined });
      } else {
        // Set inactive
        applyFilters({ status: "inactive", is_active: false });
      }
    }
  };

  const handleRegistrationDateFilter = (value: string) => {
    // If the same filter is already active, remove it (toggle off)
    if (currentFilters.registration_date === value) {
      const newFilters = { ...currentFilters };
      delete newFilters.registration_date;
      applyFilters({ 
        ...newFilters,
        registration_date: undefined 
      });
    } else {
      applyFilters({ registration_date: value });
    }
  };

  const handleContractUploadedFilter = () => {
    // Toggle contract uploaded filter
    if (currentFilters.contract_uploaded) {
      const newFilters = { ...currentFilters };
      delete newFilters.contract_uploaded;
      applyFilters({ 
        ...newFilters,
        contract_uploaded: undefined 
      });
    } else {
      applyFilters({ contract_uploaded: true });
    }
  };

  const handleEmailVerifiedFilter = () => {
    // Toggle email verified filter
    if (currentFilters.email_verified) {
      const newFilters = { ...currentFilters };
      delete newFilters.email_verified;
      applyFilters({
        ...newFilters,
        email_verified: undefined,
      });
    } else {
      applyFilters({ email_verified: true });
    }
  };

  const handleReset = () => {
    // Visually switch back to Advisors tab
    onTabChange?.("advisors");

    // Build a clean base filter object for Advisors:
    // - page 1
    // - current page size (limit)
    // - role_group = "advisors" (admin, co-admin, manager, all advisor roles)
    const base: FetchUsersInfoParams = {
      page: 1,
      limit: currentFilters.limit || 20,
      role_group: "advisors",
    };

    // Overwrite current filters with the clean Advisors base and refetch
    dispatch(setCurrentFilters(base));
    dispatch(fetchUsersInfo(base));
  };

  // Count active filters
  // Do NOT count the tab's base filters (Advisors: role_group=advisors,
  // Users: role=user+signup=true, Leads: role=user+signup=false), otherwise
  // Reset would always show "1" filter even in the default state.
  const activeFiltersCount = Object.keys(currentFilters).filter((key) => {
    const value = currentFilters[key as keyof FetchUsersInfoParams];
    if (value === undefined) return false;

    // Never count pagination keys
    if (key === "page" || key === "limit") return false;

    // Ignore Advisors base filter
    if (key === "role_group" && value === "advisors") return false;

    // Ignore Users / Leads base filters (role=user + signup=true/false)
    if (
      (key === "role" || key === "signup") &&
      currentFilters.role === "user" &&
      typeof currentFilters.signup === "boolean"
    ) {
      return false;
    }

    // Ignore Leads base filter lead_type=normal when combined with role=user + signup=false
    if (
      key === "lead_type" &&
      value === "normal" &&
      currentFilters.role === "user" &&
      currentFilters.signup === false
    ) {
      return false;
    }

    // Ignore CEO Leads base filter lead_type=ceo when combined with role=user + signup=false
    if (
      key === "lead_type" &&
      value === "ceo" &&
      currentFilters.role === "user" &&
      currentFilters.signup === false
    ) {
      return false;
    }

    // Ignore Advisor Leads base filter lead_type=advisor when combined with role=user + signup=false
    if (
      key === "lead_type" &&
      value === "advisor" &&
      currentFilters.role === "user" &&
      currentFilters.signup === false
    ) {
      return false;
    }

    return true;
  }).length;

  // Derive effective value for the role filter so that we can distinguish
  // between explicit "User" (signup=true) and "Lead" (signup=false) even
  // though both use role = "user" at the DB level, and also "Advisor" via role_group.
  const effectiveRoleValue =
    currentFilters.role === "user" &&
    currentFilters.signup === false &&
    currentFilters.lead_type === "ceo"
      ? "ceo-lead"
      : currentFilters.role === "user" &&
        currentFilters.signup === false &&
        currentFilters.lead_type === "advisor"
      ? "advisor-lead"
      : currentFilters.role === "user" &&
        currentFilters.signup === false &&
        (currentFilters.lead_type === "normal" || !currentFilters.lead_type)
      ? "lead"
      : currentFilters.role === "user" && currentFilters.signup === true
      ? "user"
      : currentFilters.role_group === "advisors" && !currentFilters.role
      ? "advisor"
      : currentFilters.role;

  const isRoleFilterActive =
    !!currentFilters.role ||
    typeof currentFilters.signup === "boolean" ||
    currentFilters.role_group === "advisors";

  // Load initial data on component mount
  // Initial data load is handled in the parent UsersPage via tab logic.

  return (
    <div className="bg-gradient-to-r from-[#f8fafc] to-[#f1f5f9] mb-5 p-6 border-b border-gray-200">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-3xl font-bold text-[#002d51] flex items-center gap-3">
          <FaUsers className="text-[#002d51]" />
          Alle Benutzer
          {activeFiltersCount > 0 && (
            <span className="bg-[#002d51] text-white text-sm px-2 py-1 rounded-full font-medium">
              {activeFiltersCount} Filter aktiv
            </span>
          )}
        </h1>
      </div>

      {/* Modernes abgerundetes Karten-Design für Filter */}
      <div className="bg-white rounded-2xl shadow-lg border border-[#002d51]/10 p-6">
        {/* Zwei-Sektionen-Layout: Links (Filter + Zurücksetzen) und Rechts (Schnellaktionen) */}
        <div className="flex justify-between items-start gap-8">
          {/* Linke Sektion: Filter + Zurücksetzen-Button */}
          <div className="flex-1">
            {/* Filter-Sektions-Header */}
            <div className="flex items-center gap-2 mb-4">
              <div className="w-1 h-6 bg-[#002d51] rounded-full"></div>
              <h3 className="text-lg font-semibold text-[#002d51]">Benutzer filtern</h3>
            </div>

            {/* Obere Zeile: Filter-Dropdowns */}
            <div className="flex flex-wrap gap-3 mb-4">
              {/* Filter by Role - includes all concrete roles + conceptual User/Lead */}
              <FilterButton
                icon={<FaUsers />}
                label="Filtern nach Rolle"
                items={roleItems}
                onSelect={handleRoleFilter}
                isActive={isRoleFilterActive}
                activeValue={effectiveRoleValue}
              />

              {/* User Status: Active / Inactive */}
              <StatusFilter
                onSelect={handleStatusFilter}
                currentStatus={currentFilters.status}
              />

              {/* Registration date (predefined ranges) */}
              <FilterButton
                icon={<LuCalendarDays />}
                label="Registrierungsdatum"
                items={[
                  { label: "📅 Heute", value: "today" },
                  { label: "📊 Letzte 7 Tage", value: "last_7_days" },
                  { label: "📈 Letzte 30 Tage", value: "last_month" },
                  { label: "🗓️ Letzte 3 Monate", value: "last_3_months" },
                  { label: "📋 Letztes Jahr", value: "last_year" }
                ]}
                onSelect={handleRegistrationDateFilter}
                isActive={!!currentFilters.registration_date}
                activeValue={currentFilters.registration_date}
              />

              <button
                onClick={handleReset}
                className="bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 hover:border-red-300 px-4 py-2.5 rounded-lg flex items-center gap-2 transition-all duration-200 text-sm font-medium shadow-sm hover:shadow-md"
              >
                <LiaTimesSolid size={18} />
                Filter zurücksetzen
                {activeFiltersCount > 0 && (
                  <span className="bg-red-600 text-white text-xs px-2 py-1 rounded-full font-semibold">
                    {activeFiltersCount}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Rechte Sektion: Schnellaktionen */}
          <div className="flex-shrink-0">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-1 h-6 bg-[#002d51] rounded-full"></div>
              <h3 className="text-lg font-semibold text-[#002d51]">Schnellaktionen</h3>
            </div>

            <div className="flex gap-4">
              <LargeActionButton
                icon={<MdFilePresent />}
                label="Vertragsstatus"
                description="Benutzer mit hochgeladenen Verträgen"
                onClick={handleContractUploadedFilter}
                isActive={!!currentFilters.contract_uploaded}
                activeColor="bg-gradient-to-br from-blue-500 to-blue-600"
              />

              <LargeActionButton
                icon={<MdVerified />}
                label="E-Mail-Status"
                description="Benutzer mit verifizierten E-Mails"
                onClick={handleEmailVerifiedFilter}
                isActive={!!currentFilters.email_verified}
                activeColor="bg-gradient-to-br from-green-500 to-green-600"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Header;