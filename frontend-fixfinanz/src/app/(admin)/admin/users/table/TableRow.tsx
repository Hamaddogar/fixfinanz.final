import React, { useMemo, useState } from "react";
import Toggle from "./Toggle";
import Dropdown from "./Dropdown";
import { User } from "@/types/TUser";
import { LuLogIn } from "react-icons/lu";
import { FaEye, FaCheck, FaTimes } from "react-icons/fa";
import { MdDelete, MdEdit, MdVerified, MdPending } from "react-icons/md";
import ConfirmationDialog from "@/components/shared/ConfirmationDialouge";
import SafeImage from "@/components/shared/SafeImage";
import Link from "next/link";
import { fetchUsersInfo, updateUserApproval, updateUserProfile, removeUserFromList, setCurrentFilters } from "@/redux/slices/usersSlice";
import { useDispatch, useSelector } from "react-redux";
import { useRouter } from "next/navigation";
import { AppDispatch, RootState } from "@/redux/store";
import { toast, ToastContainer } from "react-toastify";
import {
  deactivateUserAccount,
} from "@/redux/slices/authSlice";
//import { updateCustomersProfileData } from "@/redux/slices/customersSlice";
import { updateProfilePicture } from "@/redux/slices/profileSlice";
import api from "@/redux/api/axiosConfig";

type LegalDocumentType =
  | "terms_and_conditions"
  | "privacy_policy"
  | "data_processing_agreement";

interface UserConsent {
  id: string;
  user_id: string;
  legal_document_id: string;
  document_type: LegalDocumentType;
  version: string;
  accepted_at: string;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string;
}

interface TableRowProps {
  user: User;
  onApprovalToggle: (userId: string) => void;
  onDelete: (userId: string) => void;
}

const TableRow: React.FC<TableRowProps> = ({
  user,
  onDelete,
}) => {
  const dispatch = useDispatch<AppDispatch>();
  const router = useRouter();

  // State for dialogs
  const [showUserProfile, setShowUserProfile] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [showDeleteConfirmation, setShowDeleteConfirmation] = useState(false);
  const [isDeactivating, setIsDeactivating] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);

  const [activeProfileTab, setActiveProfileTab] = useState<"general" | "legal">(
    "general",
  );
  const [legalConsents, setLegalConsents] = useState<UserConsent[]>([]);
  const [isLoadingConsents, setIsLoadingConsents] = useState(false);
  const [consentError, setConsentError] = useState<string | null>(null);
  const [downloadingConsentId, setDownloadingConsentId] = useState<string | null>(
    null,
  );

  // Traffic-light status for legal consents (per latest versions)
  const [legalStatus, setLegalStatus] = useState<"none" | "partial" | "all">(
    "none",
  );
  const [isLoadingLegalStatus, setIsLoadingLegalStatus] = useState(true);

  // State for optimistic updates and loading
  const [localApprovalStatus, setLocalApprovalStatus] = useState<boolean | null>(null);
  const [isTogglingApproval, setIsTogglingApproval] = useState(false);
  const [localActiveStatus, setLocalActiveStatus] = useState<boolean | null>(null);

  // Get avatar URL with fallback
  const avatarUrl = user.avatar_url || "/images/agent-2.jpg";

  // Get current effective active status (with optimistic updates)
  const currentActiveStatus = localActiveStatus !== null ? localActiveStatus : user.is_active;
  
  // State for edit form
  const [editFormData, setEditFormData] = useState({
    firstName: user.first_name || user.profiles?.first_name || "",
    lastName: user.last_name || user.profiles?.last_name || "",
    phoneNumber: user.phoneNumber || user.phone || "",
    profileStatus: currentActiveStatus ? "Active" : "Inactive",
    role: user.role,
  });

  // State for profile picture
  const [selectedProfilePicture, setSelectedProfilePicture] = useState<File | null>(null);
  const [previewProfilePicture, setPreviewProfilePicture] = useState<string | null>(null);

  // Function to format date in German format (d.m.Y)
  const formatDate = (dateString: string | null | undefined): string => {
    if (!dateString) return "";

    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) return dateString;

      const day = date.getDate().toString().padStart(2, '0');
      const month = (date.getMonth() + 1).toString().padStart(2, '0');
      const year = date.getFullYear();

      return `${day}.${month}.${year}`;
    } catch (_error) {
      console.error("Error formatting date:", _error);
      return dateString;
    }
  };

  // Function to get relative time in German
  const getRelativeTimeGerman = (dateString: string | null | undefined): string => {
    if (!dateString) return '';

    try {
      const now = new Date();
      const past = new Date(dateString);
      const diffInMilliseconds = now.getTime() - past.getTime();

      const seconds = Math.floor(diffInMilliseconds / 1000);
      const minutes = Math.floor(seconds / 60);
      const hours = Math.floor(minutes / 60);
      const days = Math.floor(hours / 24);
      const months = Math.floor(days / 30);
      const years = Math.floor(days / 365);

      if (seconds < 60) {
        return 'gerade eben';
      } else if (minutes < 60) {
        return minutes === 1 ? 'vor 1 Minute' : `vor ${minutes} Minuten`;
      } else if (hours < 24) {
        return hours === 1 ? 'vor 1 Stunde' : `vor ${hours} Stunden`;
      } else if (days < 30) {
        return days === 1 ? 'vor 1 Tag' : `vor ${days} Tagen`;
      } else if (months < 12) {
        return months === 1 ? 'vor 1 Monat' : `vor ${months} Monaten`;
      } else {
        return years === 1 ? 'vor 1 Jahr' : `vor ${years} Jahren`;
      }
    } catch (_error) {
      console.error("Error calculating relative time:", _error);
      return '';
    }
  };

  // Handle edit form changes
  const handleEditInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setEditFormData({
      ...editFormData,
      [name]: value,
    });
  };

  // Handle profile picture selection
  const handleProfilePictureChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedProfilePicture(file);

      const reader = new FileReader();
      reader.onload = (e) => {
        setPreviewProfilePicture(e.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  // Handle edit form submission
  const handleEditSubmit = async () => {
    setIsUpdating(true);

  try {
    // Prepare update data
    const updateData = {
      first_name: editFormData.firstName,
      last_name: editFormData.lastName,
      phone: editFormData.phoneNumber,
      role: editFormData.role,
      is_active: editFormData.profileStatus === "Active",
    };

    console.log("Submitting user update:", { userId: user.id, updateData });

    // Optimistically update local active status for immediate UI feedback
    setLocalActiveStatus(updateData.is_active);

    // Update user profile using the new action
    await dispatch(updateUserProfile({
      id: user.id,
      data: updateData
    })).unwrap();

    // Handle profile picture upload separately if selected
    if (selectedProfilePicture) {
      try {
        await dispatch(updateProfilePicture(selectedProfilePicture)).unwrap();
      } catch (pictureError) {
        console.warn("Profile picture update failed:", pictureError);
        toast.warn("User updated successfully, but profile picture upload failed");
      }
    }

    toast.success("User profile updated successfully");

    // Refresh the users list after a short delay, preserving the current filters/tab
    setTimeout(() => {
      const refreshedFilters = {
        ...(currentFilters || {}),
        page: 1,
        limit: (currentFilters && currentFilters.limit) || 20,
      };

      // Keep Redux filters in sync with what we are fetching
      dispatch(setCurrentFilters(refreshedFilters));
      dispatch(fetchUsersInfo(refreshedFilters));

      // Clear local status after refresh completes
      setTimeout(() => {
        setLocalActiveStatus(null);
      }, 500);
    }, 1000);

    // Close dialog and reset form
    setShowEditDialog(false);
    setSelectedProfilePicture(null);
    setPreviewProfilePicture(null);

  } catch (error: unknown) {
    console.error("Error updating user:", error);

    // Rollback optimistic update on error
    setLocalActiveStatus(null);

    if (error instanceof Error) {
      toast.error(error.message || "Failed to update user profile");
    } else if (typeof error === "string") {
      toast.error(error);
    } else {
      toast.error("An unexpected error occurred while updating the user profile");
    }
  } finally {
    setIsUpdating(false);
  }
};

  // Handle delete confirmation
  const handleDeleteConfirm = async () => {
    setIsDeactivating(true);

    try {
      // Make the API call to delete
      await dispatch(deactivateUserAccount(user.id)).unwrap();

      // Remove from Redux state immediately
      dispatch(removeUserFromList(user.id));

      toast.success(
        `User ${user.first_name} ${user.last_name} has been deleted successfully.`
      );

      onDelete(user.id);
      setShowDeleteConfirmation(false);

    } catch (error: unknown) {
      console.error("Error deleting user:", error);

      if (error instanceof Error) {
        toast.error(error.message || "Failed to delete user account.");
      } else if (typeof error === "string") {
        toast.error(error);
      } else {
        toast.error("An unexpected error occurred while deleting the user account.");
      }
    } finally {
      setIsDeactivating(false);
    }
  };

  // Get effective approval status (with optimistic updates)
  const isApproved = localApprovalStatus !== null
    ? localApprovalStatus
    : Boolean(user.is_approved !== undefined ? user.is_approved : user.approved);

  // Handle active/inactive toggle with optimistic updates
  const handleActiveToggle = async () => {
    // Prevent multiple clicks
    if (isTogglingApproval) return;

    try {
      setIsTogglingApproval(true);

      // Use the current displayed active status (including local optimistic updates)
      const currentActiveStatus = localActiveStatus !== null ? localActiveStatus : user.is_active;
      const newActiveStatus = !currentActiveStatus;

      console.log("Current active status:", currentActiveStatus);
      console.log("New active status:", newActiveStatus);

      // OPTIMISTIC UPDATE: Update local state immediately for instant UI feedback
      setLocalActiveStatus(newActiveStatus);

      // Make the API call to update is_active in the background
      const result = await dispatch(updateUserProfile({
        id: user.id,
        data: { is_active: newActiveStatus }
      })).unwrap();

      console.log("API response:", result);

      // Show success message
      toast.success(
        `User ${user.first_name} ${user.last_name} is now ${newActiveStatus ? 'Active' : 'Inactive'}.`
      );

      // Don't clear local state - keep it permanently since Redux will sync with backend
      // The change is saved in database and Redux state will reflect it

    } catch (error) {
      console.error("Error updating active status:", error);

      // ROLLBACK: Revert the optimistic update on error
      setLocalActiveStatus(null);

      if (error instanceof Error) {
        toast.error(error.message || "Failed to update active status");
      } else if (typeof error === "string") {
        toast.error(error);
      } else {
        toast.error("An unexpected error occurred while updating active status");
      }
    } finally {
      setIsTogglingApproval(false);
    }
  };

  const { user: authUser } = useSelector((state: RootState) => state.auth);
  const { currentFilters } = useSelector((state: RootState) => state.users);
  const { byType: legalDocumentsByType } = useSelector(
    (state: RootState) => state.legalDocuments,
  );

  console.debug("Current user:", authUser);

  // Active version per legal document type (what the user must have accepted)
  const activeVersionByType = useMemo(() => {
    const types: LegalDocumentType[] = [
      "terms_and_conditions",
      "privacy_policy",
      "data_processing_agreement",
    ];

    const result = {} as Record<LegalDocumentType, string | null>;
    types.forEach((type) => {
      const versions = (legalDocumentsByType as any)?.[type] || [];
      const active = (versions as any[]).find((v) => v?.is_active === true);
      result[type] = active?.version ?? null;
    });

    return result;
  }, [legalDocumentsByType]);

  const getLatestConsentForType = (type: LegalDocumentType): UserConsent | undefined => {
    const consentsForType = legalConsents.filter((c) => c.document_type === type);
    if (!consentsForType.length) return undefined;

    return consentsForType.slice().sort((a, b) => {
      const aTime = new Date(a.accepted_at).getTime();
      const bTime = new Date(b.accepted_at).getTime();
      return bTime - aTime; // newest first
    })[0];
  };

  const handleDownloadConsentPdf = async (consent: UserConsent) => {
    try {
      setDownloadingConsentId(consent.id);

      const response = await api.get(
        `/legal-documents/consents/${consent.id}/pdf`,
        { responseType: "blob" },
      );

      const blob = new Blob([response.data], { type: "application/pdf" });
      const url = window.URL.createObjectURL(blob);

      const link = document.createElement("a");
      link.href = url;
      link.download = `user_consent_${consent.id}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Failed to download consent PDF", error);
      toast.error("PDF konnte nicht heruntergeladen werden.");
    } finally {
      setDownloadingConsentId(null);
    }
  };

  // Load legal consents when opening the profile modal
  React.useEffect(() => {
    if (!showUserProfile) return;

    const fetchConsents = async () => {
      try {
        setIsLoadingConsents(true);
        setConsentError(null);
        const response = await api.get(`/legal-documents/consents/user/${user.id}`);
        setLegalConsents(response.data as UserConsent[]);
      } catch (err) {
        console.error("Failed to load legal consents", err);
        setConsentError("Rechtsdaten konnten nicht geladen werden.");
      } finally {
        setIsLoadingConsents(false);
      }
    };

    fetchConsents();
  }, [showUserProfile, user.id]);

  const handleImpersonateUser = async () => {
    try {
      const currentUserStr = localStorage.getItem("user");
      const currentUser = currentUserStr ? JSON.parse(currentUserStr) : null;

      if (!currentUser || currentUser.role !== "admin") {
        toast.error("Only administrators can impersonate users.");
        return;
      }

      const currentToken = localStorage.getItem("token");
      const currentRefreshToken = localStorage.getItem("refreshToken");

      if (currentToken) localStorage.setItem("admin_token", currentToken);
      if (currentUserStr) localStorage.setItem("admin_user", currentUserStr);
      if (currentRefreshToken)
        localStorage.setItem("admin_refresh_token", currentRefreshToken);

      localStorage.setItem("isImpersonating", "true");

      const response = await api.post("/auth/impersonate", { userId: user.id });

      if (response.data.magic_link) {
        window.location.href = response.data.magic_link;
        return;
      }

      if (response.data.access_token) {
        localStorage.setItem("token", response.data.access_token);
        if (response.data.user) {
          localStorage.setItem("user", JSON.stringify(response.data.user));
        }

        if (response.data.refresh_token) {
          localStorage.setItem("refreshToken", response.data.refresh_token);
        }

        toast.success(`Erfolgreich als Nutzer eingeloggt`);
        router.push("/admin");
      } else {
        toast.error("Keine gültigen Authentifizierungsdaten erhalten");
      }
    } catch (error: unknown) {
      console.error("Impersonation error:", error);

      // Surface a more helpful error message when available
      const apiError = error as {
        response?: { data?: { message?: string } };
      };

      const message =
        apiError.response?.data?.message ||
        (error instanceof Error ? error.message : null) ||
        "Failed to impersonate user";

      toast.error(message);
    }
  };

  // Create action items conditionally - only include Delete for users with "user" role
  const actionItems = [
    {
      label: "Als Nutzer einloggen",
      action: handleImpersonateUser,
      icon: <LuLogIn size={16} />,
      color: "bg-[#0B5ED7]",
    },
    {
      label: "Ansehen",
      action: () => setShowUserProfile(true),
      icon: <FaEye size={16} />,
      color: "bg-[#0DCAF0]",
    },
    {
      label: "Bearbeiten",
      action: () => setShowEditDialog(true),
      icon: <MdEdit size={16} />,
      color: "bg-[#FFC107]",
    },
    // Only include Delete action for specific roles
    ...([
      "user",
      "financial-advisor",
      "premium-financial-advisor",
      "free-financial-advisor",
      "agency-financial-advisor",
    ].includes(user.role)
      ? [
          {
            label: "Löschen",
            action: () => setShowDeleteConfirmation(true),
            icon: <MdDelete size={16} />,
            color: "bg-[#DC3545]",
          },
        ]
      : []),
  ];

  // Determine if a role "user" is a registered user or a lead.
  // Priority:
  // 1) If the current filters specify signup (Users vs Leads tab), trust that.
  // 2) Else, if backend provided signup on the user, use that.
  // 3) Else, fall back to email verification / approval heuristics.
  const emailVerifiedFlag =
    user.emailVerified === true ||
    (user as unknown as { email_verified?: boolean }).email_verified === true;

  const approvedAndActiveFlag =
    (user.is_active === true || (user as any).active === true) &&
    (user.is_approved === true || (user as any).approved === true);

  let isRegisteredUser = false;
  if (user.role === "user") {
    if (typeof currentFilters.signup === "boolean") {
      // Users tab (signup=true) → always show as "User"
      // Leads tab (signup=false) → always show as "Lead"
      isRegisteredUser = currentFilters.signup;
    } else if (typeof user.signup === "boolean") {
      isRegisteredUser = user.signup;
    } else {
      isRegisteredUser = emailVerifiedFlag || approvedAndActiveFlag;
    }
  }

  // For legal requirements we use only the persisted signup flag when available
  const isLeadForLegal =
    (user.role === "lead" || user.role === "user") && user.signup === false;
  const isRegisteredForLegal =
    (user.role === "user" || user.role === "lead") &&
    (user.signup === true || user.signup === undefined);

  // Determine which legal document types are required for this user (for traffic-light)
  const advisorRoles: string[] = [
    "financial-advisor",
    "premium-financial-advisor",
    "free-financial-advisor",
    "agency-financial-advisor",
  ];

  let requiredLegalTypes: LegalDocumentType[] = [];
  if (advisorRoles.includes(user.role)) {
    // Advisors: AGB + Datenschutz + AV-Vertrag
    requiredLegalTypes = [
      "terms_and_conditions",
      "privacy_policy",
      "data_processing_agreement",
    ];
  } else if (user.role === "user" || user.role === "lead") {
    // Registered users: AGB + Datenschutz, Leads: nur Datenschutz
    if (isLeadForLegal) {
      requiredLegalTypes = ["privacy_policy"];
    } else if (isRegisteredForLegal) {
      requiredLegalTypes = ["terms_and_conditions", "privacy_policy"];
    } else {
      requiredLegalTypes = ["privacy_policy"];
    }
  } else {
    // Other roles (admin, manager, etc.) -> no specific legal requirements
    requiredLegalTypes = [];
  }

  // Load legal status for traffic-light indicator based on existing consents
  // and the currently active legal document version per type.
  React.useEffect(() => {
    const loadLegalStatus = async () => {
      if (!requiredLegalTypes.length) {
        // No explicit legal requirements for this role → treat as fully compliant
        setLegalStatus("all");
        setIsLoadingLegalStatus(false);
        return;
      }

      setIsLoadingLegalStatus(true);
      try {
        // Fetch this user's consents once
        const consentsRes = await api.get(
          `/legal-documents/consents/user/${user.id}`,
          { timeout: 8000 },
        );
        const consents: any[] = consentsRes.data || [];

        let acceptedCount = 0;
        requiredLegalTypes.forEach((type) => {
          const activeVersion = activeVersionByType[type];

          // If we know the active version, require a consent for THAT version.
          // If not (documents not preloaded yet), fall back to "any consent exists".
          const hasAcceptedLatest = activeVersion
            ? consents.some(
                (c) => c.document_type === type && c.version === activeVersion,
              )
            : consents.some((c) => c.document_type === type);

          if (hasAcceptedLatest) acceptedCount += 1;
        });

        if (acceptedCount === 0) {
          // No required policy accepted at all (or no matching latest versions)
          setLegalStatus("none");
        } else if (acceptedCount === requiredLegalTypes.length) {
          // All required policies accepted (latest active versions)
          setLegalStatus("all");
        } else {
          // Some policies accepted, some missing/outdated
          setLegalStatus("partial");
        }
      } catch (_err) {
        // On error (including timeout), fall back to red: no reliable consent info
        setLegalStatus("none");
      } finally {
        setIsLoadingLegalStatus(false);
      }
    };

    loadLegalStatus();
  }, [
    user.id,
    user.role,
    user.signup,
    requiredLegalTypes.length,
    activeVersionByType.terms_and_conditions,
    activeVersionByType.privacy_policy,
    activeVersionByType.data_processing_agreement,
  ]);

  return (
    <>
      <tr className="hover:bg-gray-50">
        {/* User Column: Profile Image + Name */}
        <td className="w-64 px-4 py-3">
          <div className="flex items-center space-x-3">
            <SafeImage
              src={avatarUrl}
              fallbackSrc="/images/agent-2.jpg"
              alt=""
              width={40}
              height={40}
              className="rounded-full flex-shrink-0"
              unoptimized
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-gray-900 truncate">
                {user.first_name || user.profiles?.first_name || ""} {user.last_name || user.profiles?.last_name || ""}
              </p>
            </div>
          </div>
        </td>

        {/* Contact Column: Email + Phone */}
        <td className="w-48 px-4 py-3">
          <div className="space-y-1">
            <div className="flex items-center gap-1">
              {/* Email Verification */}
              <div title={user.emailVerified ? "Email Verified" : "Email Pending"}>
                {user.emailVerified ? (
                  <MdVerified className="w-4 h-4 text-green-500" />
                ) : (
                  <MdPending className="w-4 h-4 text-yellow-500" />
                )}
              </div>
              <p className="text-sm text-gray-900 truncate" title={user.lead_email || user.email || ""}>
                {user.lead_email || user.email || ""}
              </p>
            </div>
            <p className="text-xs text-gray-500">
              {user.phoneNumber || user.phone || "No phone"}
            </p>
          </div>
        </td>

        {/* Role Column */}
        <td className="w-32 px-4 py-3">
          <span
            className={`px-2 py-1 inline-flex text-xs font-bold rounded-full text-white
            ${
              user.role === "user"
                ? isRegisteredUser
                  ? "bg-[#6C757D]" // registered User = grey
                  : "bg-[#348ceb]" // Lead = specific primary blue
                : user.role === "admin"
                ? "bg-[#DC3545]"
                : user.role === "premium-financial-advisor"
                ? "bg-[#0DCAF0]"
                : user.role === "free-financial-advisor"
                ? "bg-[#28A745]"
                : user.role === "agency-financial-advisor"
                ? "bg-[#6F42C1]"
                : user.role === "manager"
                ? "bg-[#FD7E14]"
                : user.role === "co-admin"
                ? "bg-[#E83E8C]"
                : user.role === "financial-advisor"
                ? "bg-[#0DCAF0]"
                : "bg-[#FFC107]"
            }`}
          >
            {user.role === "premium-financial-advisor"
              ? "Premium Advisor"
              : user.role === "free-financial-advisor"
              ? "Free Advisor"
              : user.role === "agency-financial-advisor"
              ? "Agency Advisor"
              : user.role === "financial-advisor"
              ? "Financial Advisor"
              : user.role === "manager"
              ? "Manager"
              : user.role === "co-admin"
              ? "Co-Admin"
              : user.role === "admin"
              ? "Admin"
              : user.role === "user"
              ? isRegisteredUser
                ? "User"
                : "Lead"
              : user.role}
          </span>
        </td>

        {/* Status Column: Active + Approval + Email Verification */}
        <td className="w-40 px-4 py-3">
          <div className="space-y-2">
            {/* Active Status - shows is_active from database with optimistic updates */}
            <div className="flex items-center space-x-2">
              <span className={`w-2 h-2 rounded-full ${(localActiveStatus !== null ? localActiveStatus : user.is_active) ? "bg-green-500" : "bg-red-500"}`}></span>
              <span className="text-xs text-gray-600">
                {(localActiveStatus !== null ? localActiveStatus : user.is_active) ? "Active" : "Inactive"}
              </span>
            </div>

            {/* Status Icons Row */}
            <div className="flex items-center space-x-3">
              {/* Active/Inactive Toggle */}
              <div className="flex items-center" title={(localActiveStatus !== null ? localActiveStatus : user.is_active) ? "Click to deactivate" : "Click to activate"}>
                <Toggle checked={localActiveStatus !== null ? localActiveStatus : user.is_active} onChange={handleActiveToggle} />
              </div>
            </div>
          </div>
        </td>

        {/* Activity Column: Registration Date + Last Login */}
        <td className="w-36 px-4 py-3">
          <div className="space-y-1">
            {/* Registration Date - Top */}
            <p className="text-xs text-gray-500" title="Registriert">
              📅 {formatDate(user.registerAt || user.created_at)}
            </p>

            {/* Last Login - Bottom */}
            <p className="text-xs text-gray-600" title="Letzter Login">
              🔐 {user.last_login ?
                `${getRelativeTimeGerman(user.last_login)}` :
                "Nie"
              }
            </p>
          </div>
        </td>

        {/* Contract / Legal Status Column (traffic light) */}
        <td className="w-24 px-4 py-3 text-center">
          {legalStatus === "all" ? (
            <FaCheck
              className="w-4 h-4 text-green-500 mx-auto"
              title="Alle erforderlichen Rechtstexte akzeptiert"
            />
          ) : legalStatus === "partial" ? (
            <span
              className="inline-block w-3 h-3 rounded-full bg-yellow-400 mx-auto"
              title="Mindestens ein erforderlicher Rechtstext fehlt"
            />
          ) : (
            <span
              className="inline-block w-3 h-3 rounded-full bg-red-500 mx-auto"
              title="Keine erforderlichen Rechtstexte akzeptiert"
            />
          )}
        </td>

        {/* Actions Column */}
        <td className="w-32 px-4 py-3">
          <Dropdown label="Aktionen" items={actionItems} variant="secondary" />
        </td>
      </tr>

      {/* User Profile Modal */}
      {showUserProfile && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 overflow-y-auto py-10">
          <div className="bg-white rounded-lg shadow-lg w-full max-w-4xl overflow-hidden mx-4 my-auto">
            {/* Blue header */}
            <div className="h-40 bg-blue-600 relative">
              <Link
                href=""
                onClick={() => setShowUserProfile(false)}
                className="absolute top-4 right-4 text-white hover:text-gray-200"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-6 w-6"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </Link>

              {/* Profile image */}
              <div className="absolute left-1/2 transform -translate-x-1/2 -bottom-20">
                <div className="w-40 h-40 bg-white rounded-full flex items-center justify-center overflow-hidden border-4 border-white">
                  <SafeImage
                    src={avatarUrl}
                    fallbackSrc="/images/agent-2.jpg"
                    alt={`${user.first_name} ${user.last_name}`}
                    width={160}
                    height={160}
                    className="object-cover"
                    unoptimized
                  />
                </div>
              </div>
            </div>

            {/* User Information */}
            <div className="mt-24 p-6">
              <h2 className="text-3xl font-semibold text-gray-900 mb-2 text-center">
                Benutzer-Details
              </h2>
              <p className="text-sm text-gray-500 mb-6 text-center">
                Übersicht der Stammdaten und rechtlichen Zustimmungen des Nutzers.
              </p>

              {/* Tabs */}
              <div className="mb-6 flex justify-center">
                <nav
                  className="inline-flex items-center rounded-xl bg-slate-100 p-1"
                  aria-label="Tabs"
                >
                  <button
                    type="button"
                    onClick={() => setActiveProfileTab("general")}
className={`min-w-[140px] px-4 py-2.5 text-sm md:text-base font-medium rounded-lg transition-all duration-150 ${
                      activeProfileTab === "general"
                        ? "bg-blue-600 text-white shadow-sm"
                        : "bg-transparent text-slate-700 hover:text-slate-900"
                    }`}
                  >
                    Allgemeine Daten
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveProfileTab("legal")}
className={`min-w-[140px] ml-1 px-4 py-2.5 text-sm md:text-base font-medium rounded-lg transition-all duration-150 ${
                      activeProfileTab === "legal"
                        ? "bg-blue-600 text-white shadow-sm"
                        : "bg-transparent text-slate-700 hover:text-slate-900"
                    }`}
                  >
                    Rechtliche Daten
                  </button>
                </nav>
              </div>

              {activeProfileTab === "general" && (
                <div className="space-y-6 mt-4">
                  <div className="flex">
                    <div className="w-1/3 text-right pr-8 text-gray-700 font-medium">
                      User ID:
                    </div>
                    <div className="w-2/3">
                      {user.id}
                    </div>
                  </div>

                  <div className="flex">
                    <div className="w-1/3 text-right pr-8 text-gray-700 font-medium">
                      Vorname:
                    </div>
                    <div className="w-2/3">
                      {user.first_name || user.profiles?.first_name || ""}
                    </div>
                  </div>

                  <div className="flex">
                    <div className="w-1/3 text-right pr-8 text-gray-700 font-medium">
                      Nachname:
                    </div>
                    <div className="w-2/3">
                      {user.last_name || user.profiles?.last_name || ""}
                    </div>
                  </div>

                  <div className="flex">
                    <div className="w-1/3 text-right pr-8 text-gray-700 font-medium">
                      Profilstatus:
                    </div>
                    <div className="w-2/3">
                      <span className="text-blue-600">
                        {user.is_active ? "Aktiv" : "Inaktiv"}
                      </span>
                    </div>
                  </div>

                  <div className="flex">
                    <div className="w-1/3 text-right pr-8 text-gray-700 font-medium">
                      E-Mail:
                    </div>
                    <div className="w-2/3">
                      {user.lead_email || user.email || ""}
                    </div>
                  </div>

                  <div className="flex">
                    <div className="w-1/3 text-right pr-8 text-gray-700 font-medium">
                      Telefonnummer:
                    </div>
                    <div className="w-2/3">
                      {user.phoneNumber || user.phone || "Nicht angegeben"}
                    </div>
                  </div>

                  <div className="flex">
                    <div className="w-1/3 text-right pr-8 text-gray-700 font-medium">
                      Rolle:
                    </div>
                    <div className="w-2/3">{user.role}</div>
                  </div>

                  <div className="flex">
                    <div className="w-1/3 text-right pr-8 text-gray-700 font-medium">
                      Registrierung:
                    </div>
                    <div className="w-2/3">
                      {formatDate(user.registerAt || user.created_at)}
                    </div>
                  </div>

                  <div className="flex">
                    <div className="w-1/3 text-right pr-8 text-gray-700 font-medium">
                      E-Mail Verifizierung:
                    </div>
                    <div className="w-2/3">
                      <span className="text-blue-600">
                        {user.emailVerified ? "Verifiziert" : "Nicht verifiziert"}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {activeProfileTab === "legal" && (
                <div className="mt-4">
                  {isLoadingConsents ? (
                    <p className="text-sm text-gray-600">Rechtsdaten werden geladen...</p>
                  ) : consentError ? (
                    <p className="text-sm text-red-600">{consentError}</p>
                  ) : (
                    <div className="space-y-4">
                      {(() => {
                        const baseEntries: { type: LegalDocumentType; label: string }[] = [
                          {
                            type: "terms_and_conditions" as LegalDocumentType,
                            label: "Allgemeine Geschäftsbedingungen",
                          },
                          {
                            type: "privacy_policy" as LegalDocumentType,
                            label: "Datenschutzerklärung",
                          },
                          {
                            type: "data_processing_agreement" as LegalDocumentType,
                            label: "Auftragsverarbeitungsvertrag",
                          },
                        ];

                        // Determine which legal documents to display in the Legal tab.
                        // Priority:
                        //  1) If we are currently in the Leads tab (role=user + signup=false in filters),
                        //     only show the privacy policy, regardless of stored signup flag.
                        //  2) Advisors: AGB + Datenschutz + AV-Vertrag
                        //  3) Registered users (role "user" but not lead): AGB + Datenschutz
                        //  4) Other roles: keep existing behaviour (all documents)
                        let entries: { type: LegalDocumentType; label: string }[];

                        const viewingLeadsTab =
                          currentFilters?.role === "user" &&
                          currentFilters?.signup === false;

                        if (viewingLeadsTab) {
                          // In Leads tab, always show only privacy policy as requested
                          entries = baseEntries.filter(
                            (entry) => entry.type === "privacy_policy",
                          );
                        } else if (advisorRoles.includes(user.role)) {
                          // Financial advisors see all three documents
                          entries = baseEntries;
                        } else if (user.role === "user") {
                          if (isLeadForLegal) {
                            // Persisted leads: only show privacy policy
                            entries = baseEntries.filter(
                              (entry) => entry.type === "privacy_policy",
                            );
                          } else {
                            // Registered users: AGB + privacy policy (no AV-Vertrag)
                            entries = baseEntries.filter(
                              (entry) => entry.type !== "data_processing_agreement",
                            );
                          }
                        } else {
                          // Other roles (admin, manager, etc.): keep existing behaviour
                          entries = baseEntries;
                        }

                        return entries.map(({ type, label }) => {
                          const latestConsent = getLatestConsentForType(type);
                          const activeVersion = activeVersionByType[type];

                          const acceptedLatest = activeVersion
                            ? legalConsents.some(
                                (c) => c.document_type === type && c.version === activeVersion,
                              )
                            : Boolean(latestConsent);

                          return (
                            <div
                              key={type}
                              className="border border-gray-200 rounded-md p-4"
                            >
                              <div className="flex justify-between items-center mb-2">
                                <h3 className="font-semibold text-gray-800 text-sm">
                                  {label}
                                </h3>
                                {latestConsent && (
                                  <button
                                    type="button"
                                    onClick={() => handleDownloadConsentPdf(latestConsent)}
                                    disabled={downloadingConsentId === latestConsent.id}
                                    className={`px-3 py-1 text-xs rounded text-white transition-colors ${
                                      downloadingConsentId === latestConsent.id
                                        ? "bg-blue-400 cursor-wait"
                                        : "bg-blue-600 hover:bg-blue-700"
                                    }`}
                                  >
                                    {downloadingConsentId === latestConsent.id
                                      ? "Lädt PDF..."
                                      : "PDF herunterladen"}
                                  </button>
                                )}
                              </div>

                              <dl className="grid grid-cols-2 gap-y-1 text-xs text-gray-700">
                                <div className="flex">
                                  <dt className="w-32 text-gray-500">Akzeptiert:</dt>
                                  <dd className="flex-1">
                                    {acceptedLatest ? "Ja" : "Nein"}
                                  </dd>
                                </div>
                                <div className="flex">
                                  <dt className="w-32 text-gray-500">Aktive Version:</dt>
                                  <dd className="flex-1">
                                    {activeVersion || "-"}
                                  </dd>
                                </div>
                                <div className="flex">
                                  <dt className="w-32 text-gray-500">Akzeptierte Version:</dt>
                                  <dd className="flex-1">
                                    {latestConsent ? latestConsent.version : "-"}
                                  </dd>
                                </div>

                                {/* Only show timestamp + IP when the currently active version is accepted.
                                    If the policy is outdated (e.g. active 1.1 but accepted 1.0), hide these fields. */}
                                {acceptedLatest && (
                                  <>
                                    <div className="flex">
                                      <dt className="w-32 text-gray-500">Zeitpunkt:</dt>
                                      <dd className="flex-1">
                                        {latestConsent
                                          ? (() => {
                                              const date = new Date(latestConsent.accepted_at);
                                              const day = date.getDate().toString().padStart(2, '0');
                                              const month = (date.getMonth() + 1).toString().padStart(2, '0');
                                              const year = date.getFullYear();
                                              const hours = date.getHours().toString().padStart(2, '0');
                                              const minutes = date.getMinutes().toString().padStart(2, '0');
                                              return `${day}.${month}.${year}, ${hours}:${minutes} Uhr`;
                                            })()
                                          : "-"}
                                      </dd>
                                    </div>
                                    <div className="flex">
                                      <dt className="w-32 text-gray-500">IP-Adresse:</dt>
                                      <dd className="flex-1">
                                        {latestConsent?.ip_address || "unbekannt"}
                                      </dd>
                                    </div>
                                  </>
                                )}
                              </dl>
                            </div>
                          );
                        });
                      })()}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Edit User Dialog */}
      {showEditDialog && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 overflow-y-auto py-10">
          <div className="bg-white rounded-lg w-full max-w-2xl mx-4 my-auto">
            <div className="p-6">
              <div className="flex justify-between items-center mb-6 border-b border-gray-300 pb-4">
                <h2 className="text-xl font-semibold text-[#32325D]">
                  Contact information
                </h2>
                <Link
                  href=""
                  onClick={() => setShowEditDialog(false)}
                  className="text-gray-500 hover:text-gray-700"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-6 w-6"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M6 18L18 6M6 6l12 12"
                    />
                  </svg>
                </Link>
              </div>

              {/* Profile Photo */}
              <div className="flex justify-center mb-4">
                <SafeImage
                  src={previewProfilePicture || avatarUrl}
                  fallbackSrc="/images/agent-2.jpg"
                  alt={`${user.first_name} ${user.last_name}`}
                  width={100}
                  height={100}
                  className="rounded-full object-cover"
                  unoptimized
                />
              </div>

              <div className="mb-2">
                <label className="block text-gray-700 mb-2">Profilfoto :</label>
                <div className="flex">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleProfilePictureChange}
                    className="hidden"
                    id="profile-picture-input"
                  />
                  <label
                    htmlFor="profile-picture-input"
                    className="px-4 py-2 bg-gray-200 text-gray-700 rounded-l cursor-pointer hover:bg-gray-300 transition-colors"
                  >
                    Choose File
                  </label>
                  <div className="flex-1 border border-gray-300 rounded-r py-2 px-3">
                    {selectedProfilePicture ? selectedProfilePicture.name : "Keine Datei ausgewählt"}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="mb-2">
                  <label className="block text-gray-700 mb-2">Vorname :</label>
                  <input
                    type="text"
                    name="firstName"
                    value={editFormData.firstName}
                    onChange={handleEditInputChange}
                    className="w-full p-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="mb-2">
                  <label className="block text-gray-700 mb-2">Nachname :</label>
                  <input
                    type="text"
                    name="lastName"
                    value={editFormData.lastName}
                    onChange={handleEditInputChange}
                    className="w-full p-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="mb-2">
                  <label className="block text-gray-700 mb-2">
                    Profilestatus :
                  </label>
                  <select
                    name="profileStatus"
                    value={editFormData.profileStatus}
                    onChange={handleEditInputChange}
                    className="w-full p-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>

                <div className="mb-2">
                  <label className="block text-gray-700 mb-2">E-Mail :</label>
                  <input
                    type="email"
                    value={user.lead_email || user.email || ""}
                    disabled
                    className="w-full p-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 bg-gray-100 cursor-not-allowed"
                  />
                  <small className="text-gray-500">Email cannot be edited</small>
                </div>

                <div className="mb-2">
                  <label className="block text-gray-700 mb-2">
                    Telefonnummer :
                  </label>
                  <input
                    type="text"
                    name="phoneNumber"
                    value={editFormData.phoneNumber}
                    onChange={handleEditInputChange}
                    className="w-full p-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="mb-2">
                  <label className="block text-gray-700 mb-2">Rolle :</label>
                  <select
                    name="role"
                    value={editFormData.role}
                    onChange={handleEditInputChange}
                    className="w-full p-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="user">User</option>
                    <option value="premium-financial-advisor">Premium Financial Advisor</option>
                    <option value="free-financial-advisor">Free Financial Advisor</option>
                    <option value="agency-financial-advisor">Agency Financial Advisor</option>
                    <option value="manager">Manager</option>
                    <option value="co-admin">Co-Admin</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end mt-6">
                <button
                  onClick={handleEditSubmit}
                  disabled={isUpdating}
                  className="px-6 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
                >
                  {isUpdating ? "Updating..." : "Speichern"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmationDialog
          isOpen={showDeleteConfirmation}
          title="Delete User"
          message={`Are you sure you want to delete ${user.first_name} ${user.last_name}? This action cannot be undone.`}
          confirmText={isDeactivating ? "Deleting..." : "Delete"}
          cancelText="Cancel"
          onConfirm={handleDeleteConfirm}
          onCancel={() => setShowDeleteConfirmation(false)}
      />
    </>
  );
};

export default TableRow;