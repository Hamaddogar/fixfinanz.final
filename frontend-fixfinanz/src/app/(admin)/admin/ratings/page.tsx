/* eslint-disable  @typescript-eslint/no-explicit-any */
"use client";

import { useState, useEffect, useRef } from "react";
import { useSelector } from "react-redux";
import { RootState } from "@/redux/store";
import { FaSpinner, FaStar, FaUser } from "react-icons/fa";
import { FcGoogle } from "react-icons/fc";
import api from "@/redux/api/axiosConfig";
import ratingsApi from "@/hooks/reviewApi";
import StarRating from "@/components/shared/StarRating";
import Loader from "@/components/shared/Loader/Loader";
import { toast } from "react-toastify";
import { Trash } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useGoogleIntegration } from "@/hooks/useGoogleIntegration";
import GoogleOnboardingModal from "@/components/manage-profile/GoogleOnboardingModal";
import { stripGoogleTranslation } from "@/lib/utils";

interface Rating {
  id: string;
  user_id: string;
  advisor_id: {
    id: string;
    first_name: string;
    last_name: string;
    avatar_url?: string;
  };
  source: string;
  rating_by: string;
  message: string;
  stars: number;
  created_at: string;
  updated_at: string;
  is_deleted: boolean;
  moderation_status?: string; // 'approved' | 'rejected' | 'pending'
  rating_user: {
    id: string;
    first_name: string;
    last_name: string;
    avatar_url?: string;
  };
  // Google review fields
  author_name?: string;
  author_photo_url?: string;
}

export default function AdminRatingsPage() {
  const [ratings, setRatings] = useState<Rating[]>([]);
  const [sortBy, setSortBy] = useState<string>("newest");
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);

  const { user } = useSelector((state: RootState) => state.auth);

  const normalizedRole = (user?.role || "").toLowerCase();
  const canUseGoogleIntegrations = [
    "admin", "co-admin", "manager", "financial-advisor",
    "premium-financial-advisor", "free-financial-advisor",
    "agency-financial-advisor", "advisor",
  ].includes(normalizedRole);
  const google = useGoogleIntegration(canUseGoogleIntegrations, "/admin/ratings");

  const fetchRatings = async (sortOption: string = sortBy, silent = false) => {
    try {
      if (!silent) setIsLoading(true);
      setError(null);

      const userRole = user?.role?.toLowerCase();

      if (userRole === "admin") {
        // Admin sees ALL reviews
        const response = await api.get(`/admin/ratings?sort=${sortOption}`);
        setRatings(response.data || []);
      } else {
        // All advisor roles see their own ratings (FixFinanz + Google)
        const advisorId = user?.id;
        if (!advisorId) {
          setRatings([]);
          return;
        }

        const response = await ratingsApi.getDashbordAdvisorRatings(
          advisorId,
          1,
          1000,
          sortOption
        );
        const reviews =
          response?.reviews ||
          response?.ratings ||
          (Array.isArray(response) ? response : []);
        setRatings(reviews);
      }
    } catch (error: any) {
      console.error("Error fetching ratings:", error);
      setError("Bewertungen konnten nicht geladen werden. Bitte erneut versuchen.");
      setRatings([]);
    } finally {
      setIsLoading(false);
    }
  };

  // Handle sort change
  const handleSortChange = (newSort: string) => {
    setSortBy(newSort);
    fetchRatings(newSort);
  };

  const handleReject = async (ratingId: string) => {
    if (!confirm("Are you sure you want to reject and delete this rating?")) {
      return;
    }
    setProcessingId(ratingId);
    try {
      await api.post(`/admin/ratings/${ratingId}/reject`);
      toast.success("Rating rejected and deleted successfully");
      fetchRatings(); // Refresh list
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Failed to reject rating");
    } finally {
      setProcessingId(null);
    }
  };

  const isAdmin = user?.role === "admin";

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("de-DE", {
      day: "2-digit",
      month: "2-digit",
      year: "2-digit",
    });
  };

  const [importedNewCount, setImportedNewCount] = useState<number | null>(null);
  const googleCountBeforeImport = useRef<number>(0);

  const handleImportNow = async () => {
    // Snapshot current Google review count so we can diff after import
    googleCountBeforeImport.current = ratings.filter(
      (r) => String(r.source || "").toLowerCase() === "google" && !r.is_deleted
    ).length;
    setImportedNewCount(null);
    await google.handleImportReviews();
    // fetchRatings is triggered by the useEffect below once import finishes
  };

  // Refresh list once the background import finishes (gmbImporting → false)
  const prevImporting = useRef(false);
  useEffect(() => {
    if (prevImporting.current && !google.gmbImporting) {
      // Import just finished – refresh then compute real new count
      fetchRatings(sortBy, true).then(() => {
        // ratings state will update after fetchRatings resolves, so read via
        // a short defer to let React flush the state update
        setTimeout(() => {
          setRatings((current) => {
            const newGoogleCount = current.filter(
              (r) => String(r.source || "").toLowerCase() === "google" && !r.is_deleted
            ).length;
            setImportedNewCount(Math.max(0, newGoogleCount - googleCountBeforeImport.current));
            return current;
          });
        }, 0);
      });
    }
    prevImporting.current = google.gmbImporting;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [google.gmbImporting]);

  useEffect(() => {
    if (!user) return;
    fetchRatings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  if (isLoading) {
    return (
      <div className="max-w-6xl mx-auto p-8">
        <Loader />
      </div>
    );
  }

  if (error && !ratings.length) {
    return (
      <div className="max-w-6xl mx-auto p-8">
        <div className="text-center py-12">
          <div className="text-red-500 text-lg mb-4">{error}</div>
          <Button onClick={() => fetchRatings()}>Nochmal versuchen</Button>
        </div>
      </div>
    );
  }

  const activeRatings = ratings.filter((r) => !r.is_deleted);
  const fixfinanzCount = activeRatings.filter((r) => r.source !== "google").length;
  const googleCount = activeRatings.filter((r) => r.source === "google").length;
  const formatCount = (n: number): string => {
    if (n >= 1_000_000) {
      const v = n / 1_000_000;
      return (Number.isInteger(v) ? v.toString() : v.toFixed(1).replace(".", ",")) + "M";
    }
    if (n >= 1_000) {
      const v = n / 1_000;
      return (Number.isInteger(v) ? v.toString() : v.toFixed(1).replace(".", ",")) + "K";
    }
    return n.toString();
  };

  const avgRating =
    activeRatings.length > 0
      ? (activeRatings.reduce((s, r) => s + r.stars, 0) / activeRatings.length).toFixed(1)
      : "–";

  return (
    <div className="max-w-6xl mx-auto p-6">
      {/* Stats + Google Connection */}
      <div className="flex gap-4 mb-6">
        {/* Stats Overview */}
        <div className="w-1/2 bg-white rounded-lg shadow-sm border p-6">
          <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-4">
            Bewertungsübersicht
          </h2>
          <div className="flex divide-x divide-gray-200">
            <div className="flex-1 pr-6">
              <p className="text-3xl font-bold text-gray-900">{formatCount(activeRatings.length)}</p>
              <p className="text-xs text-gray-400 mt-0.5">Gesamt</p>
            </div>
            <div className="flex-1 px-6">
              <p className="text-3xl font-bold text-gray-900">{formatCount(fixfinanzCount)}</p>
              <p className="text-xs text-gray-400 mt-0.5">FixFinanz</p>
            </div>
            <div className="flex-1 px-6">
              <p className="text-3xl font-bold text-gray-900">{formatCount(googleCount)}</p>
              <p className="text-xs text-gray-400 mt-0.5">Google</p>
            </div>
            <div className="flex-1 pl-6">
              <div className="flex items-baseline gap-1">
                <p className="text-3xl font-bold text-yellow-500">{avgRating}</p>
                <span className="text-yellow-400 text-lg leading-none">★</span>
              </div>
              <p className="text-xs text-gray-400 mt-0.5">Ø Bewertung</p>
            </div>
          </div>
        </div>

        {/* Google Connection */}
        <div className="w-1/2 bg-white rounded-lg shadow-sm border p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <FcGoogle className="h-5 w-5" />
              <h2 className="text-sm font-semibold text-gray-900">Google Bewertungen</h2>
            </div>
            {google.googleStatus?.connected ? (
              <div className="flex items-center gap-2">
                <span className="text-xs px-2.5 py-1 rounded-full bg-green-100 text-green-700 font-semibold">
                  Verknüpft
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={google.handleDisconnectGoogle}
                  className="h-6 px-2 text-xs text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700"
                >
                  Trennen
                </Button>
              </div>
            ) : (
              <span className="text-xs px-2.5 py-1 rounded-full bg-gray-100 text-gray-400 font-semibold">
                Nicht verbunden
              </span>
            )}
          </div>

          {!google.googleStatus?.connected ? (
            <div className="flex flex-col gap-3">
              <p className="text-sm text-gray-500">
                Verbinden Sie Ihr Google-Konto, um Unternehmensprofil-Bewertungen zu synchronisieren.
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => google.openOnboarding()}
                disabled={google.isConnectingGoogle}
                className="self-start gap-2"
              >
                <FcGoogle className="h-4 w-4" />
                {google.isConnectingGoogle ? "Lädt..." : "Anmelden mit Google"}
              </Button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {google.googleStatus?.google_email && (
                <div className="flex items-center gap-3 text-sm">
                  <span className="text-gray-400 text-xs w-14 shrink-0">Konto</span>
                  <span className="text-gray-700 truncate">{google.googleStatus.google_email}</span>
                </div>
              )}
              {google.googleStatus?.linked_office ? (
                <div className="flex items-center gap-3 text-sm">
                  <span className="text-gray-400 text-xs w-14 shrink-0">Standort</span>
                  <span className="text-gray-700 truncate">
                    {google.googleStatus.linked_office.title || "–"}
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 text-sm text-amber-600">
                  <span>Kein Unternehmen verknüpft –</span>
                  <Link href="/my-company" className="underline font-medium">
                    Mein Unternehmen
                  </Link>
                </div>
              )}

              {google.googleStatus?.linked_office && (
                <div className="mt-4 pt-4 border-t border-gray-100">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-gray-800">Nach neuen Bewertungen suchen &amp; importieren</p>
                      <p className="text-xs text-gray-400 mt-0.5">Gleicht Google-Bewertungen mit FixFinanz ab</p>
                    </div>
                    <Button size="sm" onClick={handleImportNow} disabled={google.gmbImporting} className="shrink-0">
                      {google.gmbImporting ? "Läuft…" : "Suchlauf starten"}
                    </Button>
                  </div>
                  {google.gmbImporting && (
                    <div className="mt-3 w-full">
                      <style>{`
                        @keyframes knightrider-r {
                          0%   { left: -30%; }
                          100% { left: 110%; }
                        }
                        .kr-sweep-r::after {
                          content: '';
                          position: absolute;
                          top: 0;
                          left: -30%;
                          width: 30%;
                          height: 100%;
                          background: linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.55) 50%, transparent 100%);
                          animation: knightrider-r 1.2s ease-in-out infinite;
                        }
                      `}</style>
                      <div className="flex justify-between text-xs text-gray-600 mb-1">
                        <span>Importiere…</span>
                        <span>{Math.round(google.gmbImportProgress)}%</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-gray-200 overflow-hidden">
                        <div
                          className="kr-sweep-r relative h-2 rounded-full bg-blue-600 transition-all duration-300 overflow-hidden"
                          style={{ width: `${Math.max(google.gmbImportProgress, 8)}%` }}
                        />
                      </div>
                      <p className="text-xs text-gray-400 mt-1.5">
                        Google-Bewertungen werden abgerufen – die Liste aktualisiert sich automatisch.
                      </p>
                    </div>
                  )}
                  {!google.gmbImporting && importedNewCount !== null && !google.gmbImportError && (
                    <p className="mt-2 text-xs text-green-600 font-medium">
                      {importedNewCount === 0
                        ? "✓ Keine neuen Bewertungen gefunden – alles aktuell"
                        : `✓ ${importedNewCount} neue Bewertung${importedNewCount !== 1 ? "en" : ""} importiert`}
                    </p>
                  )}
                  {!google.gmbImporting && google.gmbImportError && google.gmbImportError !== "google_404" && (
                    <p className="mt-2 text-xs text-red-600">{google.gmbImportError}</p>
                  )}
                  {!google.gmbImporting && google.gmbImportError === "google_404" && (
                    <p className="mt-2 text-xs text-amber-600">Keine Bewertungen über die Google API verfügbar.</p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Header Section */}
      <div className="flex items-center gap-4 justify-between">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">
            {isAdmin ? "Bewertungen moderieren" : "Meine Bewertungen"}
          </h1>
          <p className="text-gray-600 mt-2">
            {isAdmin
              ? "Kundenbewertungen genehmigen oder ablehnen. Verwalte alle Bewertungen von allen Beratern."
              : "Hier sind alle Bewertungen, die du von deinen Kunden erhalten hast."}
          </p>
        </div>
        {!isAdmin && (
          <div className="flex items-center gap-4">
            <label className="text-sm font-medium text-gray-700">Sortieren nach</label>
            <select
              className="border border-gray-300 rounded-lg px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              value={sortBy}
              onChange={(e) => handleSortChange(e.target.value)}
            >
              <option value="newest">Neueste zuerst</option>
              <option value="oldest">Älteste zuerst</option>
              <option value="highest">Beste Bewertung</option>
              <option value="lowest">Schlechteste Bewertung</option>
            </select>
          </div>
        )}
      </div>
      {/* Main Reviews Section */}
      <div className="bg-white rounded-lg shadow-sm border p-6">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-semibold text-gray-900">
            {isAdmin ? "Alle Bewertungen" : "Kundenbewertungen"} (
            {activeRatings.length})
          </h2>
        </div>

        {/* Reviews List */}
        <div className="space-y-6">
          {activeRatings.length === 0 ? (
            <div className="bg-white rounded-lg p-12 text-center">
              <FaStar className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                Keine Bewertungen gefunden
              </h3>
              <p className="text-gray-600">
                Es sind noch keine Bewertungen im System vorhanden.
              </p>
            </div>
          ) : (
            activeRatings.map((rating) => (
              <div
                key={rating.id}
                className="bg-gray-50 rounded-lg border p-6 hover:shadow-md transition-shadow"
              >
                <div className="flex justify-between items-start mb-4">
                  <div className="flex items-center gap-3">
                    {(() => {
                      const isGoogle = String(rating.source || "").toLowerCase() === "google";
                      const photoUrl = isGoogle
                        ? (rating.author_photo_url || rating.rating_user?.avatar_url)
                        : (rating.rating_user?.avatar_url || rating.author_photo_url);
                      const displayName = isGoogle
                        ? (rating.author_name || rating.rating_user?.first_name || "Anonym")
                        : `${rating.rating_user?.first_name || ""} ${rating.rating_user?.last_name || ""}`.trim();
                      return photoUrl ? (
                        <img
                          src={photoUrl}
                          alt={displayName}
                          className="w-10 h-10 rounded-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center">
                          <FaUser className="w-5 h-5 text-gray-500" />
                        </div>
                      );
                    })()}
                    <div>
                      <h4 className="font-semibold text-gray-900">
                        {String(rating.source || "").toLowerCase() === "google"
                          ? (rating.author_name || rating.rating_user?.first_name || "Anonym")
                          : `${rating.rating_user?.first_name || ""} ${rating.rating_user?.last_name || ""}`.trim()}
                      </h4>
                      <div className="flex items-center gap-2 mt-0.5">
                        <p className="text-sm text-gray-500">
                          {formatDate(rating.created_at)}
                        </p>
                        <span
                          className={`text-[11px] px-2 py-0.5 rounded-full font-semibold ${
                            String(rating.source || "").toLowerCase() === "google"
                              ? "bg-[#E8F0FE] text-[#1A73E8]"
                              : "bg-gray-200 text-gray-700"
                          }`}
                        >
                          {String(rating.source || "").toLowerCase() === "google"
                            ? "Google Bewertung"
                            : "FixFinanz Bewertung"}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <StarRating
                      initialRating={rating.stars}
                      size="sm"
                      interactive={false}
                    />

                    {/* Only show approve/reject buttons to admin */}
                    {isAdmin && (
                      <div className="flex gap-2">
                      <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => handleReject(rating.id)}
                          disabled={processingId === rating.id}
                          className="gap-2"
                        >
                          {processingId === rating.id ? (
                            <FaSpinner className="animate-spin" />
                          ) : (
                            <Trash className="h-4 w-4" />
                          )}
                          Löschen
                        </Button>
                      </div>
                    )}
                  </div>
                </div>

                <p className="text-gray-700 leading-relaxed mb-3">
                  {stripGoogleTranslation(rating.message)}
                </p>

                {/* Advisor info - only show for admin view */}
                {isAdmin && (
                  <div className="mt-3 pt-3 border-t border-gray-200">
                    <p className="text-sm text-gray-600">
                      Bewertung für:{" "}
                      <span className="font-semibold">
                        {rating.advisor_id?.first_name}{" "}
                        {rating.advisor_id?.last_name}
                      </span>
                    </p>

                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      <GoogleOnboardingModal
        open={google.showGoogleOnboarding}
        onOpenChange={(v) => { google.setShowGoogleOnboarding(v); if (!v) fetchRatings(); }}
        googleStep={google.googleStep}
        setGoogleStep={google.setGoogleStep}
        googleStepStatus={google.googleStepStatus}
        setGoogleStepStatus={google.setGoogleStepStatus}
        googleStepResult={google.googleStepResult}
        setGoogleStepResult={google.setGoogleStepResult}
        googleOnboardingLoading={google.googleOnboardingLoading}
        googleStatus={google.googleStatus}
        gmbLocations={google.gmbLocations}
        setGmbLocations={google.setGmbLocations}
        gmbLocationsLoading={google.gmbLocationsLoading}
        gmbLocationsFetched={google.gmbLocationsFetched}
        setGmbLocationsFetched={google.setGmbLocationsFetched}
        gmbLinkingName={google.gmbLinkingName}
        gmbAccountName={google.gmbAccountName}
        gmbLinkedLocation={google.gmbLinkedLocation}
        setGmbLinkedLocation={google.setGmbLinkedLocation}
        gmbReviewStats={google.gmbReviewStats}
        gmbReviewPreview={google.gmbReviewPreview}
        gmbImportedTotal={google.gmbImportedTotal}
        gmbImporting={google.gmbImporting}
        gmbImportProgress={google.gmbImportProgress}
        gmbImportError={google.gmbImportError}
        setGmbImportError={google.setGmbImportError}
        googleCalendars={google.googleCalendars}
        googleCalendarsLoading={google.googleCalendarsLoading}
        googleCalendarSelecting={google.googleCalendarSelecting}
        googleCalendarMessage={google.googleCalendarMessage}
        onGoogleStep1={google.handleGoogleStep1}
        onFetchGmbLocations={google.handleFetchGmbLocations}
        onLinkGmbOffice={google.handleLinkGmbOffice}
        onImportReviews={google.handleImportReviews}
        onFetchGoogleCalendars={google.handleFetchGoogleCalendars}
        onSelectGoogleCalendar={google.handleSelectGoogleCalendar}
      />
    </div>
  );
}
