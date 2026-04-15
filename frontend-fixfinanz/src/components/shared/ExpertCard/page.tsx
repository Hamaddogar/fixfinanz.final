"use client";

import React, { useMemo, useState } from "react";
import {
  FaMapMarkerAlt,
  FaStar,
  FaStarHalfAlt,
  FaRegStar,
  FaCheckCircle,
  FaExchangeAlt,
} from "react-icons/fa";

// shadcn
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export interface ProfileCardProps {
  image: string;
  name: string;
  title: string;
  address?: {
    postal_code: string | null;
    city: string | null;
    state: string | null;
    country: string | null;
    full_address: string | null;
  } | null;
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

  // marketplace context
  isCurrentAdvisor?: boolean;
  showTransferButton?: boolean;
  onTransferClick?: () => void;
  transferLabel?: string;
  transferLoading?: boolean;
  isHighlighted?: boolean;
}

function DisplayStarRating({ rating }: { rating: number }) {
  const roundedRating = Math.round((Number.isFinite(rating) ? rating : 0) * 2) / 2;
  const fullStars = Math.floor(roundedRating);
  const hasHalf = roundedRating - fullStars === 0.5;

  return (
    <div className="flex gap-1">
      {Array.from({ length: 5 }).map((_, index) => {
        const starIndex = index + 1;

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

        return <FaRegStar key={starIndex} className="h-5 w-5 text-gray-300" />;
      })}
    </div>
  );
}

export default function ProfileCard({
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
  isCurrentAdvisor,
  showTransferButton,
  onTransferClick,
  transferLabel,
  transferLoading,
  isHighlighted = false,
}: ProfileCardProps) {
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

  const badgeText = categoryName || title || "Finanzexperte";

  return (
    <Card
      onClick={handleClick}
      className={`group h-full w-full max-w-[400px] cursor-pointer overflow-hidden rounded-2xl bg-white shadow-lg transition-all duration-300 hover:-translate-y-3 hover:shadow-xl ${
        isHighlighted ? "ring-2 ring-[#ED4C5C]" : ""
      }`}
    >
      <CardContent className="flex h-full flex-col p-0">
        {/* Profile Image — fixed height */}
        <div className="relative flex items-center justify-center bg-white pt-6 pb-3">
          <div className="h-40 w-40 overflow-hidden rounded-full shadow-lg">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={hasValidImage ? image : "/images/agent-2.jpg"}
              alt="Profile Picture"
              className="h-full w-full object-cover"
              onError={() => setImageError(true)}
            />
          </div>
        </div>

        {/* Content */}
        <div className="flex flex-1 flex-col px-5 pb-5 pt-4">

          {/* Name — fixed 2-line height, overflow hidden */}
          <div className="mb-1.5 h-[52px] overflow-hidden">
            <h2 className="line-clamp-2 font-roboto text-xl font-bold leading-tight text-secondary transition-colors duration-300 group-hover:text-[#1477BC]">
              {name}
            </h2>
          </div>

          {/* Category badge — fixed 1-line height */}
          <div className="mb-3 h-[34px] overflow-hidden">
            <Badge className="inline-flex max-w-full items-center rounded-full bg-[#E8F3FF] px-4 py-2 text-sm font-semibold text-[#002D51] hover:bg-[#E8F3FF]">
              <span className="block max-w-[260px] truncate">
                {badgeText}
              </span>
            </Badge>
          </div>

          {/* Address — up to 2 lines, full text on hover */}
          <div className="mb-3 flex min-h-[24px] items-start gap-2">
            <FaMapMarkerAlt className="mt-0.5 flex-shrink-0 text-[#647082]" size={20} />
            <span
              className="min-w-0 flex-1 line-clamp-2 break-words font-roboto text-sm leading-tight text-[#647082]"
              title={formatAddress()}
            >
              {formatAddress()}
            </span>
          </div>

          {/* Rating area — fixed height */}
          <div className="mb-3 border-b border-gray-100 pb-3">
            <div className="flex h-[28px] items-center justify-center">
              {total_reviews > 0 && average_rating > 0 ? (
                <>
                  <DisplayStarRating rating={average_rating} />
                  <b className="px-2">{average_rating.toFixed(1)}</b>
                </>
              ) : (
                <p className="font-roboto text-sm italic text-[#647082]">
                  Noch keine Bewertungen
                </p>
              )}
            </div>
          </div>

          {/* Transfer / current advisor row — ALWAYS rendered, fixed height */}
          <div className="mb-3 flex h-[30px] items-center justify-between gap-2">
            {isCurrentAdvisor ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700">
                <FaCheckCircle className="h-3 w-3" />
                <span>Ihr aktueller Berater</span>
              </span>
            ) : (
              /* invisible spacer so height is preserved even when neither badge shows */
              <span className="invisible inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px]">
                &nbsp;
              </span>
            )}

            {showTransferButton && (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  if (!transferLoading && onTransferClick) onTransferClick();
                }}
                disabled={transferLoading}
                className="ml-auto h-7 rounded-full px-3 text-[11px] font-semibold"
              >
                <FaExchangeAlt className="mr-2 h-3 w-3" />
                {transferLoading
                  ? "Wechsel wird durchgeführt..."
                  : transferLabel || "Wechseln zu"}
              </Button>
            )}
          </div>

          {/* CTA button pinned to bottom */}
          <div className="mt-auto">
            <Button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleClick();
              }}
              className="w-full bg-[#002D51] py-6 text-base font-roboto font-semibold hover:bg-[#003D71]"
            >
              Profil ansehen
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}