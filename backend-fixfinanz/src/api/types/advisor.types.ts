export interface IAdvisor {
  id: string;
  user_id: string;
  broker: boolean;
  about: string;
  service_category_id: string;
  service_title: string;
  service_details: string;
  service_price: number;
  is_visible: boolean;
  company_id: string;
  freelancer: boolean;
  date_of_birth: string;
  advisor_contract_accepted: boolean;
  welcome_modal: boolean;
  terms_and_conditions: boolean;
  commission_level_settler: number;
  commission_level_closer: number;
  experience?: string;
  education?: string;
  languages?: string;
  certifications?: string;
  specialties?: string;
  website?: string;
  location?: string;
  created_at: string;
  updated_at: string;
}

export interface IAdvisorContract {
  id: string;
  body: string;
  created_at: Date;
  updated_at: Date;
}

export interface IAdvisorSocial {
  id: string;
  user_id: string;
  facebook_url?: string;
  instagram_url?: string;
  linkedin_url?: string;
  tiktok_url?: string;
  twitter_url?: string;
  created_at: string;
  updated_at: string;
}

export interface AdvisorRating {
  advisor_id: string;
  rating: number;
  review?: string;
  created_at: string;
  user_id: string;
}

export interface PublicAdvisorData {
  id: string;
  user_id: string;
  broker: boolean;
  freelancer: boolean;
  location: string;
  users: Array<{
    first_name: string;
    last_name: string;
    avatar_url: string;
  }>;
  service_categories: Array<{
    name: string;
    image: string;
  }>;
}

export interface AdvisorProfileData {
  [key: string]: any;
  users: Array<{
    first_name: string;
    last_name: string;
    avatar_url: string;
    email: string;
  }>;
  service_categories: Array<{
    name: string;
    image: string;
  }>;
}

export interface AdvisorRatingData {
  rating: number;
  review: string;
  created_at: string;
  users: Array<{
    first_name: string;
    last_name: string;
    avatar_url: string;
  }>;
}

// Financial Advisor with Profile - Extended User Interface
export interface FinancialAdvisorWithProfile {
  // User data
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone?: string;
  avatar_url?: string;
  is_active: boolean;
  is_approved: boolean;
  email_verified: boolean;
  role: string;
  last_login?: Date;
  created_at: Date;

  // Advisor profile data (optional if user doesn't have advisor profile)
  advisor_profile?: {
    id: string;
    about?: string;
    service_title?: string;
    service_details?: string;
    experience?: string;
    education?: string;
    languages?: string;
    certifications?: string;
    specialties?: string;
    broker: boolean;
    freelancer: boolean;
    website?: string;
    location?: string;
    category?: {
      id: string;
      name: string;
      image?: string;
    };
    average_rating: number;
    total_reviews: number;
  };
}

// API Response for Financial Advisors
export interface FinancialAdvisorApiResponse {
  advisors: FinancialAdvisorWithProfile[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

// Public Advisor for Expert Cards
export interface PublicAdvisor {
  id: string;
  user_id: string;
  first_name: string;
  last_name: string;
  avatar_url?: string;
  broker: boolean;
  freelancer: boolean;
  average_rating: number;
  total_reviews: number;
  total_views: number;
  location?: string;
  categories: {
    name: string;
    image?: string;
  };
  // Additional fields from advisor profile
  about?: string;
  service_title?: string;
  experience?: string;
  website?: string;
  languages?: string;
  specialties?: string;
}

// Advisor Profile Response
export interface AdvisorProfileResponse {
  // User data
  id: string;
  user_id: string;
  first_name: string;
  last_name: string;
  email?: string;
  phone?: string;
  avatar_url?: string;

  // Advisor data
  about?: string;
  service_title?: string;
  service_details?: string;
  experience?: string;
  education?: string;
  languages?: string;
  certifications?: string;
  specialties?: string;
  broker?: boolean;
  freelancer?: boolean;
  website?: string;
  location?: string;

  // Category data
  category_name?: string;
  category_image?: string;

  // Rating data
  average_rating: number;
  total_reviews: number;
  ratings: AdvisorRatingResponse[];
}

// Individual Rating Response
export interface AdvisorRatingResponse {
  rating: number;
  review?: string;
  created_at: string;
  user_name: string;
  user_avatar?: string;
}

// Service Category
export interface ServiceCategory {
  id: string;
  name: string;
  image?: string;
}

// Advisor Filter Parameters
export interface AdvisorFilterParams {
  page?: number;
  limit?: number;
  companyId?: string;
  serviceCategoryId?: string;
  minRating?: number;
  location?: string;
  name?: string;
}

// Create/Update Advisor DTOs
export interface CreateAdvisorDto {
  user_id: string;
  about?: string;
  service_title?: string;
  service_details?: string;
  experience?: string;
  education?: string;
  languages?: string;
  certifications?: string;
  specialties?: string;
  broker?: boolean;
  website?: string;
  service_category_id?: string;
  company_id?: string;
  is_visible?: boolean;
  freelancer?: boolean;
  service_price?: number;
  date_of_birth?: string;
  advisor_contract_accepted?: boolean;
  welcome_modal?: boolean;
  terms_and_conditions?: boolean;
  commission_level_settler?: number;
  commission_level_closer?: number;
  location?: string;
}

export interface UpdateAdvisorDto extends Partial<CreateAdvisorDto> {
  // All fields are optional for updates
}

// Advisor Response DTO
export interface AdvisorResponseDto {
  id: string;
  user_id: string;
  about?: string;
  service_title?: string;
  service_details?: string;
  experience?: string;
  education?: string;
  languages?: string;
  certifications?: string;
  specialties?: string;
  broker: boolean;
  website?: string;
  service_category_id?: string;
  company_id?: string;
  is_visible: boolean;
  freelancer: boolean;
  advisor_contract_accepted: boolean;
  terms_and_conditions: boolean;
  commission_level_settler: number;
  commission_level_closer: number;
  service_price?: number;
  date_of_birth?: string;
  welcome_modal?: boolean;
  location?: string;
  created_at: string;
  updated_at: string;
}
