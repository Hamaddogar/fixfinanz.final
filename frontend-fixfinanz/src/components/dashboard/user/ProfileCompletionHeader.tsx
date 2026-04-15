"use client";

import Link from "next/link";
import React from "react";
import { TbEdit } from "react-icons/tb";
import { FaUpload } from "react-icons/fa";

import { Button } from "@/components/ui/button";

export type ProfileCompletionHeaderProps = {
  fullName: string;
  completionPercent: number; // 0..100
};

const clampPercent = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

const ProfileCompletionHeader: React.FC<ProfileCompletionHeaderProps> = ({
  fullName,
  completionPercent,
}) => {
  const pct = clampPercent(completionPercent);

  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-[0_4px_6px_rgba(0,0,0,0.1)] p-5">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0">
          <p className="text-sm text-gray-500 font-roboto">Willkommen zurück</p>
          <h1 className="text-xl md:text-2xl font-semibold text-secondary font-roboto truncate">
            {fullName || "Dashboard"}
          </h1>

          <div className="mt-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-gray-700 font-roboto">
                Profil vervollständigt zu
              </p>
              <p className="text-sm font-semibold text-gray-700 font-roboto">
                {pct}%
              </p>
            </div>
            <div className="mt-2 h-2.5 w-full rounded-full bg-gray-100 overflow-hidden">
              <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5 shrink-0">
          <Button asChild className="gap-2" >
            <Link href="/contract/create">
              <FaUpload size={13} />
              Vertrag hochladen
            </Link>
          </Button>
          <Button asChild variant="outline" className="gap-2">
            <Link href="/my-profile">
              <TbEdit size={16} />
              Profil bearbeiten
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
};

export default ProfileCompletionHeader;
