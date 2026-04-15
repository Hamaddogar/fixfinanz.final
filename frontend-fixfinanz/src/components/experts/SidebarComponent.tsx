"use client";

import React, { useEffect, useMemo, useState } from "react";
import { FaSearch } from "react-icons/fa";
import { useDispatch, useSelector } from "react-redux";

import StarRating from "@/components/shared/StarRating";
import { fetchCategories } from "@/redux/slices/categoriesSlice";
import { AppDispatch, RootState } from "@/redux/store";

// shadcn
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

interface FilterState {
  selectedRatings: number[];
  selectedCategories: string[];
  searchTerm: string;
  location: string;
}

interface SidebarProps {
  onFilterChange: (newFilters: Partial<FilterState>) => void;
  filters: FilterState;
  allowedCategoryNames?: string[] | null;
}

interface RatingFilterItem {
  id: number;
  rating: number;
  selected: boolean;
}

export function SidebarComponent({
  onFilterChange,
  filters,
  allowedCategoryNames = null,
}: SidebarProps) {
  const dispatch = useDispatch<AppDispatch>();
  const categories = useSelector(
    (state: RootState) => state.categories.categories
  );
  const publicAdvisors = useSelector(
    (state: RootState) => state.advisors.publicAdvisors
  );
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
    dispatch(fetchCategories());
  }, [dispatch]);

  const advisorCountByCategory = useMemo(() => {
    const counts: { [key: string]: number } = {};
    if (Array.isArray(publicAdvisors)) {
      publicAdvisors.forEach((advisor) => {
        const categoryName = advisor.categories?.name;
        if (categoryName) {
          counts[categoryName] = (counts[categoryName] || 0) + 1;
        }
      });
    }
    return counts;
  }, [publicAdvisors]);

  const safeFilters = {
    selectedRatings: filters?.selectedRatings || [],
    selectedCategories: filters?.selectedCategories || [],
    searchTerm: filters?.searchTerm || "",
    location: filters?.location || "",
  };

  const visibleCategories = useMemo(() => {
    if (!Array.isArray(categories)) return [];
    if (!allowedCategoryNames) return categories;
    return categories.filter((c) => allowedCategoryNames.includes(c.name));
  }, [categories, allowedCategoryNames]);

  const handleRatingChange = (newRating: number) => {
    const currentRating = safeFilters.selectedRatings[0] || 0;
    const effectiveRating = newRating === currentRating ? 0 : newRating;
    const value = effectiveRating > 0 ? [effectiveRating] : [];
    onFilterChange({ selectedRatings: value });
  };

  const handleSearchChange = (searchTerm: string) => {
    onFilterChange({ searchTerm });
  };

  const handleLocationChange = (location: string) => {
    onFilterChange({ location });
  };



  if (!isMounted) {
    return (
      <Card className="w-full py-4 px-6 shadow rounded-2xl">
        <div className="h-10 bg-gray-100 rounded animate-pulse" />
      </Card>
    );
  }

  return (
    <Card className="w-full py-4 px-6 shadow rounded-2xl">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="w-full lg:w-[70%]">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {/* Search */}
            <div className="flex flex-col gap-1">
              <span className="text-sm font-roboto font-semibold text-secondary">
                Finanzberater finden
              </span>
              <div className="relative">
                <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Namen eingeben ..."
                  value={safeFilters.searchTerm}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  className="w-full pl-10 bg-[#FFF0F3]"
                />
              </div>
            </div>

            {/* Location */}
            <div className="flex flex-col gap-1">
              <span className="text-sm font-roboto font-semibold text-secondary">
                Standort
              </span>
              <Input
                placeholder="Standort eingeben ..."
                value={safeFilters.location}
                onChange={(e) => handleLocationChange(e.target.value)}
                className="w-full"
              />
            </div>

            {/* Ratings */}
            <div className="flex flex-col gap-1">
              <span className="text-sm font-roboto font-semibold text-secondary">
                Nach Bewertung sortieren
              </span>
              <div className="flex h-10 items-center gap-2">
                <StarRating
                  initialRating={safeFilters.selectedRatings[0] || 0}
                  onChange={handleRatingChange}
                  size="md"
                />
              </div>
            </div>

            {/* Categories */}
            <div className="flex flex-col gap-1">
              <span className="text-sm font-roboto font-semibold text-secondary">
                Finanzthema
              </span>
              <select
                className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-roboto text-secondary focus:outline-none focus:ring-2 focus:ring-[#002D51]"
                value={safeFilters.selectedCategories[0] || ""}
                onChange={(e) => {
                  const value = e.target.value;
                  onFilterChange({
                    selectedCategories: value ? [value] : [],
                  });
                }}
              >
                <option value="">Finanzthema wählen</option>
                {visibleCategories.map((category) => {
                  const count = advisorCountByCategory[category.name] || 0;
                  return (
                    <option key={category.id} value={category.name}>
                      {category.name}
                      {count ? ` (${count})` : ""}
                    </option>
                  );
                })}
              </select>
            </div>
          </div>

         
        </div>

        <div className="hidden lg:block lg:w-[30%]" />
      </div>
    </Card>
  );
}
