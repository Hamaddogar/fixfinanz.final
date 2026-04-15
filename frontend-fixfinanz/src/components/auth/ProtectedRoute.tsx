"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSelector, useDispatch } from "react-redux";
import { RootState, AppDispatch } from "@/redux/store";
import { checkAuthStatus, logout } from "@/redux/slices/authSlice";
import NotFound from "@/components/shared/NotFound";
import api from "@/redux/api/axiosConfig";
import { toast } from "react-toastify";
import LegalConsentModal from "@/components/legal/LegalConsentModal";

type LegalDocumentType =
  | "terms_and_conditions"
  | "privacy_policy"
  | "data_processing_agreement";

const adminOnlyRoutes = [
  "/admin/categories",
  "/admin/company",
  "/admin/support",
  "/admin/support-categories",
  "/admin/support-question-answer",
  "/admin/welcome-message",
  "/admin/roles",
  "/admin/users",
  "/admin/free-advisors",
  "/admin/advisors-manager",
  "/admin/lead",
  "/admin/forms",
  "/admin/leadpool-pipeline",
  "/admin/agency",
  "/admin/user-report",
  "/admin/agency-advisor",
  "/admin/active-meta-campaigns",
  "/admin/agency-pipeline",
  "/admin/co-admin",
  "/admin/co-admin-appoinment",
];

const financeAdvisorRoutes = [
  "/admin",
  "/admin/manage-profile",
  "/admin/consultations",
  "/admin/active-orders",
  "/admin/orders",
  "/admin/management",
  "/admin/calender",
  "/admin/email-templates",
  "/admin/signatures",
  "/admin/meeting",
  "/admin/pipelines",
  "/admin/my-contacts",
  "/admin/overview",
  "/admin/pipeline",
  "/admin/package-marketing",
  "/admin/external-leads",
  "/admin/contracts",
  "/admin/advisor-contracts",
  "/admin/ratings",
  "/admin/settings",
  "/admin/admin-chat",
];

interface AuthState {
  isAuthenticated: boolean;
  user: {
    role:
      | "user"
      | "ceo"
      | "financial-advisor"
      | "premium-financial-advisor"
      | "free-financial-advisor"
      | "agency-financial-advisor"
      | "manager"
      | "co-admin"
      | "admin";
  } | null;
  isLoading: boolean;
  isImpersonating?: boolean;
}

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: (
    | "user"
    | "ceo"
    | "financial-advisor"
    | "premium-financial-advisor"
    | "free-financial-advisor"
    | "agency-financial-advisor"
    | "manager"
    | "co-admin"
    | "admin"
  )[];
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  allowedRoles = [
    "user",
    "ceo",
    "financial-advisor",
    "premium-financial-advisor",
    "free-financial-advisor",
    "agency-financial-advisor",
    "manager",
    "co-admin",
    "admin",
  ],
}) => {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const { isAuthenticated, user, isLoading, isImpersonating } = useSelector(
    (state: RootState) => state.auth as AuthState,
  );
  const [accessDenied, setAccessDenied] = useState(false);
  const [initialized, setInitialized] = useState(false);

  const [isCheckingConsents, setIsCheckingConsents] = useState(false);
  const [showConsentModal, setShowConsentModal] = useState(false);
  const [missingTypes, setMissingTypes] = useState<LegalDocumentType[]>([]);
  const [latestDocs, setLatestDocs] = useState<
    Partial<Record<LegalDocumentType, { id: string; version: string }>>
  >({});

  useEffect(() => {
    const init = async () => {
      await dispatch(checkAuthStatus());
      setInitialized(true);
    };
    init();
  }, [dispatch]);

  useEffect(() => {
    // Wait until authentication is checked and not loading
    if (!initialized || isLoading) {
      return;
    }

    if (!isAuthenticated) {
      router.push("/login");
      return;
    }

    if (user) {
      const currentPath = window.location.pathname;

      // Check if user's role is allowed for this route
      if (!allowedRoles.includes(user.role)) {
        setAccessDenied(true);
        return;
      }

      // Handle role-specific permissions
      if (user.role === "user") {
        // If user tries to access any admin routes, deny access
        if (currentPath.startsWith("/admin")) {
          setAccessDenied(true);
          return;
        }
        // Users can access all non-admin routes
      } else if (
        user.role === "financial-advisor" || 
        user.role === "premium-financial-advisor" || 
        user.role === "free-financial-advisor" || 
        user.role === "agency-financial-advisor"
      ) {
        // Check if trying to access admin-only routes
        const isAttemptingAdminRoute = adminOnlyRoutes.some(
          (route) =>
            currentPath === route || currentPath.startsWith(`${route}/`)
        );

        if (isAttemptingAdminRoute) {
          setAccessDenied(true);
          return;
        }

        // For finance-advisors trying to access other admin routes
        if (currentPath.startsWith("/admin")) {
          const hasAccess = financeAdvisorRoutes.some(
            (route) =>
              currentPath === route || currentPath.startsWith(`${route}/`)
          );

          if (!hasAccess) {
            setAccessDenied(true);
            return;
          }
        }
        // Finance advisors can access all non-admin routes
      }
      // Admin role can access everything, no additional checks needed
    }
  }, [isAuthenticated, user, initialized, isLoading, router, allowedRoles]);

  // Check if user has accepted latest legal documents; run once after auth
  useEffect(() => {
    const checkConsents = async () => {
      if (!initialized || isLoading || !isAuthenticated || !user) {
        return;
      }

      // Derive impersonation state from Redux and localStorage backup tokens
      let effectiveImpersonating = Boolean(isImpersonating);
      if (typeof window !== "undefined") {
        const lsIsImpersonating = window.localStorage.getItem("isImpersonating");
        const hasAdminBackup =
          !!window.localStorage.getItem("admin_user") ||
          !!window.localStorage.getItem("admin_token");
        if (lsIsImpersonating === "true" || hasAdminBackup) {
          effectiveImpersonating = true;
        }
      }

      // Skip consent gating for admin accounts and impersonation sessions
      if (user.role === "admin" || effectiveImpersonating) {
        return;
      }

      // Only gate logged-in app areas (ProtectedRoute is not used on public pages)
      const advisorRoles: NonNullable<AuthState["user"]>["role"][] = [
        "financial-advisor",
        "premium-financial-advisor",
        "free-financial-advisor",
        "agency-financial-advisor",
      ];

      const requiredTypes: LegalDocumentType[] =
        (user.role === "user" || user.role === "ceo")
          ? ["terms_and_conditions", "privacy_policy"]
          : advisorRoles.includes(user.role)
          ? [
              "terms_and_conditions",
              "privacy_policy",
              "data_processing_agreement",
            ]
          : ["terms_and_conditions", "privacy_policy"];

      setIsCheckingConsents(true);
      try {
        // Fetch latest active documents for required types
        const latestResults = await Promise.all(
          requiredTypes.map((type) =>
            api
              .get("/legal-documents/latest", { params: { type } })
              .then((res) => ({ type, doc: res.data }))
          )
        );

        const latestByType: Partial<
          Record<LegalDocumentType, { id: string; version: string }>
        > = {};
        latestResults.forEach(({ type, doc }) => {
          if (doc && doc.id) {
            latestByType[type] = { id: doc.id, version: doc.version };
          }
        });
        setLatestDocs(latestByType);

        // Fetch user consents
        const consentsRes = await api.get("/legal-documents/consents/me");
        const consents: any[] = consentsRes.data || [];

        const missing: LegalDocumentType[] = requiredTypes.filter((type) => {
          const latest = latestByType[type];
          if (!latest) return false; // nothing to compare against
          return !consents.some(
            (c) => c.document_type === type && c.legal_document_id === latest.id
          );
        });

        setMissingTypes(missing);
        setShowConsentModal(missing.length > 0);
      } catch (error) {
        console.error("Failed to check legal consents", error);
      } finally {
        setIsCheckingConsents(false);
      }
    };

    checkConsents();
  }, [initialized, isLoading, isAuthenticated, user, isImpersonating]);

  const handleConfirmConsents = async () => {
    if (!missingTypes.length) {
      setShowConsentModal(false);
      return;
    }

    try {
      await api.post("/legal-documents/consents/me", {
        types: missingTypes,
      });
      setShowConsentModal(false);
      setMissingTypes([]);
      toast.success("Ihre Zustimmung zu den aktuellen Rechtstexten wurde gespeichert.");
    } catch (error: any) {
      console.error("Failed to record legal consents", error);
      const message =
        error?.response?.data?.message ||
        "Die Zustimmung zu den Rechtstexten konnte nicht gespeichert werden.";
      toast.error(message);
    }
  };

  const handleRejectConsents = () => {
    dispatch(logout());
    setShowConsentModal(false);
    setMissingTypes([]);
    router.push("/login");
  };

  // Show loading state
  if (
    isLoading ||
    !initialized ||
    (!isAuthenticated && !accessDenied) ||
    isCheckingConsents
  ) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  // Show access denied
  if (accessDenied) {
    return <NotFound />;
  }

  // Render children if authenticated and has access; overlay consent modal if needed
  return (
    <>
      {children}
      {showConsentModal &&
        missingTypes.length > 0 &&
        // Also guard against impersonation via localStorage backup
        !(typeof window !== "undefined" &&
          (window.localStorage.getItem("isImpersonating") === "true" ||
            window.localStorage.getItem("admin_user"))) && (
        <LegalConsentModal
          requiredTypes={missingTypes}
          latestDocs={latestDocs}
          onConfirm={handleConfirmConsents}
          onReject={handleRejectConsents}
        />
      )}
    </>
  );
};

export default ProtectedRoute;
