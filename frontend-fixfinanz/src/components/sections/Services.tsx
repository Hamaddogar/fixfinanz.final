"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { useSelector } from "react-redux";

import InsuranceCard from "@/components/shared/ServiceCard/page";
import { RootState } from "@/redux/store";
import { getAllowedCategoryNames } from "@/utils/professionalGroups";

const Services: React.FC = () => {
  const { categories, isLoading } = useSelector(
    (state: RootState) => state.categories,
  );
  const publicAdvisors = useSelector(
    (state: RootState) => state.advisors.publicAdvisors,
  );
  const advisorsLoading = useSelector(
    (state: RootState) => state.advisors.isLoading,
  );

  const authUser = useSelector((state: RootState) => state.auth.user);

  // Calculate advisor count per category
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

  const allowedCategoryNames = useMemo(
    () =>
      getAllowedCategoryNames({
        role: authUser?.role ?? null,
        professionalGroup: null,
      }),
    [authUser?.role],
  );

  const visibleCategories = useMemo(() => {
    if (!Array.isArray(categories)) return [];
    if (!allowedCategoryNames) return categories;
    return categories.filter((c) => allowedCategoryNames.includes(c.name));
  }, [categories, allowedCategoryNames]);

  const isBusy = isLoading || advisorsLoading;

  return (
    <section className="w-full bg-[#eaf7fc]">
      <div className="mx-auto max-w-[1330px] px-[20px] pt-16 pb-36">
        <div className="text-center mb-10">
          <h2 className="text-4xl font-bold text-blue-900 mb-3">
            Finanzthemen
          </h2>
          <p className="text-lg text-blue-900/80">
            Wähle dein Finanzthema und finde den passenden Finanzberater für deine Bedürfnisse.
          </p>
        </div>

        <div className="grid grid-cols-3 xsm:grid-cols-1 gap-6">
          {isLoading ? (
            Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="bg-[#002B4E] rounded-2xl overflow-hidden w-full shadow-lg">
                {/* Image skeleton */}
                <div className="flex justify-center items-center bg-[#002B4E] pt-6 pb-8">
                  <div className="w-40 h-40 rounded-full bg-[#003a68] animate-pulse" />
                </div>
                {/* Content skeleton */}
                <div className="p-6 flex flex-col items-center gap-4">
                  <div className="h-6 w-3/4 rounded-md bg-[#003a68] animate-pulse" />
                  <div className="h-4 w-1/2 rounded-md bg-[#003a68] animate-pulse" />
                  <div className="h-10 w-full rounded-lg bg-[#003a68] animate-pulse mt-2" />
                </div>
              </div>
            ))
          ) : (
            visibleCategories.slice(0, 6).map((category) => (
              <Link
                href={`/finanzberater?category=${encodeURIComponent(category.name)}`}
                key={category.id}
              >
                <InsuranceCard
                  image={
                    typeof category.image === "string"
                      ? category.image
                      : "/placeholder.jpg"
                  }
                  title={category.name}
                  advisorCount={advisorCountByCategory[category.name] || 0}
                />
              </Link>
            ))
          )}
        </div>
      </div>
    </section>
  );
};

export default Services;
