"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type Props = {
  title: string;
  href: string;
  image?: string;
  advisorCount?: number;
  className?: string;
};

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

export default function CategoryCard({
  title,
  href,
  image,
  advisorCount = 0,
  className,
}: Props) {
  const [imgFailed, setImgFailed] = useState(false);

  const initials = useMemo(() => getInitials(title), [title]);
  const hasImage = Boolean(image) && !imgFailed;

  const availabilityText =
    advisorCount === 0
      ? "No experts currently available"
      : advisorCount === 1
        ? "1 expert available"
        : `${advisorCount} experts available`;

  return (
    <Link href={href} className={cn("group block h-full", className)}>
      <Card className="relative h-full min-h-[240px] overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-[#1879BD]/25 hover:shadow-xl">
        <div className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100 bg-[radial-gradient(900px_circle_at_50%_0%,rgba(24,121,189,0.10),transparent_55%)]" />

        <CardContent className="relative px-7 pt-8 pb-7 sm:px-8 sm:pt-9 sm:pb-8">
          <div className="flex h-full flex-col items-center justify-center text-center">
            {/* Icon */}
            <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-[#eaf7fc] via-white to-white ring-1 ring-[#1879BD]/12 transition-all duration-300 group-hover:ring-[#1879BD]/25 sm:h-24 sm:w-24">
              {hasImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={image}
                  alt={title}
                  className="h-full w-full object-contain p-2 sm:p-3"
                  onError={() => setImgFailed(true)}
                />
              ) : (
                <span className="select-none font-roboto text-2xl font-extrabold text-[#1477BC] sm:text-3xl">
                  {initials}
                </span>
              )}
            </div>

            {/* Title */}
            <h3 className="mt-4 text-balance font-roboto text-lg font-extrabold leading-snug tracking-tight text-[#0E2A4B] sm:text-xl">
              {title}
            </h3>

            {/* Availability */}
            <Badge
              variant="secondary"
              className="mt-3 border-0 bg-gradient-to-r from-[#0E2A4B] to-[#1879BD] px-4 py-1.5 text-sm font-semibold text-white shadow-sm hover:from-[#0B2340] hover:to-[#156AA4]"
            >
              {availabilityText}
            </Badge>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
