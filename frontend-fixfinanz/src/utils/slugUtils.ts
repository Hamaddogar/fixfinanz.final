/**
 * Generates a URL-friendly slug from advisor username, falling back to firstName-lastName
 * @param username - The unique username of the advisor (optional)
 * @param firstName - Advisor's first name (fallback)
 * @param lastName - Advisor's last name (fallback)
 * @param userId - User ID for uniqueness suffix
 * @returns Slug in format "username" or "firstname-lastname-shortid"
 */
export function generateAdvisorSlug(username?: string, firstName?: string, lastName?: string, userId?: string): string {
  if (username && username.trim()) {
    return username
      .toLowerCase()
      .replace(/ä/g, 'ae')
      .replace(/ö/g, 'oe')
      .replace(/ü/g, 'ue')
      .replace(/ß/g, 'ss')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }
  
  // Fallback to firstName-lastName-shortId
  if (firstName && lastName && userId) {
    const nameSlug = `${firstName}-${lastName}`
      .toLowerCase()
      .replace(/ä/g, 'ae')
      .replace(/ö/g, 'oe')
      .replace(/ü/g, 'ue')
      .replace(/ß/g, 'ss')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    
    const shortId = userId.replace(/-/g, '').substring(0, 6).toLowerCase();
    return `${nameSlug}-${shortId}`;
  }
  
  // Last resort: use userId
  return userId || '';
}

/**
 * Extracts slug identifier (could be username or needs lookup)
 * @param slug - URL slug
 * @returns Slug identifier
 */
export function extractUsernameFromSlug(slug: string): string {
  return slug;
}
