import { EmploymentStatus, ProfessionalGroup } from './user.types';

export enum MaritalStatus {
  SINGLE = 'single',
  MARRIED = 'married',
  DIVORCED = 'divorced',
  WIDOWED = 'widowed',
  SEPARATED = 'separated',
  CIVIL_PARTNERSHIP = 'civil_partnership',
}

export enum HousingSituation {
  RENT = 'rent',
  OWN = 'own',
  LIVING_WITH_FAMILY = 'living_with_family',
  OTHER = 'other',
}

export enum CustomerStatus {
  TERMINIERT = 'Terminiert',
  NICHT_ERREICHT = 'Nicht erreicht',
  UNGEEIGNET = 'Ungeeignet',
  FOLLOW_UP = 'Follow up',
}

export enum InvitationStatus {
  ACTIVE = 'Active',
  INACTIVE = 'Inactive',
}

export interface ICustomer {
  id: string;
  user_id: string;
  consultant_id?: string;
  deal_id?: string;
  consultant_field_id?: string;
  username: string;
  avatar_url?: string;
  company_name?: string;
  dob?: string;
  marital_status?: MaritalStatus;
  occupation?: string;
  nationality?: string;
  employer?: string;
  employment_status?: EmploymentStatus;
  professional_group?: ProfessionalGroup;
  education?: string;
  monthly_income?: number;
  monthly_expenses?: number;
  housing_situation?: HousingSituation;
  signature?: string;
  news?: string;
  manual?: boolean;
  invitation_status?: InvitationStatus;
  reminder_datetime?: string;
  reminder_sent?: boolean;
  transferred?: boolean;
  status?: CustomerStatus;
  created_at: string;
  updated_at: string;
}
