export interface IOfferSubmission {
  id: string;
  advisor_id: string;
  target_group: string;
  occupational_group: string;
  insurance_topic: string;
  problem_description: string;
  solution_description: string;
  created_at: string;
  updated_at: string;
}

export type IOfferSubmissionQuery = IOfferSubmission & {
  advisors?: {
    id: string;
    user_id: string;
    users?: { first_name: string; last_name: string; email: string };
  };
};

export type Pagination = {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

export interface InsurancePolicyTemplate {
  id: string;
  name: string;
  visible_role10: boolean;
  visible_role11: boolean;
}

export type OfferSubmissionsState = {
  submissions: IOfferSubmissionQuery[];
  pagination: Pagination;
  loading: boolean;
  error: string | null;
  insuranceTemplates: InsurancePolicyTemplate[];
  templatesLoading: boolean;
  mySubmissions: IOfferSubmissionQuery[];
  myPagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
};
