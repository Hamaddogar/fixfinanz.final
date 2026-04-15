"use client";

import React, { useEffect, useMemo, useState, useCallback } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { SidebarComponent as Sidebar } from "@/components/experts/SidebarComponent";
import Card from "@/components/shared/ExpertCard/page";
import ContactDialog from "./ContactDialouge";
import Footer from "@/components/layout/Footer/Footer";
import { useDispatch, useSelector } from "react-redux";
import {
  fetchPublicAdvisors,
  fetchPublicAdvisorProfile,
  fetchPublicAdvisorsCount,
} from "@/redux/slices/advisorsSlice";
import {
  fetchCustomersProfileData,
  type CustomerProfile,
} from "@/redux/slices/customersSlice";
import { AppDispatch, RootState } from "@/redux/store";
import {
  getAllowedCategoryNames,
  type ProfessionalGroup,
} from "@/utils/professionalGroups";
import { generateAdvisorSlug } from "@/utils/slugUtils";

const AdvisorsMap = dynamic(
  () => import("@/components/experts/AdvisorsMap"),
  { ssr: false },
);
interface FilterState {
  selectedRatings: number[];
  selectedCategories: string[];
  searchTerm: string;
  location: string;
}

interface PublicAdvisor {
  id: string;
  username: string;
  user_id: string;
  first_name: string;
  last_name: string;
  avatar_url?: string;
  broker: boolean;
  freelancer: boolean;
  average_rating: number;
  total_reviews: number;
  total_views: number;
  location?: string;
  categories: {
    name: string;
    image?: string;
  };
  address?: {
    postal_code: string | null;
    city: string | null;
    state: string | null;
    country: string | null;
    full_address: string | null;
  };
  service_category_id?: string;
  about?: string;
  service_title?: string;
  experience?: string;
  website?: string;
  languages?: string;
  specialties?: string;
}

const ExpertsPage: React.FC = () => {
  const dispatch = useDispatch<AppDispatch>();

  const publicAdvisors = useSelector(
    (state: RootState) => state.advisors.publicAdvisors
  ) as PublicAdvisor[];
  const isLoading = useSelector((state: RootState) => state.advisors.isLoading);
  const error = useSelector((state: RootState) => state.advisors.error);

  const { user } = useSelector((state: RootState) => state.auth);
  const customerProfile = useSelector(
    (state: RootState) => state.customers.customerProfileData,
  ) as CustomerProfile | null;

  const router = useRouter();
  const [isMounted, setIsMounted] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [selectedAdvisorUserId, setSelectedAdvisorUserId] = useState<string | null>(null);
  const [hasRequestedAdvisors, setHasRequestedAdvisors] = useState(false);
  const [initialLoadDone, setInitialLoadDone] = useState(false);

  const [filters, setFilters] = useState<FilterState>({
    selectedRatings: [],
    selectedCategories: [],
    searchTerm: '',
    location: ""
  });

  const ITEMS_PER_PAGE = 9;
  const [currentPage, setCurrentPage] = useState(1);

  const allowedCategoryNames = useMemo(
    () =>
      getAllowedCategoryNames({
        role: user?.role ?? null,
        professionalGroup:
          (customerProfile?.professional_group as ProfessionalGroup | null) ?? null,
      }),
    [user?.role, customerProfile],
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsMounted(true);

    (async () => {
      try {
        const total = await dispatch(fetchPublicAdvisorsCount()).unwrap();
        const safeLimit = Math.max(100, Math.min(total || 0, 1000));
        setHasRequestedAdvisors(true);
        dispatch(
          fetchPublicAdvisors({
            page: 1,
            limit: safeLimit,
          })
        );
      } catch {
        setHasRequestedAdvisors(true);
        dispatch(
          fetchPublicAdvisors({
            page: 1,
            limit: 1000,
          })
        );
      }
    })();
  }, [dispatch]);

  useEffect(() => {
    if (hasRequestedAdvisors && !isLoading) {
      setInitialLoadDone(true);
    }
  }, [hasRequestedAdvisors, isLoading]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const applyParams = () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const searchTerm = params.get('search') || '';
        const category = params.get('category') || '';
        const location = params.get('location') || '';

        if (searchTerm || category || location) {
          const requestedCategory = category || "";
          const isAllowed =
            !requestedCategory ||
            !allowedCategoryNames ||
            allowedCategoryNames.includes(requestedCategory);

          setFilters(prev => ({
            ...prev,
            searchTerm: searchTerm || prev.searchTerm,
            location: location || prev.location,
            selectedCategories:
              requestedCategory && isAllowed
                ? [requestedCategory]
                : prev.selectedCategories
          }));
          setCurrentPage(1);
        }
      } catch {
      }
    };

    applyParams();

    window.addEventListener('popstate', applyParams);
    return () => window.removeEventListener('popstate', applyParams);
  }, [allowedCategoryNames]);

  const handleRetry = useCallback(() => {
    if (retryCount < 3) {
      setRetryCount((prev) => prev + 1);
      dispatch(
        fetchPublicAdvisors({
          page: 1,
          limit: 1000,
        })
      );
    }
  }, [dispatch, retryCount]);

  const filteredAdvisors = React.useMemo(() => {
    if (!Array.isArray(publicAdvisors)) {
      return [];
    }

  return publicAdvisors.filter((advisor) => {
    if (allowedCategoryNames && advisor.categories?.name) {
      if (!allowedCategoryNames.includes(advisor.categories.name)) {
        return false;
      }
    }

    if (filters.selectedRatings.length > 0) {
      const selectedRating = Math.min(...filters.selectedRatings);
      const rating = Number(advisor.average_rating) || 0;
      if (selectedRating <= 0) return true;
      if (selectedRating < 5) {
        if (rating < selectedRating || rating >= selectedRating + 1) return false;
      } else {
        if (rating < 4.5) return false;
      }
    }

    if (filters.selectedCategories.length > 0) {
      if (!advisor.categories?.name || !filters.selectedCategories.includes(advisor.categories.name)) {
        return false;
      }
    }

    if (filters.searchTerm && filters.searchTerm.trim()) {
      const fullName = `${advisor.first_name || ''} ${advisor.last_name || ''}`.toLowerCase();
      const serviceTitle = (advisor.service_title || '').toLowerCase();
      const about = (advisor.about || '').toLowerCase();
      const searchTerm = filters.searchTerm.toLowerCase().trim();

      if (!fullName.includes(searchTerm) &&
        !serviceTitle.includes(searchTerm) &&
        !about.includes(searchTerm)) {
        return false;
      }
    }

    if (filters.location && filters.location.trim()) {
      const locationLower = filters.location.toLowerCase().trim();

      const postalCodeMatch = advisor.address?.postal_code?.toLowerCase().includes(locationLower);
      const cityMatch = advisor.address?.city?.toLowerCase().includes(locationLower);
      const stateMatch = advisor.address?.state?.toLowerCase().includes(locationLower);
      const countryMatch = advisor.address?.country?.toLowerCase().includes(locationLower);
      const fullAddressMatch = advisor.address?.full_address?.toLowerCase().includes(locationLower);

      const legacyLocationMatch = advisor.location?.toLowerCase().includes(locationLower);

      if (!postalCodeMatch && !cityMatch && !stateMatch && !countryMatch && !fullAddressMatch && !legacyLocationMatch) {
        return false;
      }
    }

    return true;
  });
}, [publicAdvisors, filters, allowedCategoryNames]);

  const handleFilterChange = useCallback(
    (newFilters: Partial<FilterState>) => {
      setFilters((prev) => ({ ...prev, ...newFilters }));
      setCurrentPage(1);

      if ("selectedCategories" in newFilters && typeof window !== "undefined") {
        const params = new URLSearchParams(window.location.search);
        params.delete("category");
        const query = params.toString();
        router.replace(query ? `/finanzberater?${query}` : "/finanzberater", {
          scroll: false,
        });
      }
    },
    [router]
  );

  useEffect(() => {
    if (!allowedCategoryNames) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFilters((prev) => ({
      ...prev,
      selectedCategories: prev.selectedCategories.filter((c) =>
        allowedCategoryNames.includes(c),
      ),
    }));
    setCurrentPage(1);
  }, [allowedCategoryNames]);

  const totalPages = useMemo(
    () => Math.ceil(filteredAdvisors.length / ITEMS_PER_PAGE),
    [filteredAdvisors.length, ITEMS_PER_PAGE]
  );

  const resultsCount = filteredAdvisors.length;

  const appliedFilterLabel = useMemo(() => {
    const parts: string[] = [];

    if (filters.selectedCategories.length > 0) {
      parts.push(filters.selectedCategories.join(", "));
    }

    if (filters.location && filters.location.trim()) {
      parts.push(filters.location.trim());
    }

    if (filters.searchTerm && filters.searchTerm.trim()) {
      parts.push(`"${filters.searchTerm.trim()}"`);
    }

    if (filters.selectedRatings.length > 0) {
      const rating = Math.min(...filters.selectedRatings);
      if (rating > 0) {
        parts.push(`${rating}+ Sterne`);
      }
    }

    if (parts.length === 0) {
      return "alle Berater";
    }

    return parts.join(" · ");
  }, [filters.selectedCategories, filters.location, filters.searchTerm, filters.selectedRatings]);

  useEffect(() => {
    if (totalPages === 0) {
      if (currentPage !== 1) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setCurrentPage(1);
      }
      return;
    }
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const paginatedAdvisors = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredAdvisors.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredAdvisors, currentPage, ITEMS_PER_PAGE]);

  useEffect(() => {
    if (!selectedAdvisorUserId) return;
    const existsInFiltered = filteredAdvisors.some(
      (advisor) => advisor.user_id === selectedAdvisorUserId,
    );
    if (!existsInFiltered) {
      setSelectedAdvisorUserId(null);
    }
  }, [filteredAdvisors, selectedAdvisorUserId]);

  const handleCardClick = useCallback(
    (_advisorId: string, userId: string, firstName: string, lastName: string) => {
      setSelectedAdvisorUserId(userId);
      dispatch(fetchPublicAdvisorProfile(userId));
      const advisor = publicAdvisors.find((a) => a.user_id === userId);
      const slug = generateAdvisorSlug(advisor?.username, firstName, lastName, userId);
      router.push(`/finanzberater/${slug}`);
    },
    [router, dispatch, publicAdvisors]
  );

  const canSelfServiceTransfer =
    user?.role === "user" || user?.role === "ceo";

  useEffect(() => {
    if (!user?.id || !canSelfServiceTransfer) return;
    if (customerProfile && customerProfile.user_id === user.id) return;
    dispatch(fetchCustomersProfileData({ id: user.id }));
  }, [dispatch, user?.id, canSelfServiceTransfer, customerProfile?.user_id, customerProfile]);

  const currentAdvisorUserId: string | null = canSelfServiceTransfer
    ? (customerProfile?.consultant_id ?? null)
    : null;

  const [transferDialogOpen, setTransferDialogOpen] = useState(false);
  const [transferAdvisor, setTransferAdvisor] = useState<PublicAdvisor | null>(null);

  const handleAdvisorSelectFromMap = useCallback((userId: string) => {
    setSelectedAdvisorUserId(userId);
    if (typeof document !== "undefined") {
      const element = document.getElementById(`advisor-card-${userId}`);
      if (element) {
        element.scrollIntoView({
          behavior: "smooth",
          block: "start",
          inline: "nearest",
        });
      }
    }
  }, []);

  const getPreferredLanguage = (): "de" | "en" => {
    try {
      if (typeof window !== "undefined") {
        const stored =
          window.localStorage.getItem("language") ||
          window.localStorage.getItem("locale");
        if (stored && stored.toLowerCase().startsWith("de")) return "de";
        if (stored && stored.toLowerCase().startsWith("en")) return "en";
      }
      if (typeof document !== "undefined") {
        const htmlLang = document.documentElement.lang;
        if (htmlLang && htmlLang.toLowerCase().startsWith("de")) return "de";
        if (htmlLang && htmlLang.toLowerCase().startsWith("en")) return "en";
      }
      if (typeof navigator !== "undefined" && navigator.language) {
        if (navigator.language.toLowerCase().startsWith("de")) return "de";
        if (navigator.language.toLowerCase().startsWith("en")) return "en";
      }
    } catch {
    }
    return "de";
  };

  const buildTransferMessage = (advisorFullName: string): string => {
    const name = (advisorFullName || "").trim() || "Berater";
    const lang = getPreferredLanguage();

    if (lang === "de") {
      return (
        `Guten Tag ${name},\n` +
        `ich habe Ihr Profil auf Fixfinanz gesehen und interessiere mich für eine Zusammenarbeit.`
      );
    }

    return (
      `Guten Tag ${name},\n` +
        `ich habe Ihr Profil auf Fixfinanz gesehen und interessiere mich für eine Zusammenarbeit.`
    );
  };

  const renderLoadingSkeleton = () => (
    <div className="h-screen bg-gray-50 pt-[140px] pb-4">
      <div className="w-full px-[20px] mx-auto flex h-full flex-col gap-4 overflow-hidden">
        {/* Filter skeleton */}
        <div className="w-full">
          <div className="w-full rounded-2xl bg-white shadow py-4 px-6 animate-pulse">
            <div className="h-5 w-40 bg-gray-200 rounded mb-4"></div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 4 }, (_, i) => (
                <div key={i} className="flex flex-col gap-2">
                  <div className="h-3 w-20 bg-gray-200 rounded"></div>
                  <div className="h-10 w-full bg-gray-100 rounded"></div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Results summary skeleton */}
        <div className="h-4 w-56 bg-gray-100 rounded animate-pulse" />

        {/* List + map skeleton, same structure as live layout */}
        <div className="w-full flex flex-1 flex-col gap-2 lg:flex-row lg:items-start lg:justify-between overflow-hidden">
          {/* Left: scrollable list skeleton */}
          <div className="w-full lg:w-[60%] h-full flex flex-col">
            <div className="w-full flex-1 overflow-y-auto custom-scrollbar-y pr-3 pl-1 py-2">
              <div className="w-full grid grid-cols-3 sm:grid-cols-2 xsm:grid-cols-1 gap-4 xsm:justify-center xsm:flex xsm:items-center xsm:flex-col">
                {Array.from({ length: 6 }, (_, i) => (
                  <div
                    key={i}
                    className="bg-white rounded-2xl shadow-lg p-4 w-full max-w-[400px] animate-pulse"
                  >
                    <div className="flex flex-col items-center pb-4 border-b border-gray-100 mb-4">
                      <div className="h-24 w-24 rounded-full bg-gray-200 mb-4"></div>
                      <div className="h-4 w-32 bg-gray-200 rounded mb-2"></div>
                      <div className="h-3 w-24 bg-gray-100 rounded"></div>
                    </div>
                    <div className="space-y-3 w-full">
                      <div className="h-3 w-full bg-gray-100 rounded"></div>
                      <div className="h-3 w-3/4 bg-gray-100 rounded"></div>
                      <div className="h-8 w-full bg-gray-200 rounded mt-4"></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right: map skeleton */}
          <div className="hidden lg:block lg:w-[40%] h-full">
            <div className="h-full rounded-2xl bg-white shadow-lg animate-pulse">
              <div className="h-full w-full bg-gray-100 rounded-2xl"></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  const renderErrorState = () => (
    <div className="flex justify-center items-center min-h-screen">
      <div className="text-red-500 text-center max-w-md mx-auto px-4">
        <div className="text-6xl mb-4">⚠️</div>
        <h2 className="text-xl font-semibold mb-2">Unable to Load Advisors</h2>
        <p className="text-gray-600 mb-4">
          {error?.includes("500")
            ? "Server error occurred. Please try again later."
            : error || "Something went wrong while loading the advisors."}
        </p>
        {retryCount < 3 && (
          <button
            onClick={handleRetry}
            className="px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
          >
            Retry ({3 - retryCount} attempts left)
          </button>
        )}
        {retryCount >= 3 && (
          <p className="text-sm text-gray-500 mt-2">
            Maximum retry attempts reached. Please refresh the page or contact
            support.
          </p>
        )}
      </div>
    </div>
  );

  const renderEmptyState = () => (
    <div className="col-span-full text-center py-16">
      <div className="text-6xl mb-4">50d</div>
      <h3 className="text-xl font-semibold text-gray-700 mb-2">
        No Advisors Found
      </h3>
      <p className="text-gray-500 mb-4">
        No approved advisors match your current search criteria.
      </p>
      <button
        onClick={() => {
          setFilters({
            selectedRatings: [],
            selectedCategories: [],
            searchTerm: "",
            location: "",
          });
          setCurrentPage(1);
        }}
        className="px-4 py-2 bg-gray-500 text-white rounded hover:bg-gray-600 transition-colors"
      >
        Clear All Filters
      </button>
    </div>
  );

  if (!isMounted || !initialLoadDone) {
    return renderLoadingSkeleton();
  }

  if (error) {
    return renderErrorState();
  }

  return (
    <>
    <div className="h-screen bg-gray-50 pt-[140px] pb-4">
      <div className="w-full px-[20px] mx-auto flex h-full flex-col gap-4 overflow-hidden">
        <div className="w-full ">
          <Sidebar
            onFilterChange={handleFilterChange}
            filters={filters}
            allowedCategoryNames={allowedCategoryNames}
          />
        </div>

        <div className="w-full flex items-center justify-between text-sm text-gray-600">
          <p className="text-sm">
            <span className="font-semibold text-[#0E2A4B]">
              {resultsCount}
            </span>{" "}
            <span className="text-gray-600">
              Ergebnisse für{" "}
              <span className="font-medium text-gray-800">
                {appliedFilterLabel}
              </span>
            </span>
          </p>
        </div>

        <div className="w-full flex flex-1 flex-col gap-2 lg:flex-row lg:items-start lg:justify-between overflow-hidden">
          <div className="w-full lg:w-[60%] h-full flex flex-col">
            <div className="w-full flex-1 overflow-y-auto custom-scrollbar-y pr-3 pl-1 py-2">
            <div className="w-full grid grid-cols-3 sm:grid-cols-2 xsm:grid-cols-1 gap-4 xsm:justify-center xsm:flex xsm:items-center xsm:flex-col">
              {filteredAdvisors.length > 0 ? (
                paginatedAdvisors.map((expert) => {
                  const isCurrent =
                    !!currentAdvisorUserId &&
                    currentAdvisorUserId === expert.user_id;
                  const canTransfer =
                    !!currentAdvisorUserId &&
                    !isCurrent &&
                    canSelfServiceTransfer;

                  return (
                    <div
                      key={expert.user_id}
                      id={`advisor-card-${expert.user_id}`}
                      className="w-full "
                    >
                      <Card
                        id={expert.id}
                        userId={expert.user_id}
                        image={expert.avatar_url || '/default-avatar.jpg'}
                        name={`${expert.first_name || ''} ${expert.last_name || ''}`.trim() || 'Finanzexperte'}
                        title={expert.categories?.name || expert.service_title || 'Finanzexperte'}
                        categoryName={expert.categories?.name}
                        address={expert.address}
                        total_reviews={expert.total_reviews || 0}
                        average_rating={expert.average_rating || 0}
                        onCardClick={handleCardClick}
                        isCurrentAdvisor={isCurrent}
                        isHighlighted={selectedAdvisorUserId === expert.user_id}
                        showTransferButton={canTransfer}
                        onTransferClick={() => {
                          setTransferAdvisor(expert);
                          setTransferDialogOpen(true);
                        }}
                        transferLoading={false}
                        transferLabel="Wechseln zu"
                      />
                    </div>
                  );
                })
              ) : (
                renderEmptyState()
              )}
            </div>

              {totalPages > 1 && (
                <div className="mt-6 mb-4 flex items-center justify-center gap-4">
                  <button
                    type="button"
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage <= 1}
                    className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Zurück
                  </button>

                  <span className="text-sm font-medium text-gray-600">
                    Seite {currentPage} von {totalPages}
                  </span>

                  <button
                    type="button"
                    onClick={() =>
                      setCurrentPage((p) => Math.min(totalPages, p + 1))
                    }
                    disabled={currentPage >= totalPages}
                    className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Weiter
                  </button>
                </div>
              )}

              {/* Application footer inside the scrollable listing */}
              <div className="mt-8">
                <Footer />
              </div>
            </div>
          </div>

          <div className="hidden lg:block lg:w-[40%] h-full">
            <div className="h-full">
              <AdvisorsMap
                advisors={paginatedAdvisors}
                selectedAdvisorUserId={selectedAdvisorUserId ?? currentAdvisorUserId}
                onSelectAdvisor={handleAdvisorSelectFromMap}
              />
            </div>
          </div>
        </div>
      </div>
    </div>

    {transferDialogOpen && transferAdvisor && (
      <ContactDialog
        isOpen={transferDialogOpen}
        onClose={() => setTransferDialogOpen(false)}
        recipientName={`${transferAdvisor.first_name || ""} ${
          transferAdvisor.last_name || ""
        }`.trim() || "Finanzexperte"}
        advisorId={transferAdvisor.user_id}
        avatarUrl={transferAdvisor.avatar_url || "/default-avatar.jpg"}
        rating={transferAdvisor.average_rating}
        reviewCount={transferAdvisor.total_reviews}
        initialMessage={buildTransferMessage(
          `${transferAdvisor.first_name || ""} ${
            transferAdvisor.last_name || ""
          }`.trim(),
        )}
        messageType="transfer_request"
      />
    )}
    </>
  );
};

export default ExpertsPage;
