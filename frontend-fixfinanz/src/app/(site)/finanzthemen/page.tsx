"use client"
import React, { useEffect, useMemo } from "react";
import InsuranceCard from "@/components/shared/ServiceCard/page";
import Link from "next/link";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "@/redux/store";
import { fetchCategories } from "@/redux/slices/categoriesSlice";
import { fetchPublicAdvisors } from "@/redux/slices/advisorsSlice";
import { fetchCustomersProfileData } from "@/redux/slices/customersSlice";
import { getAllowedCategoryNames } from "@/utils/professionalGroups";

const ServicesPage: React.FC = () => {
  const dispatch = useDispatch<AppDispatch>();
  const { categories, isLoading } = useSelector(
    (state: RootState) => state.categories
  );
  const publicAdvisors = useSelector(
    (state: RootState) => state.advisors.publicAdvisors
  );

  const authUser = useSelector((state: RootState) => state.auth.user);
  const customerProfile = useSelector(
    (state: RootState) => state.customers.customerProfileData,
  );

  useEffect(() => {
    dispatch(fetchCategories());
    dispatch(fetchPublicAdvisors({ page: 1, limit: 100 }));
  }, [dispatch]);

  useEffect(() => {
    if (!authUser?.id) return;
    if (customerProfile && customerProfile.user_id === authUser.id) return;
    dispatch(fetchCustomersProfileData({ id: authUser.id }));
  }, [dispatch, authUser?.id, customerProfile?.user_id]);

  // Calculate advisor count per category
  const advisorCountByCategory = useMemo(() => {
    const counts: { [key: string]: number } = {};
    if (Array.isArray(publicAdvisors)) {
      publicAdvisors.forEach((advisor) => {
        // Use the category name from the advisor's categories object
        // This will be the actual category name if assigned, or 'Financial Advisor' as fallback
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
        professionalGroup: (customerProfile as any)?.professional_group ?? null,
      }),
    [authUser?.role, customerProfile],
  );

  const visibleCategories = useMemo(() => {
    if (!Array.isArray(categories)) return [];
    if (!allowedCategoryNames) return categories;
    return categories.filter((c) => allowedCategoryNames.includes(c.name));
  }, [categories, allowedCategoryNames]);

  return (
    <div className="min-h-screen bg-[#eaf7fc]">
      <div className="py-52 px-[20px] max-w-[1330px] mx-auto">
        {/* Added German text section */}
        <div className="text-center mb-16">
          <h1 className="text-6xl font-bold text-blue-900 mb-6">
            Finde Finanzberater für<br />dein Finanzthema
          </h1>
          <p className="text-2xl text-blue-900">
            Wähle einfach einen Bereich aus,<br />um passende Finanzberater zu finden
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
            visibleCategories.map((category) => (
              <Link href={`/finanzberater?category=${encodeURIComponent(category.name)}`} key={category.id}>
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
    </div>
  );
};

export default ServicesPage;