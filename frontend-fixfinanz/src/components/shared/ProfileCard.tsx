"use client";

import React, { useMemo, useState } from "react";
import {
  FaMapMarkerAlt,
  FaStar,
  FaStarHalfAlt,
} from "react-icons/fa";
import { FiArrowRight } from "react-icons/fi";

import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

type Address =
  | {
      postal_code: string | null;
      city: string | null;
      state: string | null;
      country: string | null;
      full_address: string | null;
    }
  | null
  | undefined;

type Props = {
  image: string;
  name: string;
  title: string;
  address?: Address;
  total_reviews: number;
  id: string;
  userId: string;
  average_rating: number;
  categoryName?: string;
  onCardClick: (
    id: string,
    userId: string,
    firstName: string,
    lastName: string
  ) => void;
};

function DisplayStarRating({
  rating,
  empty = false,
}: {
  rating: number;
  empty?: boolean;
}) {
  const roundedRating = Math.round((Number.isFinite(rating) ? rating : 0) * 2) / 2;
  const fullStars = Math.floor(roundedRating);
  const hasHalf = roundedRating - fullStars === 0.5;

  return (
    <div className="flex items-center justify-center gap-1">
      {Array.from({ length: 5 }).map((_, index) => {
        const starIndex = index + 1;

        if (empty) {
          return <FaStar key={starIndex} className="h-5 w-5 text-gray-300" />;
        }

        if (starIndex <= fullStars) {
          return <FaStar key={starIndex} className="h-5 w-5 text-yellow-400" />;
        }

        if (hasHalf && starIndex === fullStars + 1) {
          return (
            <FaStarHalfAlt
              key={starIndex}
              className="h-5 w-5 text-yellow-400"
            />
          );
        }

        return <FaStar key={starIndex} className="h-5 w-5 text-gray-300" />;
      })}
    </div>
  );
}

const clamp2 =
  "overflow-hidden [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:2]";

export default function ProfileCard(props: Props) {
  const {
    image,
    name,
    title,
    address,
    total_reviews,
    id,
    userId,
    average_rating,
    categoryName,
    onCardClick,
  } = props;

  const [imageError, setImageError] = useState(false);

  const hasValidImage = useMemo(() => {
    return (
      image &&
      image.trim() !== "" &&
      image !== "Profile Picture" &&
      !imageError
    );
  }, [image, imageError]);

  const handleClick = () => {
    const nameParts = name.split(" ");
    const firstName = nameParts[0] || "";
    const lastName = nameParts.slice(1).join(" ") || "";
    onCardClick(id, userId, firstName, lastName);
  };

  const formatAddress = () => {
    if (!address) return "Standort nicht angegeben";
    const parts: string[] = [];
    if (address.city) parts.push(address.city);
    if (address.postal_code) parts.push(address.postal_code);
    return parts.length > 0 ? parts.join(" - ") : "Standort nicht angegeben";
  };

  const categoryText = (categoryName || title || "Finanzexperte").trim();

  const hasRating = total_reviews > 0 && average_rating > 0;
  const reviewLabel = total_reviews === 1 ? "Bewertung" : "Bewertungen";

  return (
    <Card
      onClick={handleClick}
      className="group h-full w-full cursor-pointer overflow-hidden rounded-2xl bg-white shadow-lg transition-all duration-300 hover:-translate-y-3 hover:shadow-xl"
    >
      <CardContent className="flex h-full flex-col p-0">
        {/* Image */}
        <div className="px-6 pt-6">
          <div className="h-48 w-full overflow-hidden rounded-t-2xl shadow-lg">
            <img
              src={hasValidImage ? image : "/images/agent-2.jpg"}
              alt="Profile"
              className="h-full w-full object-cover object-top"

              onError={() => setImageError(true)}
            />
          </div>
        </div>

        <div className="flex flex-1 flex-col px-6 pb-6 pt-5 text-center">
          {/* Name */}
          <h2
            className={`mx-auto mb-2 max-w-[280px] font-roboto text-xl font-bold leading-[24px] text-[#0E2A4B] ${clamp2}`}
          >
            {name}
          </h2>

          {/* Category */}
          <div className="mx-auto mb-4 max-w-[280px]">
            <p className={`text-sm font-medium text-[#919191] ${clamp2}`}>
              {categoryText}
            </p>
          </div>

          {/* Location */}
          <div className="mx-auto mb-5 flex max-w-[280px] items-baseline justify-center gap-2">
            <FaMapMarkerAlt className="text-[#0E2A4B]" size={18} />
            <span className={`text-sm text-[#647082] ${clamp2}`}>
              {formatAddress()}
            </span>
          </div>

          {/* Reviews */}
          <div className="mx-auto mb-6 w-full border-b border-gray-100 pb-5">
            <div className="flex flex-wrap items-center justify-center gap-2">
              {hasRating ? (
                <DisplayStarRating rating={average_rating} />
              ) : (
                <DisplayStarRating rating={0} empty />
              )}

              <span className="text-sm text-[#647082]">
                ({total_reviews}) {reviewLabel}
              </span>
            </div>
          </div>

          {/* CTA */}
          <div className="mt-auto">
            <Button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleClick();
              }}
              className="mx-auto flex w-full items-center justify-center gap-2 bg-[#04477e] py-6 text-base font-semibold hover:bg-[#003D71]"
            >
              Profil ansehen
              <FiArrowRight className="h-5 w-5" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
