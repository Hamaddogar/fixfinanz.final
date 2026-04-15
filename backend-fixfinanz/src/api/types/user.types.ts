import { IAdvisor } from './advisor.types';
import { ICustomer } from './customer.types';

export enum UserRole {
  USER = 'user',
  CEO = 'ceo',
  FINANCE_ADVISOR = 'financial-advisor',
  PREMIUM_FINANCE_ADVISOR = 'premium-financial-advisor',
  FREE_FINANCE_ADVISOR = 'free-financial-advisor',
  AGENCY_FINANCE_ADVISOR = 'agency-financial-advisor',
  MANAGER = 'manager',
  CO_ADMIN = 'co-admin',
  ADMIN = 'admin',
  LEAD = 'lead',
}

export enum EmploymentStatus {
  FULL_TIME = 'full_time',
  PART_TIME = 'part_time',
  SELF_EMPLOYED = 'self_employed',
  UNEMPLOYED = 'unemployed',
  RETIRED = 'retired',
  STUDENT = 'student',
}

export enum ProfessionalGroup {
  CEO_COMPANY_OWNER = 'ceo_company_owner',
  EMPLOYEE_FULL_PART_TIME = 'employee_full_part_time',
  CIVIL_SERVANT = 'civil_servant',
  UNION_SALARIED = 'union_salaried',
  SELF_EMPLOYED_SOLO = 'self_employed_solo',
}

export interface IUser {
  id: string;
  username: string;
  email?: string;
  first_name: string;
  last_name: string;
  phone?: string;
  lead_email?: string;
  lead_phone?: string;
  website?: string;
  imprint_url?: string;
  privacy_policy_url?: string;
  avatar_url?: string;
  role: UserRole;
  is_active: boolean;
  is_approved: boolean;
  email_verified?: boolean;
  signup?: boolean;
  created_at?: Date;
  updated_at?: Date;
  last_login?: Date;
  deleted_at?: Date;
  advisor?: IAdvisor;
  customer?: ICustomer;
}

export interface IUserProfile {
  id: string;
  user_id: string;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  avatar_url?: string;
  facebook_url?: string;
  instagram_url?: string;
  linkedin_url?: string;
  tiktok_url?: string;
  twitter_url?: string;
  website?: string;
  imprint_url?: string;
  privacy_policy_url?: string;
  broker?: boolean;
  postal_code?: string;
  dob?: Date;
  gender?: string;
  country?: string;
  company_name?: string;
  phone?: string;
  city?: string;
  state?: string;
  address?: string;
  bio?: string;
  sign?: string;
  marital_status?: string;
  monthly_income?: number;
  monthly_expense?: number;
  living_situation?: string;
  employer?: string;
  employment_status?: EmploymentStatus;
  language?: string;
  education?: string;
  created_at: Date;
  updated_at: Date;
}
