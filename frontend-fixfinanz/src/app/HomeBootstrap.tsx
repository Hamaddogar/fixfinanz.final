"use client";

import { useEffect, useRef } from "react";
import { useDispatch, useSelector } from "react-redux";

import { fetchCategories } from "@/redux/slices/categoriesSlice";
import { fetchPublicAdvisors, fetchPublicAdvisorsCount } from "@/redux/slices/advisorsSlice";
import { AppDispatch, RootState } from "@/redux/store";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export default function HomeBootstrap() {
  const dispatch = useDispatch<AppDispatch>();
  const hasBootstrappedRef = useRef(false);

  const categoriesLoaded = useSelector(
    (state: RootState) => (state.categories.categories?.length ?? 0) > 0,
  );

  const advisorsLoaded = useSelector((state: RootState) => {
    // The homepage uses the advisor list for avatars + search suggestions.
    const listLen = state.advisors.publicAdvisors?.length ?? 0;
    return listLen > 0;
  });

  useEffect(() => {
    if (hasBootstrappedRef.current) return;
    hasBootstrappedRef.current = true;

    if (!categoriesLoaded) {
      dispatch(fetchCategories());
    }

    // Always try to fetch the count (small endpoint) to keep the hero number reliable.
    (async () => {
      const maxRetries = 3;
      for (let attempt = 0; attempt < maxRetries; attempt++) {
        try {
          await dispatch(fetchPublicAdvisorsCount()).unwrap();
          break;
        } catch {
          if (attempt === maxRetries - 1) break;
          await sleep(400 * (attempt + 1));
        }
      }
    })();

    if (!advisorsLoaded) {
      (async () => {
        // Retry a few times in case of intermittent network/API issues.
        const maxRetries = 3;
        for (let attempt = 0; attempt < maxRetries; attempt++) {
          try {
            await dispatch(fetchPublicAdvisors({ page: 1, limit: 100 })).unwrap();
            break;
          } catch {
            if (attempt === maxRetries - 1) break;
            await sleep(600 * (attempt + 1));
          }
        }
      })();
    }
  }, [dispatch, categoriesLoaded, advisorsLoaded]);

  return null;
}
