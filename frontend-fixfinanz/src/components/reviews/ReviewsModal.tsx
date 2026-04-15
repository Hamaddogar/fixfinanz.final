"use client";

import React, { useState } from "react";
import { FaStar } from "react-icons/fa";
import { User, X } from "lucide-react";
import { RatingResponse } from "@/hooks/reviewApi";
import { stripGoogleTranslation } from "@/lib/utils";

interface DisplayStarRatingProps {
  rating: number;
  size?: "sm" | "md" | "lg";
}

const DisplayStarRating = ({ rating, size = "md" }: DisplayStarRatingProps) => {
  const starSize = { sm: "w-4 h-4", md: "w-5 h-5", lg: "w-8 h-8" }[size];
  return (
    <div className="flex">
      {[1, 2, 3, 4, 5].map((star) => (
        <FaStar
          key={star}
          className={`${starSize} ${star <= rating ? "text-yellow-400" : "text-gray-300"}`}
        />
      ))}
    </div>
  );
};

interface ReviewsModalProps {
  ratings: RatingResponse[];
  totalReviews: number;
  userExistingRatingId?: string;
  onClose: () => void;
}

const ReviewsModal: React.FC<ReviewsModalProps> = ({
  ratings,
  totalReviews,
  userExistingRatingId,
  onClose,
}) => {
  const [visibleCount, setVisibleCount] = useState<number>(3);
  const [starFilter, setStarFilter] = useState<number | null>(null);

  const filtered = starFilter ? ratings.filter((r) => r.stars === starFilter) : ratings;
  const visible = filtered.slice(0, visibleCount);

  const handleFilterChange = (star: number | null) => {
    setStarFilter((prev) => (prev === star ? null : star));
    setVisibleCount(3);
  };

  return (
    <div
      className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl w-full max-w-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 flex-shrink-0">
          <h2 className="text-secondary font-roboto font-bold text-xl">
            Alle Bewertungen ({totalReviews})
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors rounded-full p-1"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Star filter pills */}
        <div className="flex items-center gap-2 px-6 py-3 border-b border-gray-100 flex-shrink-0 flex-wrap">
          <button
            onClick={() => { setStarFilter(null); setVisibleCount(3); }}
            className={`text-xs px-3 py-1.5 rounded-full font-semibold transition-colors ${
              starFilter === null
                ? "bg-[#002D51] text-white"
                : "bg-gray-100 text-[#647082] hover:bg-gray-200"
            }`}
          >
            Alle
          </button>
          {[5, 4, 3, 2, 1].map((star) => (
            <button
              key={star}
              onClick={() => handleFilterChange(star)}
              className={`flex items-center gap-1 text-xs px-3 py-1.5 rounded-full font-semibold transition-colors ${
                starFilter === star
                  ? "bg-yellow-400 text-white"
                  : "bg-gray-100 text-[#647082] hover:bg-gray-200"
              }`}
            >
              {star} <FaStar className="w-3 h-3" />
            </button>
          ))}
        </div>

        {/* Scrollable list */}
        <div className="h-[560px] overflow-y-auto px-6 py-4 space-y-4">
          {visible.length === 0 ? (
            <p className="text-center text-[#647082] font-roboto py-8">
              Keine Bewertungen für diese Auswahl
            </p>
          ) : (
            visible.map((rating, index) => (
              <div
                key={rating.id}
                data-first-review={index === 0 ? "true" : "false"}
                className="bg-[#F3F3F3] rounded-lg p-6 flex items-start justify-between xsm:flex-col"
              >
                <div className="space-y-3">
                  <div className="flex items-center gap-4">
                    {rating.rating_user?.avatar_url ? (
                      <img
                        src={rating.rating_user.avatar_url}
                        alt={rating.rating_user?.first_name || "User"}
                        className="w-[50px] h-[50px] rounded-full object-cover"
                      />
                    ) : (
                      <div className="w-[50px] h-[50px] rounded-full bg-gray-200 flex items-center justify-center">
                        <User className="w-6 h-6 text-gray-500" />
                      </div>
                    )}
                    <div>
                      <p className="font-roboto font-semibold text-secondary flex flex-wrap items-center gap-2">
                        <span>
                          {rating.rating_user?.first_name}{" "}
                          {rating.rating_user?.last_name}
                        </span>
                        {userExistingRatingId && rating.id === userExistingRatingId && (
                          <span className="text-blue-600 text-sm font-normal">
                            (Deine Bewertung)
                          </span>
                        )}
                      </p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <p className="font-roboto text-[#647082] text-sm">
                          {new Date(rating.created_at).toLocaleDateString()}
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
                  <p className="font-roboto text-[#647082]">{stripGoogleTranslation(rating.message)}</p>
                </div>
                <div>
                  <DisplayStarRating rating={rating.stars} size="md" />
                </div>
              </div>
            ))
          )}
          {visibleCount < filtered.length && (
            <button
              onClick={() => setVisibleCount((prev) => prev + 5)}
              className="w-full py-3 rounded-lg border border-gray-300 text-[#647082] font-roboto font-semibold text-sm hover:border-[#1477BC] hover:text-[#1477BC] transition-colors"
            >
              Mehr laden
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default ReviewsModal;
