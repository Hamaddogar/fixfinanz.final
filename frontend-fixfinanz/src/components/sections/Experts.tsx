"use client";

import React, { useEffect, useState } from "react";
import AOS from "aos";
import { useSelector } from "react-redux";
import { useRouter } from "next/navigation";

import { RootState } from "@/redux/store";
import { generateAdvisorSlug } from "@/utils/slugUtils";
import ratingsApi from "@/hooks/reviewApi";

type CombinedStats = { total: number; avg: number };

// shadcn
import { Button } from "@/components/ui/button";

// shared shadcn profile card
import ProfileCard from "@/components/shared/ProfileCard";

const Experts: React.FC = () => {
  const publicAdvisors = useSelector(
    (state: RootState) => state.advisors.publicAdvisors
  );
  const router = useRouter();
  const [combinedStats, setCombinedStats] = useState<Record<string, CombinedStats>>({});

  useEffect(() => {
    AOS.init({
      duration: 1000,
      once: true,
      offset: 100,
    });
  }, []);

  useEffect(() => {
    const top4 = (publicAdvisors || []).slice(0, 4);
    if (top4.length === 0) return;

    Promise.all(
      top4.map(async (expert) => {
        try {
          const res = await ratingsApi.getAdvisorRatings(expert.user_id, 1, 1000);
          let ratings: any[] = [];
          let total = 0;
          if (res?.reviews && Array.isArray(res.reviews)) {
            ratings = res.reviews;
            total = res.total_reviews ?? res.reviews.length;
          } else if (res?.ratings && Array.isArray(res.ratings)) {
            ratings = res.ratings;
            total = res.total_reviews ?? res.ratings.length;
          } else if (Array.isArray(res)) {
            ratings = res;
            total = res.length;
          }
          const avg =
            ratings.length > 0
              ? ratings.reduce((s: number, r: any) => s + (r.stars || 0), 0) / ratings.length
              : 0;
          return { userId: expert.user_id, total, avg };
        } catch {
          return { userId: expert.user_id, total: expert.total_reviews, avg: expert.average_rating };
        }
      })
    ).then((results) => {
      const map: Record<string, CombinedStats> = {};
      results.forEach(({ userId, total, avg }) => { map[userId] = { total, avg }; });
      setCombinedStats(map);
    });
  }, [publicAdvisors]);

  const handleSubmit = () => {
    router.push("/finanzberater");
  };

  const handleCardClick = (
    id: string,
    userId: string,
    firstName: string,
    lastName: string
  ) => {
    const expert = (publicAdvisors|| []).find((e) => e.user_id === userId);
    const slug = generateAdvisorSlug(
      expert?.username,
      firstName,
      lastName,
      userId
    );
    router.push(`/finanzberater/${slug}`);
  };

  return (
    <>
      <div className="flex flex-col items-center justify-center w-full">
        

        <h1 className="text-secondary text-[#0E2A4B] font-bold mt-16 text-center text-[36px] xsm:mb-4 xsm:mt-8 mb-16">
          Unsere Top Finanzberater
        </h1>
      </div>

      <div className="max-w-[1330px] mx-auto grid grid-cols-4 sm:grid-cols-2 expert-layout gap-6 px-[10px] sm:px-[20px] xsm:px-[20px] w-full xsm:flex xsm:flex-col xsm:items-center xsm:justify-center">
        {(publicAdvisors || []).slice(0, 4).map((expert) => (
          <ProfileCard
            key={expert.id}
            image={expert.avatar_url || "/default-avatar.jpg"}
            title={expert.service_title || "Financial Advisor"}
            categoryName={expert.categories?.name}
            address={expert.address}
            name={`${expert.first_name} ${expert.last_name}`}
            total_reviews={combinedStats[expert.user_id]?.total ?? expert.total_reviews}
            id={expert.id}
            userId={expert.user_id}
            average_rating={combinedStats[expert.user_id]?.avg ?? expert.average_rating}
            onCardClick={handleCardClick}
          />
        ))}
      </div>

      <div className="flex justify-center">
        <Button
          variant="outline"
          className="mt-10 mb-16 border-[#0E2A4B] text-[#0E2A4B] hover:bg-[#0E2A4B] hover:text-white transition-colors duration-300"
          onClick={handleSubmit}
        >
          Alle Finanzberater anzeigen
        </Button>
      </div>

      
    </>
  );
};

export default Experts;
