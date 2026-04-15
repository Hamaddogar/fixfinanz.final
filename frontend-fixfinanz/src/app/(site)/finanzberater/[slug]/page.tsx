/* eslint-disable  @typescript-eslint/no-explicit-any */
"use client";
import React, { useState, useEffect, useRef, useMemo } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import {
  fetchPublicAdvisorProfile,
  fetchPublicAdvisorSocialProfile,
  fetchPublicAdvisors,
} from "@/redux/slices/advisorsSlice";
import { AppDispatch, RootState } from "@/redux/store";
import { toast } from "react-toastify";
import { useRouter } from "next/navigation";
import Button from "@/components/shared/Button";
import { FaStar, FaStarHalfAlt, FaRegStar, FaLink, FaExchangeAlt } from "react-icons/fa";
import { FaMessage } from "react-icons/fa6";
import {
  FaFacebook,
  FaInstagram,
  FaLinkedin,
  FaTiktok,
  FaTwitter,
} from "react-icons/fa";
import StarRating from "@/components/shared/StarRating";
import ContactDialog from "../ContactDialouge";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { fetchUserCalendarSettings } from "@/redux/slices/calendarSettingsSlice";
import ratingsApi, { RatingResponse } from "@/hooks/reviewApi";
import LoginPage from "@/components/auth/LoginPage";
import ReviewsModal from "@/components/reviews/ReviewsModal";
import { fetchCustomersProfileData } from "@/redux/slices/customersSlice";
import api from "@/redux/api/axiosConfig";
import { extractUsernameFromSlug } from "@/utils/slugUtils";
import { generateAdvisorPageTitle, generateAdvisorMetaDescription, generateAdvisorSchemaMarkup, generateOpenGraphTags, injectOpenGraphTags } from "@/utils/seoUtils";

interface TimeSlot {
  day: string;
  slots: string[];
}

interface Address {
  street: string;
  city: string;
  region: string;
}

interface WeeklySchedule {
  weekday: string;
  start: string;
  end: string;
  is_available: boolean;
  booked_slots: Array<{
    start_time: string;
    end_time: string;
    status: string;
    appointment_id: string;
  }>;
}

interface Profile {
  id: string;
  name: string;
  title: string;
  rating: number;
  reviewCount: number;
  memberSince: string;
  address: Address;
  image: string;
  availableTimes?: TimeSlot[];
  weekly_schedule?: WeeklySchedule[];
  description: string;
}

interface RatingFilterItem {
  id: number;
  rating: number;
  selected: boolean;
}

interface PublicAdvisorProfile {
  id: string;
  user_id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  avatar_url: string;
  about?: string;
  service_title?: string;
  service_details?: string;
  broker: boolean;
  freelancer: boolean;
  is_visible: boolean;
  created_at: string;
  average_rating: number;
  total_reviews: number;
  location?: string;
  address?: {
    postal_code: string | null;
    city: string | null;
    state: string | null;
    country: string | null;
    full_address: string | null;
  };
  ratings: Array<{
    rating: number;
    review: string;
    created_at: string;
    user_name: string;
    user_avatar: string | null;
  }>;
  category_name?: string;
  category_image?: string | null;
  website?: string;
  weekly_schedule?: WeeklySchedule[];
  facebook_url?: string;
  instagram_url?: string;
  linkedin_url?: string;
  twitter_url?: string;
  tiktok_url?: string;
}

// localStorage helper functions
const PENDING_REVIEW_KEY = "pending_financial_advisor_review";

const savePendingReview = (
  reviewData: { rating: number; comment: string },
  advisorId: string
) => {
  const pendingReview = {
    ...reviewData,
    advisorId,
    timestamp: Date.now(),
  };
  localStorage.setItem(PENDING_REVIEW_KEY, JSON.stringify(pendingReview));
};

const getPendingReview = () => {
  try {
    const stored = localStorage.getItem(PENDING_REVIEW_KEY);
    if (!stored) return null;

    const pendingReview = JSON.parse(stored);
    const oneDayAgo = Date.now() - 24 * 60 * 60 * 1000;
    if (pendingReview.timestamp < oneDayAgo) {
      clearPendingReview();
      return null;
    }

    return pendingReview;
  } catch (error) {
    return null;
  }
};

const clearPendingReview = () => {
  localStorage.removeItem(PENDING_REVIEW_KEY);
};

const schedulePendingReviewSubmission = (
  submitFunction: (reviewData: {
    rating: number;
    comment: string;
  }) => Promise<void>
) => {
  const pendingReview = getPendingReview();

  if (pendingReview) {
    (window as any).pendingReviewSubmitFunction = submitFunction;
    (window as any).pendingReviewData = pendingReview;

    const submitFn = (window as any).pendingReviewSubmitFunction;
    const reviewData = (window as any).pendingReviewData;

    if (submitFn && reviewData) {
      submitFn({
        rating: reviewData.rating,
        comment: reviewData.comment,
      })
        .then(() => {
          clearPendingReview();
          delete (window as any).pendingReviewSubmitFunction;
          delete (window as any).pendingReviewData;
        })
        .catch((error: any) => {
          console.error("Failed to submit pending review:", error);
        });
    }
  }
};

const initPendingReviewSubmission = (
  submitFunction: (reviewData: {
    rating: number;
    comment: string;
  }) => Promise<void>
) => {
  if ((window as any).pendingReviewSubmitFunction) {
    return;
  }

  const pendingReview = getPendingReview();
  if (pendingReview) {
    schedulePendingReviewSubmission(submitFunction);
  }
};

const ProfilePage: React.FC = () => {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const slug = params.slug as string;
  
  // Extract slug identifier
  const slugIdentifier = extractUsernameFromSlug(slug);
  
  // We need publicAdvisors to resolve slug to userId
  const publicAdvisors = useSelector((state: RootState) => state.advisors.publicAdvisors);
  
  // Find advisor by matching slug
  const matchingAdvisor = publicAdvisors.find((advisor: any) => {
    // Try matching by username first
    if (advisor.username) {
      const advisorSlug = advisor.username
        .toLowerCase()
        .replace(/ä/g, 'ae')
        .replace(/ö/g, 'oe')
        .replace(/ü/g, 'ue')
        .replace(/ß/g, 'ss')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
      if (advisorSlug === slugIdentifier) return true;
    }
    
    // Try matching by firstName-lastName-shortId
    const nameSlug = `${advisor.first_name}-${advisor.last_name}`
      .toLowerCase()
      .replace(/ä/g, 'ae')
      .replace(/ö/g, 'oe')
      .replace(/ü/g, 'ue')
      .replace(/ß/g, 'ss')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    const shortId = advisor.user_id.replace(/-/g, '').substring(0, 6).toLowerCase();
    const fullSlug = `${nameSlug}-${shortId}`;
    if (fullSlug === slugIdentifier) return true;
    
    // Last resort: match by userId
    if (advisor.user_id === slugIdentifier) return true;
    
    return false;
  });
  
  const userId = matchingAdvisor?.user_id;
  console.debug('Resolved userId:', userId);
  
  const id = userId;

  const [profile, setProfile] = useState<Profile | null>(null);
  const [dialogOpen, setDialogOpen] = useState<boolean>(false);
  const [reviewText, setReviewText] = useState<string>("");
  const [isSubmittingReview, setIsSubmittingReview] = useState<boolean>(false);
  const [loginDialogOpen, setLoginDialogOpen] = useState<boolean>(false);
  const [advisorRatings, setAdvisorRatings] = useState<RatingResponse[]>([]);
  const [averageRating, setAverageRating] = useState<number>(0);
  const [totalReviews, setTotalReviews] = useState<number>(0);
  const [displayStarRating, setDisplayStarRating] = useState<number>(0);
  const [userExistingRating, setUserExistingRating] =
    useState<RatingResponse | null>(null);
  const [showReviewsModal, setShowReviewsModal] = useState<boolean>(false);
  const [pendingReview, setPendingReview] = useState<{
    rating: number;
    comment: string;
  } | null>(null);
  const [isSubmittingPendingReview, setIsSubmittingPendingReview] =
    useState<boolean>(false);
  const [pendingReviewError, setPendingReviewError] = useState<string>("");
  const [pendingReviewSuccess, setPendingReviewSuccess] =
    useState<boolean>(false);
  const [transferDialogOpen, setTransferDialogOpen] = useState<boolean>(false);

  // Refs for scrolling
  const reviewsSectionRef = useRef<HTMLDivElement>(null);
  const ratingSectionRef = useRef<HTMLDivElement>(null);

  const dispatch = useDispatch<AppDispatch>();
  const { currentAdvisor, currentPublicSocialProfile, isLoading, error } =
    useSelector((state: RootState) => state.advisors);
  const { userCalendarSettings } = useSelector(
    (state: RootState) => state.calendarSettings
  );
  const { isAuthenticated, user } = useSelector(
    (state: RootState) => state.auth
  );
  const customerProfile = useSelector(
    (state: RootState) => state.customers.customerProfileData,
  );

  // Load public advisors if not already loaded
  useEffect(() => {
    if (publicAdvisors.length === 0) {
      dispatch(fetchPublicAdvisors({ page: 1, limit: 100 }));
    }
  }, [dispatch, publicAdvisors.length]);

  // Fetch profile when userId is available
  useEffect(() => {
    if (userId && typeof userId === 'string') {
      dispatch(fetchPublicAdvisorProfile(userId));
      dispatch(fetchPublicAdvisorSocialProfile(userId));
      dispatch(fetchUserCalendarSettings(userId));
    }
  }, [userId, dispatch]);

  const advisorProfile = currentAdvisor as unknown as PublicAdvisorProfile;

  // Self-service advisor change is only available for end customers (user/ceo)
  const canSelfServiceTransfer =
    user?.role === "user" || user?.role === "ceo";

  const [isTransferringAdvisor, setIsTransferringAdvisor] = useState(false);

  // Function to calculate display star rating (leading number before decimal)
  const calculateDisplayStarRating = (avg: number): number => {
    if (avg === 0) return 0;
    return Math.round(avg * 2) / 2;
  };

  // Scroll to reviews section
  const scrollToReviews = () => {
    setTimeout(() => {
      const firstReviewElement = document.querySelector(
        '[data-first-review="true"]'
      );

      if (firstReviewElement) {
        const elementPosition = firstReviewElement.getBoundingClientRect().top;
        const offsetPosition = elementPosition + window.pageYOffset - 100;

        window.scrollTo({
          top: offsetPosition,
          behavior: "smooth",
        });

        setTimeout(() => {
          (firstReviewElement as HTMLElement).style.transition =
            "background-color 0.5s ease";
          (firstReviewElement as HTMLElement).style.backgroundColor = "#f8f9fa";
          setTimeout(() => {
            (firstReviewElement as HTMLElement).style.backgroundColor = "";
          }, 1500);
        }, 500);
      } else if (reviewsSectionRef.current) {
        reviewsSectionRef.current.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }
    }, 150);
  };

  // Check if user has already submitted a review
  const checkUserExistingRating = () => {
    if (!isAuthenticated || !user || !advisorRatings.length) {
      setUserExistingRating(null);
      return;
    }

    const existingRating = advisorRatings.find(
      (rating) => rating.rating_by === user.id || rating.user_id === user.id
    );

    setUserExistingRating(existingRating || null);
  };

  // Fetch advisor ratings
  const fetchAdvisorRatings = async () => {
    if (!advisorProfile?.user_id) return;

    try {
      const response = await ratingsApi.getAdvisorRatings(
        advisorProfile.user_id,
        1,
        10
      );
      let ratings: RatingResponse[] = [];
      let avgRating = 0;
      let total = 0;

      if (response && response.reviews && Array.isArray(response.reviews)) {
        ratings = response.reviews;
        total = response.total_reviews || response.reviews.length;
        avgRating = response.average_rating || 0;
      } else if (Array.isArray(response)) {
        ratings = response;
        total = response.length;
        avgRating =
          response.length > 0
            ? response.reduce((sum, rating) => sum + rating.stars, 0) /
              response.length
            : 0;
      } else if (response.ratings && Array.isArray(response.ratings)) {
        ratings = response.ratings;
        total = response.ratings.length;
        avgRating = response.averageRating || 0;
      } else if (response.data && Array.isArray(response.data)) {
        ratings = response.data;
        total = response.data.length;
        avgRating = response.averageRating || 0;
      } else {
        ratings = [];
        total = 0;
        avgRating = 0;
      }

      setAdvisorRatings(ratings);

      if (ratings.length > 0) {
        const totalStars = ratings.reduce(
          (sum, rating) => sum + rating.stars,
          0
        );
        const calculatedAvg = totalStars / ratings.length;
        const finalAvg = avgRating > 0 ? avgRating : calculatedAvg;
        setAverageRating(finalAvg);
        setDisplayStarRating(calculateDisplayStarRating(finalAvg));
        setTotalReviews(total);
      } else {
        setAverageRating(0);
        setDisplayStarRating(0);
        setTotalReviews(0);
      }
    } catch (error) {
      console.error("Error fetching advisor ratings:", error);
      setAdvisorRatings([]);
      setAverageRating(0);
      setDisplayStarRating(0);
      setTotalReviews(0);
    }
  };

  const submitPendingReview = async (reviewData: {
    rating: number;
    comment: string;
  }) => {
    if (!user?.id) {
      setPendingReviewError("User information is not available");
      return;
    }

    if (user.id === advisorProfile.user_id) {
      setPendingReviewError("You cannot review your own profile");
      return;
    }

    setIsSubmittingPendingReview(true);
    setPendingReviewError("");
    setPendingReviewSuccess(false);

    try {
      await ratingsApi.submitRating({
        user_id: user.id,
        advisor_id: advisorProfile.user_id,
        stars: reviewData.rating,
        message: reviewData.comment,
        source: "advisor_profile",
      });

      setPendingReviewSuccess(true);

      // Refresh data
      if (userId) {
        await Promise.all([
          dispatch(fetchPublicAdvisorProfile(userId)),
          fetchAdvisorRatings(),
        ]);
      }

      // Clear success message after 3 seconds
      setTimeout(() => {
        setPendingReviewSuccess(false);
      }, 3000);
    } catch (error: any) {
      let errorMessage = "Failed to submit your review. Please try again.";

      if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      } else if (error.response?.data?.error) {
        errorMessage = error.response.data.error;
      } else if (error.message) {
        errorMessage = error.message;
      }

      setPendingReviewError(errorMessage);
      const targetId = advisorProfile?.user_id || id;
      if (targetId) {
        savePendingReview(reviewData, targetId);
      }
      setPendingReview(reviewData);
    } finally {
      setIsSubmittingPendingReview(false);
    }
  };

  // Handle actual review submission WITH toast notifications
  const submitReview = async (reviewData: {
    rating: number;
    comment: string;
  }) => {
    if (user!.id === advisorProfile.user_id) {
      toast.error("You cannot review your own profile");
      return;
    }

    setIsSubmittingReview(true);

    try {
      await ratingsApi.submitRating({
        user_id: user!.id,
        advisor_id: advisorProfile.user_id,
        stars: reviewData.rating,
        message: reviewData.comment,
        source: "advisor_profile",
      });

      toast.success("Rating submitted successfully!");

      setReviewText("");
      setRatingItems([{ id: 1, rating: 5, selected: false }]);
      setPendingReview(null);

      // Refresh data
      if (userId) {
        await Promise.all([
          dispatch(fetchPublicAdvisorProfile(userId)),
          fetchAdvisorRatings(),
        ]);
      }
    } catch (error: any) {
      console.error("Error submitting rating:", error);

      let errorMessage = "An error occurred while submitting your rating";

      if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      } else if (error.response?.data?.error) {
        errorMessage = error.response.data.error;
      } else if (error.message) {
        errorMessage = error.message;
      }

      toast.error(errorMessage);
    } finally {
      setIsSubmittingReview(false);
    }
  };

  const handleSubmitReview = async () => {
    if (!ratingItems[0]?.rating) {
      toast.error("Please select a rating");
      return;
    }

    if (!reviewText.trim()) {
      toast.error("Please describe your experience");
      return;
    }

    if (reviewText.trim().length < 10) {
      toast.error("Please write at least 10 characters for your review");
      return;
    }

    const reviewData = {
      rating: ratingItems[0].rating,
      comment: reviewText.trim(),
    };

    // Check authentication only when submitting
    if (!isAuthenticated || !user) {
      const targetId = advisorProfile?.user_id || id;
      if (targetId) {
        savePendingReview(reviewData, targetId);
      }
      setPendingReview(reviewData);
      setLoginDialogOpen(true);
      return;
    }

    await submitReview(reviewData);
  };

  const handleSuccessfulLogin = async () => {
    setLoginDialogOpen(false);

    // Check if submission is already scheduled
    if ((window as any).pendingReviewSubmitFunction) {
      return;
    }

    const storedPendingReview = getPendingReview();

    if (storedPendingReview) {
      schedulePendingReviewSubmission(submitPendingReview);
    }
  };

  const toggleDialog = () => {
    setDialogOpen(!dialogOpen);
  };

  const toggleLoginDialog = () => {
    setLoginDialogOpen(!loginDialogOpen);
    // Clear pending review if user closes the login dialog
    if (loginDialogOpen) {
      setPendingReview(null);
    }
  };

  const handleBookAppointment = () => {
    router.push(`/finanzberater/appointment?slug=${slug}`);
  };

  // State for retry mechanism
  const [retryCount, setRetryCount] = useState(0);
  const [isRetrying, setIsRetrying] = useState(false);

  // Fetch advisor data on component mount
  useEffect(() => {
    if (id) {
      const fetchData = async () => {
        try {
          setIsRetrying(true);
          await Promise.all([
            dispatch(fetchPublicAdvisorProfile(userId)).unwrap(),
            dispatch(fetchPublicAdvisorSocialProfile(id)),
          ]);
        } catch (error) {
          console.error("Error fetching profile data:", error);
          if (retryCount < 2) {
            setTimeout(() => {
              setRetryCount((prev) => prev + 1);
            }, 1000);
          }
        } finally {
          setIsRetrying(false);
        }
      };

      fetchData();
    }
  }, [id, dispatch, retryCount]);

  useEffect(() => {
    if (
      isAuthenticated &&
      user &&
      !(window as any).pendingReviewSubmitFunction
    ) {
      const storedPendingReview = getPendingReview();

      if (
        storedPendingReview &&
        storedPendingReview.advisorId === (advisorProfile?.user_id || id)
      ) {
        initPendingReviewSubmission(submitPendingReview);

        setPendingReview(null);
      }
    }
  }, [isAuthenticated, user, advisorProfile?.user_id, id]);

  useEffect(() => {
    const storedPendingReview = getPendingReview();

    if (
      storedPendingReview &&
      storedPendingReview.advisorId === (advisorProfile?.user_id || id) &&
      !isAuthenticated
    ) {
      setPendingReview({
        rating: storedPendingReview.rating,
        comment: storedPendingReview.comment,
      });
    }
  }, [isAuthenticated, advisorProfile?.user_id, id]);

  // Ensure we have the logged-in customer's profile so we can read consultant_id
  useEffect(() => {
    if (!user?.id || !canSelfServiceTransfer) return;
    if (customerProfile && customerProfile.user_id === user.id) return;
    dispatch(fetchCustomersProfileData({ id: user.id }));
  }, [dispatch, user?.id, canSelfServiceTransfer, customerProfile?.user_id]);

  useEffect(() => {
    if (advisorProfile?.user_id) {
      fetchAdvisorRatings();
    }
  }, [advisorProfile?.user_id]);

  useEffect(() => {
    checkUserExistingRating();
  }, [advisorRatings, isAuthenticated, user]);

  // Set page title dynamically with character limit
  useEffect(() => {
    if (advisorProfile && advisorProfile.first_name && advisorProfile.last_name) {
      const advisorName = `${advisorProfile.first_name} ${advisorProfile.last_name}`;
      const advisorService = advisorProfile.category_name || advisorProfile.service_title || 'Finanzberatung';
      const advisorLocation = advisorProfile.address?.city || advisorProfile.location;
      
      // Generate page title with location for local SEO
      const fullTitle = generateAdvisorPageTitle(advisorName, advisorService, advisorLocation);
      
      document.title = fullTitle;
      
      // Generate meta description
      const metaDescription = document.querySelector('meta[name="description"]');
      if (metaDescription) {
        const description = generateAdvisorMetaDescription({
          firstName: advisorProfile.first_name,
          lastName: advisorProfile.last_name,
          serviceName: advisorService,
          location: advisorProfile.address?.city || advisorProfile.location,
          ratings: advisorRatings,
          averageRating,
          totalReviews,
        });
        
        metaDescription.setAttribute('content', description);
      }
      
      // Generate and inject Schema.org structured data
      const existingSchema = document.querySelector('script[type="application/ld+json"]#advisor-schema');
      if (existingSchema) {
        existingSchema.remove();
      }
      
      const schemaMarkup = generateAdvisorSchemaMarkup({
        firstName: advisorProfile.first_name,
        lastName: advisorProfile.last_name,
        email: advisorProfile.email,
        phone: advisorProfile.phone,
        avatarUrl: advisorProfile.avatar_url,
        about: advisorProfile.about,
        serviceName: advisorService,
        serviceDetails: advisorProfile.service_details,
        website: advisorProfile.website,
        address: advisorProfile.address ? {
          street: advisorProfile.address.full_address,
          city: advisorProfile.address.city,
          state: advisorProfile.address.state,
          postalCode: advisorProfile.address.postal_code,
          country: advisorProfile.address.country,
        } : undefined,
        socialProfiles: {
          facebook: advisorProfile.facebook_url,
          instagram: advisorProfile.instagram_url,
          linkedin: advisorProfile.linkedin_url,
          twitter: advisorProfile.twitter_url,
          tiktok: advisorProfile.tiktok_url,
        },
        ratings: advisorRatings.map(r => ({
          stars: r.stars,
          message: r.message,
          created_at: r.created_at
        })),
        averageRating,
        totalReviews,
        profileUrl: typeof window !== 'undefined' ? window.location.href : '',
      });
      
      const schemaScript = document.createElement('script');
      schemaScript.type = 'application/ld+json';
      schemaScript.id = 'advisor-schema';
      schemaScript.textContent = schemaMarkup;
      document.head.appendChild(schemaScript);
      
      // Generate and inject Open Graph tags for social media
      // Only set image if advisorProfile.avatar_url exists (specific advisor page)
      const openGraphTags = generateOpenGraphTags({
        title: fullTitle,
        description: generateAdvisorMetaDescription({
          firstName: advisorProfile.first_name,
          lastName: advisorProfile.last_name,
          serviceName: advisorService,
          location: advisorProfile.address?.city || advisorProfile.location,
          ratings: advisorRatings,
          averageRating,
          totalReviews,
        }),
        url: typeof window !== 'undefined' ? window.location.href : '',
        ...(advisorProfile.avatar_url ? { image: advisorProfile.avatar_url } : {}),
        siteName: 'Fixfinanz',
        type: 'profile',
        locale: 'de_DE',
      });
      injectOpenGraphTags(openGraphTags);
    } else {
      document.title = 'Finanzberater Profil | Fixfinanz';
    }
  }, [advisorProfile, advisorRatings, averageRating, totalReviews]);

  const currentAdvisorUserId: string | null = canSelfServiceTransfer
    ? (customerProfile?.consultant_id ?? null)
    : null;

  const isCurrentAdvisorProfile =
    !!currentAdvisorUserId && currentAdvisorUserId === advisorProfile?.user_id;

  const canShowTransferButton =
    !!currentAdvisorUserId && canSelfServiceTransfer && !isCurrentAdvisorProfile;

  const getPreferredLanguage = (): "de" | "en" => {
    return "de";
  };

  const buildTransferMessage = (advisorName: string): string => {
    const name = (advisorName || "").trim() || "Berater";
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

  // NOTE: With the new Task 6 semantics, clicking "Transfer to" on the
  // advisor profile no longer switches the advisor immediately. Instead we send
  // a structured "transfer_request" message via the contact dialog and wait for
  // the advisor to accept it in the admin chat. The actual reassignment is now
  // handled entirely on the backend once the advisor confirms.

  type CanonicalWeekday =
    | "monday"
    | "tuesday"
    | "wednesday"
    | "thursday"
    | "friday"
    | "saturday"
    | "sunday";

  const WEEKDAY_ORDER: Array<{
    key: CanonicalWeekday;
    label: { de: string; en: string };
  }> = [
    { key: "monday", label: { de: "Montag", en: "Monday" } },
    { key: "tuesday", label: { de: "Dienstag", en: "Tuesday" } },
    { key: "wednesday", label: { de: "Mittwoch", en: "Wednesday" } },
    { key: "thursday", label: { de: "Donnerstag", en: "Thursday" } },
    { key: "friday", label: { de: "Freitag", en: "Friday" } },
    { key: "saturday", label: { de: "Samstag", en: "Saturday" } },
    { key: "sunday", label: { de: "Sonntag", en: "Sunday" } },
  ];

  const weekdayAliasToCanonical: Record<string, CanonicalWeekday> = {
    // English
    monday: "monday",
    tuesday: "tuesday",
    wednesday: "wednesday",
    thursday: "thursday",
    friday: "friday",
    saturday: "saturday",
    sunday: "sunday",
    // German
    montag: "monday",
    dienstag: "tuesday",
    mittwoch: "wednesday",
    donnerstag: "thursday",
    freitag: "friday",
    samstag: "saturday",
    sonntag: "sunday",
  };

  const toCanonicalWeekday = (
    weekday: string | null | undefined
  ): CanonicalWeekday | null => {
    const normalized = String(weekday || "")
      .trim()
      .toLowerCase();

    return weekdayAliasToCanonical[normalized] || null;
  };

  const formatTimeHHMM = (t: string | null | undefined): string | null => {
    if (!t) return null;
    const match = String(t).match(/^(\d{1,2}):(\d{2})/);
    if (!match) return String(t);
    const h = match[1].padStart(2, "0");
    const m = match[2];
    return `${h}:${m}`;
  };

  const preferredLang = getPreferredLanguage();
  const closedText = preferredLang === "en" ? "Closed" : "Geschlossen";

  // Normalize backend weekdays once so UI rendering doesn't depend on locale/case.
  const scheduleByDay = useMemo(() => {
    const map = new Map<CanonicalWeekday, any>();
    const schedule = userCalendarSettings?.weekly_schedule;

    if (!schedule || !Array.isArray(schedule)) return map;

    for (const s of schedule) {
      const key = toCanonicalWeekday(s?.weekday);
      if (key) map.set(key, s);
    }

    return map;
  }, [userCalendarSettings]);

  // Transform API data to component format
  useEffect(() => {
    if (advisorProfile && advisorProfile.id) {
      // Use calculated display star rating and total reviews
      const displayRating =
        displayStarRating > 0
          ? displayStarRating
          : calculateDisplayStarRating(advisorProfile.average_rating || 0);
      const displayReviewCount =
        totalReviews > 0 ? totalReviews : advisorProfile.total_reviews || 0;

      // Prefer service category over generic titles like "Financial Advisor"
      const rawTitle =
        advisorProfile.category_name || advisorProfile.service_title || "";
      const normalizedTitle = (() => {
        const t = (rawTitle || "").trim().toLowerCase();
        if (!t) return "Finanzexperte";
        if (t === "financial advisor" || t === "finanzberater") {
          return advisorProfile.category_name || "Finanzexperte";
        }
        return rawTitle;
      })();

      const transformedProfile: Profile = {
        id: advisorProfile.user_id,
        name:
          `${advisorProfile.first_name || ""} ${
            advisorProfile.last_name || ""
          }`.trim() || "Unbekannter Experte",
        title: normalizedTitle,
        rating: displayRating,
        reviewCount: displayReviewCount,
        memberSince: advisorProfile.created_at
          ? `Mitglied seit ${new Date(advisorProfile.created_at).getFullYear()}`
          : "kürzlich beigetreten",
        address: {
          street: "",
          city: "",
          region: "",
        },
        image: advisorProfile.avatar_url || "/images/agent-2.jpg",
        availableTimes: advisorProfile.weekly_schedule?.map((schedule) => ({
          day: schedule.weekday,
          slots: schedule.is_available
            ? [`${schedule.start} - ${schedule.end}`]
            : ["Geschlossen"],
        })),
        weekly_schedule: advisorProfile.weekly_schedule,
        description:
          advisorProfile.about ||
          advisorProfile.service_details ||
          "Professioneller Finanzexperte mit maßgeschneiderter Beratung.",
      };

      setProfile(transformedProfile);
    }
  }, [advisorProfile, displayStarRating, totalReviews]);

  const [ratingItems, setRatingItems] = useState<RatingFilterItem[]>([
    { id: 1, rating: 5, selected: false },
  ]);

  const handleRatingChange = (id: number, newRating: number) => {
    setRatingItems((items) =>
      items.map((item) =>
        item.id === id ? { ...item, rating: newRating } : item
      )
    );
  };


  // Add this helper function near the top of the component, after the state declarations
  const formatAddress = () => {
    if (!advisorProfile?.address) {
      // Fallback to legacy location field if address object doesn't exist
      return advisorProfile?.location || 'Standort nicht angegeben';
    }

    const address = advisorProfile.address;
    const parts = [];

    if (address.postal_code) parts.push(address.postal_code);
    if (address.city) parts.push(address.city);

    // Only add country if it's different from city (case-insensitive comparison)
    if (address.country && address.city?.toLowerCase() !== address.country?.toLowerCase()) {
      parts.push(address.country);
    }

    return parts.length > 0 ? parts.join(', ') : 'Standort nicht angegeben';
  };

  // Helper function to get social media icons
  const getSocialMediaIcons = () => {
    const socialData = currentPublicSocialProfile || advisorProfile;

    if (!socialData) {
      return [];
    }

    const socialMediaPlatforms = [
      {
        name: "Facebook",
        url: socialData.facebook_url,
        icon: FaFacebook,
        color: "text-blue-600 hover:text-blue-700",
      },
      {
        name: "Instagram",
        url: socialData.instagram_url,
        icon: FaInstagram,
        color: "text-pink-500 hover:text-pink-600",
      },
      {
        name: "LinkedIn",
        url: socialData.linkedin_url,
        icon: FaLinkedin,
        color: "text-blue-700 hover:text-blue-800",
      },
      {
        name: "TikTok",
        url: socialData.tiktok_url,
        icon: FaTiktok,
        color: "text-black hover:text-gray-800",
      },
      {
        name: "Twitter",
        url: socialData.twitter_url,
        icon: FaTwitter,
        color: "text-blue-400 hover:text-blue-500",
      },
    ];

    return socialMediaPlatforms.filter(
      (platform) =>
        platform.url &&
        platform.url.trim() !== "" &&
        platform.url !== "undefined"
    );
  };

  const socialMediaIcons = getSocialMediaIcons();

  // Star Rating Component for display
  const DisplayStarRating = ({
    rating,
    size = "md",
  }: {
    rating: number;
    size?: "sm" | "md" | "lg";
  }) => {
    const starSize = {
      sm: "w-4 h-4",
      md: "w-5 h-5",
      lg: "w-8 h-8",
    }[size];

    const safeRating = Number.isFinite(rating) ? rating : 0;
    const roundedRating = Math.round(safeRating * 2) / 2;
    const fullStars = Math.floor(roundedRating);
    const hasHalfStar = roundedRating - fullStars === 0.5;

    return (
      <div className="flex">
        {[1, 2, 3, 4, 5].map((star) => {
          if (star <= fullStars) {
            return (
              <FaStar
                key={star}
                className={`${starSize} text-yellow-400`}
              />
            );
          }

          if (hasHalfStar && star === fullStars + 1) {
            return (
              <FaStarHalfAlt
                key={star}
                className={`${starSize} text-yellow-400`}
              />
            );
          }

          return (
            <FaRegStar
              key={star}
              className={`${starSize} text-gray-300`}
            />
          );
        })}
      </div>
    );
  };

  // Login Dialog Component
  const LoginDialog = () => {
    if (!loginDialogOpen) return null;

    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="relative rounded-lg shadow-xl max-w-7xl my-5 py-5 bg-white">
          <LoginPage
            isPopup={true}
            onClose={() => {
              setLoginDialogOpen(false);
            }}
            onLoginSuccess={handleSuccessfulLogin}
          />
        </div>
      </div>
    );
  };

  const renderRatingSection = () => {
    if (userExistingRating && isAuthenticated) {
      return (
        <div className="bg-base border border-blue-200 rounded-lg p-4 my-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-white font-roboto font-semibold mb-2">
                Du hast bereits eine Bewertung für diesen Finanzberater abgegeben!
              </p>
              <div className="flex items-center gap-2">
                <DisplayStarRating
                  rating={userExistingRating.stars}
                  size="sm"
                />
                <span className="text-white text-sm">
                  Deine Bewertung: {userExistingRating.stars} Sterne
                </span>
              </div>
              {userExistingRating.message && (
                <p className="text-white text-sm mt-2">
                  &quot;{userExistingRating.message}&quot;
                </p>
              )}
            </div>
          </div>
        </div>
      );
    }

    // Show pending review notice if exists
    const hasPendingReview = pendingReview || getPendingReview();

    return (
      <>
        {/* Success Message for Pending Review */}
        {pendingReviewSuccess && (
          <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-5 h-5 bg-green-500 rounded-full flex items-center justify-center">
                  <svg
                    className="w-3 h-3 text-white"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="3"
                      d="M5 13l4 4L19 7"
                    ></path>
                  </svg>
                </div>
                <p className="text-green-800 font-roboto text-sm">
                  Deine ausstehende Bewertung wurde erfolgreich eingereicht!
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Error Message for Pending Review */}
        {pendingReviewError && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3 flex-1">
                <div className="w-5 h-5 bg-red-500 rounded-full flex items-center justify-center flex-shrink-0">
                  <svg
                    className="w-3 h-3 text-white"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="3"
                      d="M6 18L18 6M6 6l12 12"
                    ></path>
                  </svg>
                </div>
                <p className="text-red-800 font-roboto text-sm">
                  {pendingReviewError}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Show loader when pending review is being submitted */}
        {isSubmittingPendingReview && (
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
            <div className="flex items-center gap-3">
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600"></div>
              <p className="text-blue-800 font-roboto text-sm">
                Deine ausstehende Bewertung wird eingereicht...
              </p>
            </div>
          </div>
        )}

        <div className="space-y-4 p-4">
          {ratingItems.map((item) => (
            <div key={item.id}>
              <StarRating
                initialRating={pendingReview?.rating || item.rating}
                onChange={(rating) => handleRatingChange(item.id, rating)}
                size="md"
              />
            </div>
          ))}
        </div>
        <div className="mb-4">
          <label
            htmlFor="experience"
            className="block text-md font-roboto text-secondary mt-4 mb-2"
          >
            Beschreibe deine Erfahrung (mindestens 10 Zeichen)
            <span className="text-red-500">*</span>
          </label>
          <textarea
            id="experience"
            value={pendingReview?.comment || reviewText}
            onChange={(e) => setReviewText(e.target.value)}
            className="w-full h-36 px-4 py-3 text-[#757575] font-roboto resize-none border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500"
            placeholder={`Schreibe eine Bewertung für ${
              profile?.name || "diesen Berater"
            }`}
            required
            minLength={10}
          />
          <div className="text-sm text-gray-500 mt-1">
            {(pendingReview?.comment || reviewText).length}/10 Zeichen
            mindestens
          </div>
        </div>
        <div>
          <Button
            text={isSubmittingReview ? "Bewertung wird gesendet..." : "Bewertung absenden"}
            className="px-8 text-[14px] bg-base"
            onClick={handleSubmitReview}
            disabled={isSubmittingReview || isSubmittingPendingReview}
          />
        </div>
      </>
    );
  };

  // Single review card renderer (shared between inline and modal)
  // Show reviews from ratings API
  const renderReviews = () => {
    if (advisorRatings.length === 0) {
      return (
        <div className="bg-[#F3F3F3] rounded-lg p-6 text-center">
          <p className="text-[#647082] font-roboto">Noch keine Bewertungen</p>
        </div>
      );
    }

    return (
      <div ref={reviewsSectionRef} className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-secondary font-roboto font-bold text-[20px]">
            Bewertungen ({totalReviews} Bewertung{totalReviews !== 1 ? "en" : ""})
          </h2>
        </div>
        <div
          data-first-review="true"
          className="bg-[#F3F3F3] rounded-lg p-6 flex items-start justify-between xsm:flex-col"
        >
          <div className="space-y-3">
            <div className="flex items-center gap-4">
              {advisorRatings[0].rating_user?.avatar_url ? (
                <img
                  src={advisorRatings[0].rating_user.avatar_url}
                  alt={advisorRatings[0].rating_user?.first_name || "User"}
                  className="w-[50px] h-[50px] rounded-full object-cover"
                />
              ) : (
                <div className="w-[50px] h-[50px] rounded-full bg-gray-200 flex items-center justify-center">
                  <span className="text-gray-500 text-xl font-semibold">
                    {advisorRatings[0].rating_user?.first_name?.[0] || "?"}
                  </span>
                </div>
              )}
              <div>
                <p className="font-roboto font-semibold text-secondary flex flex-wrap items-center gap-2">
                  <span>
                    {advisorRatings[0].rating_user?.first_name}{" "}
                    {advisorRatings[0].rating_user?.last_name}
                  </span>
                  {userExistingRating && advisorRatings[0].id === userExistingRating.id && (
                    <span className="text-blue-600 text-sm font-normal">(Deine Bewertung)</span>
                  )}
                </p>
                <div className="flex items-center gap-2 mt-0.5">
                  <p className="font-roboto text-[#647082] text-sm">
                    {new Date(advisorRatings[0].created_at).toLocaleDateString()}
                  </p>
                  <span
                    className={`text-[11px] px-2 py-0.5 rounded-full font-semibold ${
                      String(advisorRatings[0].source || "").toLowerCase() === "google"
                        ? "bg-[#E8F0FE] text-[#1A73E8]"
                        : "bg-gray-200 text-gray-700"
                    }`}
                  >
                    {String(advisorRatings[0].source || "").toLowerCase() === "google"
                      ? "Google Bewertung"
                      : "FixFinanz Bewertung"}
                  </span>
                </div>
              </div>
            </div>
            <p className="font-roboto text-[#647082]">{advisorRatings[0].message}</p>
          </div>
          <div>
            <DisplayStarRating rating={advisorRatings[0].stars} size="md" />
          </div>
        </div>
        {totalReviews > 1 && (
          <button
            onClick={() => setShowReviewsModal(true)}
            className="w-full mt-2 py-3 rounded-lg border border-gray-300 text-[#647082] font-roboto font-semibold text-sm hover:border-[#1477BC] hover:text-[#1477BC] transition-colors"
          >
            alle {totalReviews} Bewertungen anzeigen
          </button>
        )}
      </div>
    );
  };

  // Show error if there's an error
  if (error && !isRetrying) {
    return (
      <div className="my-32 flex items-center justify-center">
        <div className="text-center max-w-2xl mx-auto px-4">
          <h2 className="text-2xl font-bold text-red-600 mb-4">
            Fehler beim Laden des Profils
          </h2>
          <p className="text-gray-600 mb-4">{error}</p>
          {retryCount > 0 && (
            <p className="text-blue-600 mb-4">
              Versuch {retryCount} automatische Wiederholungen
            </p>
          )}
          <div className="bg-gray-100 p-4 rounded-lg mb-4 text-sm text-left">
            <p>
              <strong>Debug-Info:</strong>
            </p>
            <p>Profile ID: {id}</p>
            <p>Retry Count: {retryCount}/2</p>
          </div>
          <Button
            text="Try Again"
            className="mt-4 px-6 bg-base mr-2"
            onClick={() => {
              if (userId && id) {
                setRetryCount(0);
                dispatch(fetchPublicAdvisorProfile(userId));
                dispatch(fetchPublicAdvisorSocialProfile(id));
              }
            }}
          />
          <Button
            text="Back to Experts"
            className="mt-4 px-6 bg-gray-500"
            onClick={() => router.push("/finanzberater")}
          />
        </div>
      </div>
    );
  }

  // Show loading state
  if (isLoading || !profile || isRetrying) {
    return (
      <div id="loading">
        <div id="loading-center">
          <div id="loading-center-absolute">
            <img src="/images/favicon.svg" alt="Loading" />
            {isRetrying && (
              <p className="text-center mt-4 text-gray-600">
                {retryCount > 0
                  ? `Retrying... (${retryCount + 1}/3)`
                  : "Loading profile..."}
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="my-32">
      <ToastContainer
        position="top-right"
        autoClose={5000}
        hideProgressBar={false}
        newestOnTop={false}
        closeOnClick
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
        theme="light"
      />

      {dialogOpen && userId && (
        <ContactDialog
          isOpen={dialogOpen}
          onClose={toggleDialog}
          recipientName={profile.name}
          advisorId={userId}
          avatarUrl={profile.image}
          rating={averageRating}
          reviewCount={totalReviews}
        />
      )}

      {transferDialogOpen && userId && (
        <ContactDialog
          isOpen={transferDialogOpen}
          onClose={() => setTransferDialogOpen(false)}
          recipientName={profile.name}
          advisorId={userId}
          avatarUrl={profile.image}
          rating={averageRating}
          reviewCount={totalReviews}
          initialMessage={buildTransferMessage(profile.name)}
          messageType="transfer_request"
        />
      )}

      <LoginDialog />

      {/* All Reviews Modal */}
      {showReviewsModal && (
        <ReviewsModal
          ratings={advisorRatings}
          totalReviews={totalReviews}
          userExistingRatingId={userExistingRating?.id}
          onClose={() => setShowReviewsModal(false)}
        />
      )}

      <div className="relative">
        <img
          src="/images/bg2.jpg"
          alt="Background"
          className="absolute -z-20 h-[350px] w-full"
        />
      </div>

      <div className="px-4 pt-28 max-w-[1330px] mx-auto">
        <div className="flex items-start justify-between">
          <div className="flex sm:flex-col xsm:flex-col gap-8 w-full">
            <div className="w-full max-w-[300px] sm:max-w-full bg-[#fff] p-4 xsm:max-w-full rounded-2xl">
              <img
                src={profile.image}
                alt={profile.name}
                className="rounded-2xl h-[300px] w-full sm:object-top xsm:object-top sm:h-[350px] object-cover shadow-lg"
                onError={(e) => {
                  e.currentTarget.src = "/images/agent-2.jpg";
                }}
              />
              <div className="pt-4">
                {socialMediaIcons.length > 0 ? (
                  <div className="flex items-center gap-3 mb-4">
                    {socialMediaIcons.map((platform, index) => {
                      const IconComponent = platform.icon;
                      return (
                        <a
                          key={index}
                          href={platform.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`
                            group relative w-12 h-12 rounded-full flex items-center justify-center
                            bg-gradient-to-br from-white to-gray-50 shadow-lg
                            border border-gray-200 hover:border-transparent
                            transform transition-all duration-300 ease-in-out
                            hover:scale-110 hover:shadow-xl hover:-translate-y-1
                            ${
                              platform.name === "Facebook"
                                ? "hover:from-blue-500 hover:to-blue-600"
                                : platform.name === "Instagram"
                                ? "hover:from-pink-500 hover:to-purple-600"
                                : platform.name === "LinkedIn"
                                ? "hover:from-blue-600 hover:to-blue-700"
                                : platform.name === "TikTok"
                                ? "hover:from-gray-800 hover:to-black"
                                : "hover:from-blue-400 hover:to-blue-500"
                            }
                          `}
                          title={`Visit ${platform.name} profile`}
                          aria-label={`Visit ${platform.name} profile`}
                        >
                          <IconComponent
                            className={`
                              text-xl transition-all duration-300
                              ${platform.color}
                              group-hover:text-white group-hover:scale-110
                            `}
                          />

                          <div className="absolute inset-0 rounded-full border-2 border-transparent group-hover:border-white/30 transition-all duration-300 animate-pulse opacity-0 group-hover:opacity-100"></div>

                          <div className="absolute -top-10 left-1/2 transform -translate-x-1/2 bg-gray-800 text-white px-2 py-1 rounded text-xs font-medium opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none whitespace-nowrap z-10">
                            {platform.name}
                            <div className="absolute top-full left-1/2 transform -translate-x-1/2 w-0 h-0 border-l-4 border-r-4 border-t-4 border-l-transparent border-r-transparent border-t-gray-800"></div>
                          </div>
                        </a>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-[#647082] font-roboto text-sm mb-4 italic">
                    Keine sozialen Medien verlinkt
                  </p>
                )}

                <div className="hidden sm:block xsm:block">
                  <Button
                    text={
                      <div className="flex items-center justify-center gap-2 font-roboto text-lg">
                        <FaMessage /> Nachricht senden
                      </div>
                    }
                    className="px-8 bg-[#fff] text-base"
                    onClick={toggleDialog}
                  />
                </div>
              </div>
            </div>

            <div>
              <h1 className="font-roboto text-secondary font-bold text-[37px] sm:text-center">
                {profile.name} | {profile.title}
              </h1>

              {/* Member since */}
              <div className="mt-2 text-secondary font-roboto sm:text-center xsm:text-center">
                {profile.memberSince}
              </div>

              {/* Clickable rating section under member since */}
              <div
                className="flex items-center mt-2 sm:justify-center xsm:justify-center cursor-pointer hover:opacity-80 transition-opacity"
                onClick={scrollToReviews}
                title="Alle Bewertungen anzeigen"
              >
                <DisplayStarRating rating={profile.rating} size="md" />
                <span className="ml-2 text-[#647082] font-roboto font-semibold text-md">
                  {profile.reviewCount} Bewertung
                  {profile.reviewCount !== 1 ? "en" : ""}
                  {averageRating > 0 && (
                    <span className="text-gray-500 ml-1">
                      ( {averageRating.toFixed(1)})
                    </span>
                  )}
                </span>
              </div>

              {/* Transfer-to button to change advisor */}
              {canShowTransferButton && (
                <div className="mt-4 flex sm:justify-center xsm:justify-center">
                  <button
                    type="button"
                    onClick={() => setTransferDialogOpen(true)}
                    disabled={isTransferringAdvisor}
                    className="inline-flex items-center gap-2 rounded-md bg-[#ED4C5C] px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#d93b4c] focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-[#ED4C5C] disabled:cursor-not-allowed disabled:opacity-70"
                  >
                    <FaExchangeAlt className="h-4 w-4" />
                    <span>
                      {isTransferringAdvisor ? "Wechsel wird durchgeführt..." : "Wechseln zu"}
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="pt-16 sm:hidden xsm:hidden">
            {/* <Button
              text={
                <div className="flex items-center w-[150px] justify-center gap-2 font-roboto text-lg">
                  <FaMessage /> Send Message
                </div>
              }
              className="px-8 bg-base"
              onClick={toggleDialog}
            /> */}
          </div>
        </div>

        <div className="py-8 flex sm:flex-col xsm:flex-col gap-6">
          {/* Left sidebar */}
          <div className="w-full max-w-[300px] sm:max-w-full xsm:max-w-full h-full rounded-2xl bg-white shadow-lg px-6 py-8">
            <h2 className="text-secondary font-roboto font-bold text-xl mb-6 pb-3 border-b border-gray-200">
              Meine Expertise
            </h2>
            <div className="space-y-3">
              <p className="text-[#647082] font-roboto text-sm">
                {profile.name}
              </p>
              <p className="font-roboto font-semibold text-base text-[#002D51] duration-300 hover:text-[#1477BC] cursor-pointer">
                {profile.title}
              </p>
            </div>

            {(advisorProfile?.website || advisorProfile?.location || advisorProfile?.address) && (
              <div className="mt-8">
                <h2 className="text-secondary font-roboto font-bold text-xl mb-6 pb-3 border-b border-gray-200">
                  Kontakt
                </h2>
                <div className="space-y-4">
                  {(advisorProfile?.location || advisorProfile?.address) && (
                    <>
                      <div className="flex items-start gap-3">
                        <span className="text-[#1477BC] text-lg mt-0.5">📍</span>
                        <span className="text-[#647082] font-roboto text-sm leading-relaxed">
                          {formatAddress()}
                        </span>
                      </div>
                      
                      {/* Google Maps Embed */}
                      {(advisorProfile?.address?.full_address || advisorProfile?.address?.city) && (
                        <div className="mt-4 rounded-lg overflow-hidden border border-gray-200 shadow-sm">
                          <iframe
                            title="Google Maps Location"
                            width="100%"
                            height="200"
                            style={{ border: 0 }}
                            src={`https://www.google.com/maps/embed/v1/place?key=${process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || 'AIzaSyCyxRFJUBD8FoaQr6OzTeMFadxFMau08RA'}&q=${encodeURIComponent(
                              (() => {
                                const addr = advisorProfile.address;
                                // Build complete address with postal code for precision
                                const parts = [];
                                if (addr.full_address) parts.push(addr.full_address);
                                if (addr.postal_code) parts.push(addr.postal_code);
                                if (addr.city) parts.push(addr.city);
                                if (addr.state) parts.push(addr.state);
                                if (addr.country) parts.push(addr.country);
                                return parts.join(', ');
                              })()
                            )}`}
                            allowFullScreen
                            loading="lazy"
                            referrerPolicy="no-referrer-when-downgrade"
                          />
                        </div>
                      )}
                    </>
                  )}
                  {advisorProfile?.website && (
                    <div className="flex items-center gap-3 group">
                      <FaLink className="text-[#1477BC] flex-shrink-0" size={16} />
                      <a
                        href={advisorProfile.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#647082] hover:text-[#1477BC] font-roboto text-sm break-all duration-300"
                      >
                        {advisorProfile.website}
                      </a>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Main content */}
          <div className="w-full max-w-[610px] sm:max-w-full xsm:max-w-full h-full p-8 xsm:p-6 sm:p-6 bg-white rounded-2xl shadow-lg">
            <h2 className="text-secondary font-roboto font-bold text-2xl mb-6 pb-3 border-b border-gray-200">
              Über {profile.name}
            </h2>
            <p className="text-[#647082] font-roboto text-base leading-relaxed mb-8">
              {profile.description}
            </p>
            

            {/* Recent Reviews 
            {advisorProfile?.ratings && advisorProfile.ratings.length > 0 && (
              <div className="space-y-4 mb-8">
                <h2 className="text-secondary font-roboto font-bold text-xl mb-4">
                  Neueste Bewertungen
                </h2>
                {advisorProfile.ratings.slice(0, 3).map((rating, index) => (
                  <div
                    key={index}
                    className="bg-[#F8F9FA] border border-gray-100 rounded-xl p-6 flex items-start justify-between xsm:flex-col hover:shadow-md transition-shadow duration-300"
                  >
                    <div className="space-y-3 flex-1">
                      <div className="flex items-center gap-4">
                        <img
                          src={
                            rating.user_avatar || "/images/default-avatar.jpg"
                          }
                          alt={rating.user_name}
                          className="w-12 h-12 rounded-full object-cover border-2 border-white shadow-sm"
                          onError={(e) => {
                            e.currentTarget.src = "/images/default-avatar.jpg";
                          }}
                        />
                        <div>
                          <p className="font-roboto font-semibold text-secondary text-base">
                            {rating.user_name}
                          </p>
                          <p className="font-roboto text-[#647082] text-xs">
                            {new Date(rating.created_at).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                      <p className="font-roboto text-[#647082] text-sm leading-relaxed">
                        {rating.review}
                      </p>
                    </div>
                    <div className="xsm:mt-3">
                      <div className="flex gap-1">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <FaStar
                            key={star}
                            className={`text-lg ${star <= rating.rating ? "text-yellow-400" : "text-gray-300"}`}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
            */}

            {/* Write Review Section */}
            <div ref={ratingSectionRef} className="my-8 p-6 bg-[#F8F9FA] rounded-xl border border-gray-100">
              <h2 className="text-secondary font-roboto font-bold text-xl mb-4">
                Schreibe eine Bewertung für {profile.name}
              </h2>
              {renderRatingSection()}
            </div>

            {/* Recent Reviews */}
            {renderReviews()}
          </div>

          {/* Right sidebar - Appointment */}
          <div className="w-full max-w-[300px] sm:max-w-full xsm:max-w-full rounded-2xl bg-white shadow-lg overflow-hidden">
            {/* Send Message Button */}
            <div className="p-4 border-b border-gray-100">
              <button
                onClick={toggleDialog}
                className="w-full bg-[#002D51] hover:bg-[#003D71] text-white py-3 rounded-lg font-roboto font-semibold text-base transition-all duration-300 flex items-center justify-center gap-2"
              >
                <FaMessage /> Nachricht senden
              </button>
            </div>

            {/* Appointment Section */}
            <div className="p-6">
              <h3 className="text-center text-xl font-bold font-roboto text-secondary mb-6">
                Termin vereinbaren
              </h3>

              {/* Weekly Schedule */}
              <div className="space-y-3 mb-6">
                {userCalendarSettings?.weekly_schedule ? (
                  WEEKDAY_ORDER.map(({ key, label }) => {
                    const schedule = scheduleByDay.get(key);
                    const isAvailable = schedule?.is_available ?? false;
                    const start = formatTimeHHMM(schedule?.start);
                    const end = formatTimeHHMM(schedule?.end);

                    const timeDisplay =
                      isAvailable && start && end ? `${start} - ${end}` : closedText;

                    return (
                      <div
                        key={key}
                        className="flex items-center justify-between py-2"
                      >
                        <div className="flex items-center gap-3">
                          <span className="text-[#647082] font-roboto text-sm font-medium w-24">
                            {preferredLang === "en" ? label.en : label.de}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="text-[#647082] font-roboto text-sm">
                            {timeDisplay}
                          </span>
                          <div
                            className={`w-3 h-3 rounded-full ${
                              !isAvailable ? "bg-gray-300" : "bg-[#27AD5F]"
                            }`}
                          ></div>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <p className="text-gray-500 text-center text-sm">Kein Zeiten verfügbar</p>
                )}
              </div>

              {/* Book Appointment Button */}
              <button
                onClick={handleBookAppointment}
                className="w-full bg-[#002D51] hover:bg-[#003D71] text-white py-3 rounded-lg font-roboto font-semibold text-base transition-all duration-300"
              >
                Termin vereinbaren
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProfilePage;
