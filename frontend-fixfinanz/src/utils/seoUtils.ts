interface Review {
  stars: number;
  message?: string;
  created_at: string;
}

interface AdvisorSEOData {
  firstName: string;
  lastName: string;
  serviceName?: string;
  location?: string;
  ratings: Review[];
  averageRating: number;
  totalReviews: number;
}

interface AdvisorSchemaData {
  userId?: string;
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  avatarUrl?: string;
  about?: string;
  serviceName?: string;
  serviceDetails?: string;
  website?: string;
  address?: {
    street?: string | null;
    city?: string | null;
    state?: string | null;
    postalCode?: string | null;
    country?: string | null;
  };
  socialProfiles?: {
    facebook?: string;
    instagram?: string;
    linkedin?: string;
    twitter?: string;
    tiktok?: string;
  };
  ratings: Array<{
    stars: number;
    message?: string;
    created_at: string;
    author?: string;
  }>;
  averageRating: number;
  totalReviews: number;
  profileUrl: string;
}

/**
 * Generates an SEO-optimized page title for an advisor profile
 * Format: "{advisorName} - Finanzberater Nr. 1 in {location} ✅"
 */
export function generateAdvisorPageTitle(
  advisorName: string,
  advisorService: string,
  location?: string
): string {
  const checkmark = ' ✅';

  if (location) {
    return `${advisorName} - Finanzberater Nr. 1 in ${location}${checkmark}`;
  }

  return `${advisorName} - Finanzberater${checkmark}`;
}

/**
 * Formats review count for display (1K, 1,2K, 1 Mio., etc.)
 */
function formatReviewCount(count: number): string {
  if (count >= 1000000) {
    const millions = count / 1000000;
    return millions % 1 === 0 
      ? `${millions} Mio.` 
      : `${millions.toFixed(1).replace('.', ',')} Mio.`;
  } else if (count >= 1000) {
    const thousands = count / 1000;
    return thousands % 1 === 0 
      ? `${thousands}K` 
      : `${thousands.toFixed(1).replace('.', ',')}K`;
  }
  return count.toString();
}

/**
 * Generates star rating display string
 * Format: "★★★★☆" (filled stars based on average rating)
 */
function generateStarRating(averageRating: number): string {
  const fullStars = Math.floor(averageRating || 0);
  const hasHalfStar = ((averageRating || 0) % 1) >= 0.5;
  const starsArray = [];
  
  for (let i = 0; i < fullStars; i++) starsArray.push('★');
  if (hasHalfStar && fullStars < 5) starsArray.push('☆');
  while (starsArray.length < 5) starsArray.push('☆');
  
  return starsArray.join('');
}

/**
 * Generates an SEO-optimized meta description for an advisor profile
 * Format: "Dein Finanzberater für alles rund um das Thema {serviceName}. Jetzt kostenlos beraten lassen + ★★★★★ ({count} Bewertungen)"
 */
export function generateAdvisorMetaDescription(data: AdvisorSEOData): string {
  const { serviceName, averageRating, totalReviews } = data;

  // Generate star rating display
  const stars = generateStarRating(averageRating);

  // Rating summary with formatted count
  const formattedCount = formatReviewCount(totalReviews);
  const ratingSummary = `${stars} (${formattedCount} ${totalReviews === 1 ? 'Bewertung' : 'Bewertungen'})`;

  const service = serviceName || 'Finanzberatung';

  return `Dein Finanzberater Nr. 1 für alles rund um das Thema ${service}. Jetzt kostenlos beraten lassen. ${ratingSummary}`;
}

/**
 * Generates Schema.org structured data (JSON-LD) for an advisor profile
 * Includes Person, ProfessionalService, AggregateRating, and Review schemas
 */
export function generateAdvisorSchemaMarkup(data: AdvisorSchemaData): string {
  const {
    firstName,
    lastName,
    email,
    phone,
    avatarUrl,
    about,
    serviceName,
    serviceDetails,
    website,
    address,
    socialProfiles,
    ratings,
    averageRating,
    totalReviews,
    profileUrl,
  } = data;

  const fullName = `${firstName} ${lastName}`;
  
  // Build address object if available
  const addressSchema = address?.city ? {
    "@type": "PostalAddress",
    ...(address.street && { streetAddress: address.street }),
    ...(address.city && { addressLocality: address.city }),
    ...(address.state && { addressRegion: address.state }),
    ...(address.postalCode && { postalCode: address.postalCode }),
    ...(address.country && { addressCountry: address.country || 'DE' }),
  } : undefined;

  // Build social profile links
  const sameAs = [];
  if (socialProfiles?.facebook) sameAs.push(socialProfiles.facebook);
  if (socialProfiles?.instagram) sameAs.push(socialProfiles.instagram);
  if (socialProfiles?.linkedin) sameAs.push(socialProfiles.linkedin);
  if (socialProfiles?.twitter) sameAs.push(socialProfiles.twitter);
  if (socialProfiles?.tiktok) sameAs.push(socialProfiles.tiktok);
  if (website) sameAs.push(website);

  // Person Schema
  const personSchema = {
    "@type": "Person",
    "@id": `${profileUrl}#person`,
    name: fullName,
    givenName: firstName,
    familyName: lastName,
    ...(email && { email }),
    ...(phone && { telephone: phone }),
    ...(avatarUrl && { image: avatarUrl }),
    ...(about && { description: about }),
    jobTitle: serviceName || 'Finanzberater',
    ...(addressSchema && { address: addressSchema }),
    ...(sameAs.length > 0 && { sameAs }),
    url: profileUrl,
  };

  // Professional Service Schema (with LocalBusiness for better local SEO)
  const serviceSchema = {
    "@type": ["ProfessionalService", "LocalBusiness", "FinancialService"],
    "@id": `${profileUrl}#service`,
    name: serviceName ? `${serviceName}${address?.city ? ` ${address.city}` : ''}` : 'Finanzberatung',
    ...(serviceDetails && { description: serviceDetails }),
    provider: {
      "@id": `${profileUrl}#person`,
    },
    ...(addressSchema && { address: addressSchema }),
    ...(phone && { telephone: phone }),
    ...(website && { url: website }),
    areaServed: address?.city ? {
      "@type": "City",
      name: address.city,
    } : {
      "@type": "Country",
      name: 'Deutschland',
    },
    ...(address?.city && {
      geo: {
        "@type": "GeoCoordinates",
        addressLocality: address.city,
      },
    }),
  };

  // Aggregate Rating Schema
  const aggregateRatingSchema = totalReviews > 0 ? {
    "@type": "AggregateRating",
    ratingValue: averageRating.toFixed(1),
    reviewCount: totalReviews,
    bestRating: "5",
    worstRating: "1",
  } : undefined;

  // Individual Reviews (top 5 most recent with messages)
  const reviewSchemas = ratings
    .filter(r => r.message && r.message.trim().length > 0)
    .slice(0, 5)
    .map((review, index) => ({
      "@type": "Review",
      "@id": `${profileUrl}#review${index + 1}`,
      reviewRating: {
        "@type": "Rating",
        ratingValue: review.stars,
        bestRating: "5",
        worstRating: "1",
      },
      ...(review.message && { reviewBody: review.message }),
      datePublished: review.created_at,
      ...(review.author && {
        author: {
          "@type": "Person",
          name: review.author,
        },
      }),
      itemReviewed: {
        "@id": `${profileUrl}#service`,
      },
    }));

  // Combine all schemas
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      personSchema,
      {
        ...serviceSchema,
        ...(aggregateRatingSchema && { aggregateRating: aggregateRatingSchema }),
        ...(reviewSchemas.length > 0 && { review: reviewSchemas }),
      },
    ],
  };

  return JSON.stringify(schema);
}

interface OpenGraphData {
  title: string;
  description: string;
  url: string;
  image?: string;
  siteName?: string;
  type?: string;
  locale?: string;
}

/**
 * Generates Open Graph meta tags for social media sharing
 * Supports Facebook, Twitter, LinkedIn, and other social platforms
 */
export function generateOpenGraphTags(data: OpenGraphData): Array<{ property: string; content: string }> {
  const {
    title,
    description,
    url,
    image,
    siteName = 'Fixfinanz',
    type = 'profile',
    locale = 'de_DE',
  } = data;

  const tags = [
    // Open Graph tags (Facebook, LinkedIn, etc.)
    { property: 'og:title', content: title },
    { property: 'og:description', content: description },
    { property: 'og:image', content: image || 'https://fixfinanz.de/public/images/HeroBG.jpeg' },
    { property: 'og:url', content: url },
    { property: 'og:type', content: type },
    { property: 'og:site_name', content: siteName },
    { property: 'og:locale', content: locale },
    
    // Twitter Card tags
    { property: 'twitter:card', content: image ? 'summary_large_image' : 'summary' },
    { property: 'twitter:title', content: title },
    { property: 'twitter:description', content: description },
  ];

  // Add image tags if image is provided
  if (image) {
    tags.push(
      { property: 'og:image', content: image },
      { property: 'og:image:alt', content: `${title} - Profil` },
      { property: 'twitter:image', content: image },
      { property: 'twitter:image:alt', content: `${title} - Profil` }
    );
  }

  return tags;
}

/**
 * Injects or updates Open Graph meta tags in the document head
 */
export function injectOpenGraphTags(tags: Array<{ property: string; content: string }>): void {
  tags.forEach(({ property, content }) => {
    // Check if tag already exists
    let metaTag = document.querySelector(`meta[property="${property}"]`);
    
    if (!metaTag) {
      // Create new tag if it doesn't exist
      metaTag = document.createElement('meta');
      metaTag.setAttribute('property', property);
      document.head.appendChild(metaTag);
    }
    
    // Update content
    metaTag.setAttribute('content', content);
  });
}
