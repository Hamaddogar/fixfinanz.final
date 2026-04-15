import { Metadata } from "next";
import {
  generateAdvisorPageTitle,
  generateAdvisorMetaDescription,
} from "@/utils/seoUtils";

interface LayoutProps {
  children: React.ReactNode;
  params: Promise<{
    slug: string;
  }>;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function matchSlug(advisor: any, slug: string): boolean {
  if (advisor.username) {
    const advisorSlug = advisor.username
      .toLowerCase()
      .replace(/ä/g, "ae")
      .replace(/ö/g, "oe")
      .replace(/ü/g, "ue")
      .replace(/ß/g, "ss")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    if (advisorSlug === slug) return true;
  }

  const nameSlug = `${advisor.first_name}-${advisor.last_name}`
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const shortId = (advisor.user_id ?? "")
    .replace(/-/g, "")
    .substring(0, 6)
    .toLowerCase();
  if (`${nameSlug}-${shortId}` === slug) return true;

  if (advisor.user_id === slug) return true;

  return false;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function fetchAdvisorProfile(slug: string): Promise<any | null> {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  if (!apiUrl) return null;

  try {
    // Fetch advisor list and resolve slug → userId
    const listRes = await fetch(`${apiUrl}/advisors/public?limit=500`, {
      next: { revalidate: 3600 },
    });
    if (!listRes.ok) return null;

    const listData = await listRes.json();
    const advisors: any[] =
      listData?.advisors ??
      listData?.data?.advisors ??
      (Array.isArray(listData?.data) ? listData.data : undefined) ??
      (Array.isArray(listData) ? listData : []);

    const match = advisors.find((a) => matchSlug(a, slug));
    if (!match) return null;

    // Fetch full profile by userId
    const profileRes = await fetch(
      `${apiUrl}/advisors/public/${match.user_id}`,
      { next: { revalidate: 3600 } }
    );
    if (!profileRes.ok) return null;

    return await profileRes.json();
  } catch {
    return null;
  }
}

export async function generateMetadata(props: {
  params: Promise<{
    slug: string;
  }>;
}): Promise<Metadata> {
  const params = await props.params;
  const { slug } = params;

  // Get the base URL from environment or use a fallback
  const baseUrl = (
    process.env.NEXT_PUBLIC_BASE_URL ||
    process.env.VERCEL_PROJECT_PRODUCTION_URL ||
    "https://fixfinanz.de"
  ).replace(/\/$/, "");

  const canonicalUrl = `${baseUrl}/finanzberater/${slug}`;

  const profile = await fetchAdvisorProfile(slug);

  if (!profile) {
    // Fallback: just set canonical, root layout metadata applies
    return {
      alternates: { canonical: canonicalUrl },
    };
  }

  const advisorName = `${profile.first_name} ${profile.last_name}`;
  const advisorService =
    profile.category_name || profile.service_title || "Finanzberatung";
  const advisorLocation = profile.address?.city || profile.location;

  const title = generateAdvisorPageTitle(
    advisorName,
    advisorService,
    advisorLocation
  );

  // Normalise ratings to the shape expected by generateAdvisorMetaDescription
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ratings = (profile.ratings ?? []).map((r: any) => ({
    stars: r.stars ?? r.rating ?? 0,
    message: r.message ?? r.review ?? "",
    created_at: r.created_at,
  }));

  const description = generateAdvisorMetaDescription({
    firstName: profile.first_name,
    lastName: profile.last_name,
    serviceName: advisorService,
    location: advisorLocation,
    ratings,
    averageRating: profile.average_rating ?? 0,
    totalReviews: profile.total_reviews ?? 0,
  });

  return {
    title,
    description,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      type: "profile",
      locale: "de_DE",
      siteName: "Fixfinanz",
      ...(profile.avatar_url && {
        images: [{ url: profile.avatar_url }],
      }),
    },
    twitter: {
      card: profile.avatar_url ? "summary_large_image" : "summary",
      title,
      description,
      ...(profile.avatar_url && { images: [profile.avatar_url] }),
    },
  };
}

export default function Layout(props: LayoutProps) {
  return <>{props.children}</>;
}
