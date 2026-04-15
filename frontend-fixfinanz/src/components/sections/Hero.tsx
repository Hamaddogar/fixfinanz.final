"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import AOS from "aos";
import "aos/dist/aos.css";
import Counter from "../shared/counter";
import { useSelector } from "react-redux";
import { RootState } from "@/redux/store";
import { generateAdvisorSlug } from "@/utils/slugUtils";
import { ChevronDown, ChevronUp, MapPin, X } from "lucide-react";
import { useJsApiLoader } from "@react-google-maps/api";

// shadcn
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

interface PlaceSuggestion {
  description: string;
  place_id: string;
}

const GOOGLE_MAPS_API_KEY =
  process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "";

const Hero: React.FC = () => {
  const [searchKey, setSearchKey] = useState<string>("");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [categoryMenuOpen, setCategoryMenuOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autocompleteServiceRef =
    useRef<google.maps.places.AutocompleteService | null>(null);
  const router = useRouter();

  const { isLoaded } = useJsApiLoader(
    GOOGLE_MAPS_API_KEY
      ? {
          id: "hero-places-script",
          googleMapsApiKey: GOOGLE_MAPS_API_KEY,
          libraries: ["places"],
        }
      : {
          id: "hero-places-script",
          googleMapsApiKey: "invalid-key",
        },
  );

  const publicAdvisors = useSelector(
    (state: RootState) => state.advisors.publicAdvisors,
  );
  const publicAdvisorsTotal = useSelector(
    (state: RootState) => state.advisors.publicAdvisorsTotal,
  );
  const categories = useSelector(
    (state: RootState) => state.categories.categories || [],
  );

  useEffect(() => {
    AOS.init({
      duration: 1000,
      once: true,
      offset: 100,
    });
  }, []);

  useEffect(() => {
    if (!isLoaded) return;
    if (typeof window === "undefined") return;

    if (!autocompleteServiceRef.current && window.google?.maps?.places) {
      autocompleteServiceRef.current =
        new window.google.maps.places.AutocompleteService();
    }
  }, [isLoaded]);

  // Helper: check if avatar is a real image (not placeholder/default)
  const hasRealAvatar = (avatarUrl: string | undefined): boolean => {
    if (!avatarUrl) return false;

    const defaultAvatarPatterns = [
      "/default-avatar",
      "/placeholder",
      "default-avatar",
      "placeholder",
      "profile picture",
      "/images/default",
    ];

    const isDefault = defaultAvatarPatterns.some((pattern) =>
      avatarUrl.toLowerCase().includes(pattern.toLowerCase()),
    );

    return !isDefault && avatarUrl.trim().length > 0;
  };

  // Default placeholder images
  const defaultImages = [
    "/images/agent.png",
    "/images/agent-2.jpg",
    "/images/agent-3.jpg",
    "/images/agent1.png",
    "/images/agent-4.jpg",
  ];

  // Always show 5 avatars: real first, then placeholders
  const displayAdvisors = useMemo(() => {
    if (!Array.isArray(publicAdvisors)) return [];

    const advisorsWithRealImages = publicAdvisors.filter((advisor) =>
      hasRealAvatar(advisor.avatar_url),
    );

    const topRealAdvisors = advisorsWithRealImages
      .sort((a, b) => (b.average_rating || 0) - (a.average_rating || 0))
      .slice(0, 5);

    if (topRealAdvisors.length < 5) {
      const neededDefaults = 5 - topRealAdvisors.length;
      const defaultAdvisors = defaultImages
        .slice(0, neededDefaults)
        .map((img, index) => ({
          id: `default-${index}`,
          user_id: `default-${index}`,
          first_name: "Financial",
          last_name: "Expert",
          avatar_url: img,
          isDefault: true,
        }));

      return [...topRealAdvisors, ...defaultAdvisors];
    }

    return topRealAdvisors;
  }, [publicAdvisors]);

  const handleSearch = () => {
    const params = new URLSearchParams();
    const trimmedSearch = searchKey.trim();

    if (selectedCategory) {
      params.set("category", selectedCategory);
    }

    if (trimmedSearch) {
      // Hero search now represents LOCATION, not advisor name
      params.set("location", trimmedSearch);
    }

    if (!params.toString()) return;

    router.push(`/finanzberater?${params.toString()}`);
    setShowSuggestions(false);
    setSuggestions([]);
  };

  const handleCategorySelect = (categoryName: string) => {
    if (!categoryName) return;
    setSelectedCategory(categoryName);
    setCategoryMenuOpen(false);
  };

  const fetchLocationSuggestions = async (value: string) => {
    if (!value.trim() || value.trim().length < 2) {
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }

    if (!isLoaded || !autocompleteServiceRef.current) {
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }

    autocompleteServiceRef.current.getPlacePredictions(
      {
        input: value,
        componentRestrictions: { country: "de" },
        types: ["(regions)"],
      },
      (predictions, status) => {
        if (
          status !== window.google.maps.places.PlacesServiceStatus.OK ||
          !predictions
        ) {
          setSuggestions([]);
          setShowSuggestions(false);
          return;
        }

        const mapped: PlaceSuggestion[] = predictions.map((p) => ({
          description: p.description,
          place_id: p.place_id,
        }));

        setSuggestions(mapped);
        setShowSuggestions(mapped.length > 0);
      },
    );
  };

  const handleSearchChange = (value: string) => {
    setSearchKey(value);

    if (searchDebounceRef.current) {
      clearTimeout(searchDebounceRef.current);
    }

    if (!value.trim()) {
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }

    searchDebounceRef.current = setTimeout(() => {
      fetchLocationSuggestions(value);
    }, 300);
  };

  const handleSuggestionClick = (suggestion: PlaceSuggestion) => {
    // Normalize to a simple city/region string so it matches
    // advisor data like "10559 Berlin, Berlin" or "12 Berlin, Berlin"
    const parts = suggestion.description.split(",");
    const normalized = parts[0]?.trim() || suggestion.description.trim();
    setSearchKey(normalized);
    setShowSuggestions(false);
    setSuggestions([]);
  };

  const clearSearch = () => {
    setSearchKey("");
    setShowSuggestions(false);
    setSuggestions([]);
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    handleSearch();
  };

  const handleAdvisorClick = (advisor: any) => {
    if (!advisor.isDefault) {
      const slug = generateAdvisorSlug(
        advisor.username,
        advisor.first_name,
        advisor.last_name,
        advisor.user_id,
      );
      router.push(`/finanzberater/${slug}`);
    }
  };

  const endValue =
    (publicAdvisorsTotal != null ? publicAdvisorsTotal : null) ??
    (Array.isArray(publicAdvisors) ? publicAdvisors.length : 0);

  return (
    <section className="w-full">
      {/* HERO */}
      <div
        className="relative w-full overflow-visible"
        style={{
          backgroundImage: "url('/images/HeroBG.jpeg')",
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      >
        {/* overlay */}
        <div className="absolute inset-0 bg-slate-50/35" />

        <div className="relative z-[5] max-w-[1330px] mx-auto px-[22px] sm:px-[20px] xsm:px-[20px] pt-[210px] pb-20 min-h-[760px] sm:min-h-[700px]">
          <div className="text-center">
            <div className="mt-10" data-aos="fade-up" data-aos-delay="200">
              <h1 className="text-[#0E2A4B] font-roboto font-extrabold text-[40px] sm:text-[34px] xsm:text-[22px] leading-tight">
                DIE SMARTE LÖSUNG FÜR
              </h1>
              <h2 className="text-[#0E2A4B] font-roboto font-extrabold text-[40px] sm:text-[34px] xsm:text-[22px] leading-tight mt-2">
                VERSICHERUNGEN &amp; FINANZEN
              </h2>
            </div>

            {/* SEARCH */}
            <div
              className="mt-10 flex justify-center"
              data-aos="fade-up"
              data-aos-delay="350"
            >
              <form onSubmit={handleSubmit} className="w-full max-w-[720px]">
                <div className="relative z-[9999] isolate">
                  <div className="flex w-full items-center rounded-xl bg-white/95 p-1 shadow-lg overflow-hidden ring-1 ring-transparent focus-within:ring-2 focus-within:ring-[#1879BD]">
                    <div className="relative flex-1">
                      <div className="pointer-events-none absolute inset-y-0 left-3 flex items-center">
                        <img
                          src="/images/search-icon.svg"
                          alt="Search"
                          width={18}
                          height={18}
                        />
                      </div>

                      <Input
                        value={searchKey}
                        onChange={(e) => handleSearchChange(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleSearch();
                        }}
                        onFocus={() => {
                          if (searchKey.trim().length > 0)
                            setShowSuggestions(true);
                        }}
                        onBlur={() => {
                          setTimeout(() => setShowSuggestions(false), 200);
                        }}
                        placeholder="Standort eingeben (z.B. Berlin, PLZ)..."
                        className="h-12 border-0 bg-transparent pl-11 pr-9 text-base !outline-none focus-visible:!ring-0 focus-visible:!ring-offset-0 focus-visible:!outline-none"
                      />

                      {searchKey.trim().length > 0 && (
                        <button
                          type="button"
                          onClick={clearSearch}
                          className="absolute inset-y-0 right-2 flex items-center text-slate-400 hover:text-slate-600"
                          aria-label="Suche löschen"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      )}
                    </div>

                    {/* Buttons inline with input on all screens */}
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setCategoryMenuOpen((open) => !open)}
                        className="inline-flex hero-service-button items-center justify-center h-12 rounded-lg bg-transparent px-2 sm:px-4 text-sm font-semibold text-[#0e2a4b] whitespace-nowrap border border-transparent transition-colors"
                      >
                        <span className="mr-2">
                          {selectedCategory || "Finanzthema wählen"}
                        </span>
                        {categoryMenuOpen ? (
                          <ChevronUp className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>

                      <Button
                        type="button"
                        variant="ghost"
                        onClick={handleSearch}
                        disabled={!searchKey.trim() && !selectedCategory}
                        className="h-12 rounded-lg bg-orange-500 px-3 sm:px-6 text-sm sm:text-base font-semibold text-[#0e2a4b] hover:bg-orange-600 disabled:bg-orange-500 disabled:opacity-100 whitespace-nowrap"
                      >
                        <span className="">Finanzberater finden</span>
                      </Button>
                    </div>
                  </div>

                  {/* Category dropdown */}
                  {categoryMenuOpen && categories.length > 0 && (
                    <Card className="absolute right-0  mx-8 min-[750px]:left-[300px] min-[750px]:right-auto top-[calc(100%+4px)] z-[99998] w-full max-w-[290px] border rounded-xl shadow-xl">                      <div className="px-6 py-5">
                        <p className="mb-4 text-center text-base font-semibold text-[#0E2A4B]">
                          Wonach suchst du?
                        </p>
                        <div className="max-h-[360px] space-y-3 overflow-y-auto custom-scrollbar-y pr-1">
                          {categories.map((category: any) => (
                            <button
                              key={category.id}
                              type="button"
                              onClick={() =>
                                handleCategorySelect(category.name)
                              }
                              className="flex w-full items-center justify-center rounded-full bg-primary px-4 py-2 text-sm font-semibold text-white transition-colors"
                            >
                              {category.name}
                            </button>
                          ))}
                        </div>
                      </div>
                    </Card>
                  )}

                  {/* Suggestions dropdown */}
                  {showSuggestions && suggestions.length > 0 && (
                    <Card className="absolute left-0 right-0 top-[calc(100%+8px)] z-[99999] max-h-64 overflow-y-auto border shadow-xl">
                      <div className="py-1">
                        {suggestions.map((suggestion) => (
                          <button
                            key={suggestion.place_id}
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => handleSuggestionClick(suggestion)}
                            className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-muted"
                          >
                            <MapPin className="h-4 w-4 shrink-0 text-slate-500" />
                            <div className="min-w-0">
                              <div className="truncate text-sm font-medium">
                                {suggestion.description}
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>
                    </Card>
                  )}
                </div>

                {/* spacing before blue bar */}
                <div className="h-10" />
              </form>
            </div>
          </div>
        </div>
        <div className="relative z-0 bg-[#0E2A4B]">
          <div className="max-w-[1330px] mx-auto px-[22px] sm:px-[20px] xsm:px-[20px] py-6">
            <div className="flex flex-col items-center justify-center gap-4">
              <ul className="flex items-center justify-center -mt-16">
                {displayAdvisors.map((advisor, index) => (
                  <li
                    key={advisor.user_id || index}
                    className={`relative transition-all duration-300 hover:scale-110 ${
                      index === 0 ? "ml-0" : "-ml-5"
                    } ${!advisor.isDefault ? "cursor-pointer" : "cursor-default"}`}
                    style={{ zIndex: 100 + index }}
                    title={
                      advisor.isDefault
                        ? "Financial Expert"
                        : `${advisor.first_name} ${advisor.last_name}${
                            advisor.average_rating
                              ? ` - ${advisor.average_rating.toFixed(1)} ⭐`
                              : ""
                          }`
                    }
                    onClick={() => handleAdvisorClick(advisor)}
                    onMouseEnter={(e) => {
                      (e.currentTarget as HTMLLIElement).style.zIndex = "999";
                    }}
                    onMouseLeave={(e) => {
                      (e.currentTarget as HTMLLIElement).style.zIndex = String(
                        100 + index,
                      );
                    }}
                  >
                    <img
                      src={advisor.avatar_url}
                      alt={
                        advisor.isDefault
                          ? "Financial Expert"
                          : `${advisor.first_name} ${advisor.last_name}`
                      }
                      width={96}
                      height={96}
                      className="h-[86px] w-[86px] sm:h-[96px] sm:w-[96px] rounded-full border-[3px] border-white object-cover shadow-lg"
                      loading="lazy"
                      onError={(e) => {
                        e.currentTarget.src = "/images/default-avatar.svg";
                      }}
                    />
                  </li>
                ))}
              </ul>

              <div className="flex items-center justify-center gap-2 font-medium text-white">
                {publicAdvisorsTotal == null && !endValue ? (
                  <span className="text-[22px] font-bold">…</span>
                ) : (
                  <Counter
                    key={`public-advisors-${endValue}`}
                    end={endValue}
                    duration={3000}
                    className="text-[22px] text-orange-500 font-bold"
                    startImmediately
                    startDelayMs={650}
                  />
                )}

                <span className="text-white/80">
                  Verifizierte Finanzexperten
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Hero;
