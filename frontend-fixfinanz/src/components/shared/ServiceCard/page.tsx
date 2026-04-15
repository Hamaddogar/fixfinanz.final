"use client";
import React, { useMemo, useState } from "react";

interface InsuranceCardProps {
  image: string;
  title: string;
  advisorCount?: number;
}

const getInitials = (title: string): string => {
  const parts = title
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  const initials = parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

  return initials || "?";
};

const InsuranceCard: React.FC<InsuranceCardProps> = ({ image, title, advisorCount = 0 }) => {
  const [imgFailed, setImgFailed] = useState(false);

  const initials = useMemo(() => getInitials(title), [title]);
  const hasImage = Boolean(image) && !imgFailed;

  const handleSubmit = () => {
    window.location.href = `/finanzberater?category=${encodeURIComponent(title)}`;
  };

  return (
    <div className="bg-[#002B4E] rounded-2xl group cursor-pointer shadow-lg overflow-hidden w-full transform transition-all duration-300 hover:-translate-y-3 hover:shadow-xl">
      {/* Icon/Image Section */}
      <div className="relative flex justify-center items-center bg-[#002B4E] pt-6 pb-8">
        <div className="w-40 h-40 rounded-full overflow-hidden flex items-center justify-center shadow-none group-hover:shadow-[0_0_28px_8px_rgba(255,255,255,0.4)] transition-shadow duration-300">
          {hasImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={image}
              alt={title}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
              onError={() => setImgFailed(true)}
            />
          ) : (
            <div className="w-full h-full rounded-full bg-[#eaf7fc] flex items-center justify-center border border-[#d7eef8]">
              <span className="text-[#1477BC] font-roboto font-bold text-3xl select-none">
                {initials}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Content Section */}
      <div className="p-6">
        {/* Title */}
        <h2 className="text-xl capitalize font-bold text-white group-hover:text-[#8CD3FF] font-roboto mb-4 text-center duration-300 min-h-[56px] flex items-center justify-center">
          {title}
        </h2>

        {/* Advisor Count */}
        <div className="flex items-center justify-center mb-4">
          <div className="inline-flex items-center gap-2 bg-[#eaf7fc] px-4 py-2 rounded-full">
            <div className="flex items-center justify-center">
              <span className="font-roboto font-bold text-sm text-[#002D51]">{advisorCount}</span>
            </div>
            <span className="text-[#002D51] font-roboto font-semibold text-sm">
              {advisorCount === 1 ? 'Experte verfügbar' : 'Experten verfügbar'}
            </span>
          </div>
        </div>

        {/* Button */}
        <button
          onClick={handleSubmit}
          className="w-full bg-orange-500 hover:bg-orange-600 text-white font-semibold text-base px-6 py-3 rounded-lg font-roboto transition-all duration-300 border-none shadow-none hover:shadow-[0_0_24px_6px_rgba(255,255,255,0.35)]"
        >
          Berater finden
        </button>
      </div>
    </div>
  );
};

export default InsuranceCard;
