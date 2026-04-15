/* eslint-disable  @typescript-eslint/no-explicit-any */
"use client";

import { useState, useEffect } from "react";
import { useSelector } from "react-redux";
import { RootState } from "@/redux/store";
import { FaStar, FaUser } from "react-icons/fa";
import StarRating from "@/components/shared/StarRating";
import { stripGoogleTranslation } from "@/lib/utils";
import Loader from "@/components/shared/Loader/Loader";
import api from "@/redux/api/axiosConfig";

interface Rating {
  id: string;
  advisor_id: {
    id: string;
    first_name: string;
    last_name: string;
    avatar_url?: string;
  };
  stars: number;
  message: string;
  created_at: string;
  moderation_status?: string;
}

export default function MyReviewsPage() {
  const [ratings, setRatings] = useState<Rating[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const { user } = useSelector((state: RootState) => state.auth);
  const userId = user?.id;

  // Fetch user's reviews
  const fetchMyReviews = async () => {
    if (!userId) {
      setError("User ID not found");
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);
      setError(null);

      const response = await api.get(`/ratings/my-reviews`);
      setRatings(response.data || []);
    } catch (error: any) {
      console.error("Error fetching reviews:", error);
      setError("Failed to load reviews. Please try again.");
      setRatings([]);
    } finally {
      setIsLoading(false);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  useEffect(() => {
    fetchMyReviews();
  }, [userId]);

  if (isLoading) {
    return (
      <div className="max-w-6xl mx-auto p-8">
        <Loader />
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-6xl mx-auto p-8">
        <div className="text-center py-12">
          <div className="text-red-500 text-lg mb-4">{error}</div>
          <button
            onClick={() => fetchMyReviews()}
            className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto p-6">
      {/* Header Section */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">My Reviews</h1>
        <p className="text-gray-600 mt-2">
          Here are all the reviews you&apos;ve submitted.
        </p>

        {/* Stats Overview */}
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-white rounded-lg shadow-sm border p-6 text-center">
            <div className="text-3xl font-bold text-blue-600">
              {ratings.length}
            </div>
            <div className="text-gray-600 mt-1">Total Reviews</div>
          </div>

          <div className="bg-white rounded-lg shadow-sm border p-6 text-center">
            <div className="text-3xl font-bold text-green-600">
              {ratings.filter((r) => r.moderation_status === 'approved').length}
            </div>
            <div className="text-gray-600 mt-1">Approved</div>
          </div>

          <div className="bg-white rounded-lg shadow-sm border p-6 text-center">
            <div className="text-3xl font-bold text-yellow-600">
              {ratings.filter((r) => r.moderation_status !== 'approved').length}
            </div>
            <div className="text-gray-600 mt-1">Pending</div>
          </div>
        </div>
      </div>

      {/* Reviews List */}
      <div className="space-y-6">
        {ratings.length === 0 ? (
          <div className="bg-white rounded-lg shadow-sm border p-12 text-center">
            <FaStar className="w-12 h-12 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              No Reviews Yet
            </h3>
            <p className="text-gray-600">
              You haven&apos;t submitted any reviews yet.
            </p>
          </div>
        ) : (
          ratings.map((rating) => (
            <div
              key={rating.id}
              className="bg-white rounded-lg shadow-sm border p-6 hover:shadow-md transition-shadow"
            >
              <div className="flex justify-between items-start mb-4">
                <div className="flex items-center gap-3">
                  {rating.advisor_id?.avatar_url ? (
                    <img
                      src={rating.advisor_id.avatar_url}
                      alt={rating.advisor_id?.first_name || "Advisor"}
                      className="w-10 h-10 rounded-full object-cover"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center">
                      <FaUser className="w-5 h-5 text-gray-500" />
                    </div>
                  )}
                  <div>
                    <h4 className="font-semibold text-gray-900">
                      {rating.advisor_id?.first_name}{" "}
                      {rating.advisor_id?.last_name}
                    </h4>
                    <p className="text-sm text-gray-500">
                      {formatDate(rating.created_at)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <StarRating
                    initialRating={rating.stars}
                    size="sm"
                    interactive={false}
                  />
                  {rating.moderation_status === 'approved' && (
                    <span className="px-3 py-1 bg-green-100 text-green-800 text-xs rounded-full">
                      Approved
                    </span>
                  )}
                  {rating.moderation_status === 'rejected' && (
                    <span className="px-3 py-1 bg-red-100 text-red-800 text-xs rounded-full">
                      Rejected
                    </span>
                  )}
                  {rating.moderation_status !== 'approved' && rating.moderation_status !== 'rejected' && (
                    <span className="px-3 py-1 bg-yellow-100 text-yellow-800 text-xs rounded-full">
                      Pending Review
                    </span>
                  )}
                </div>
              </div>

              <p className="text-gray-700 leading-relaxed">{stripGoogleTranslation(rating.message)}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

