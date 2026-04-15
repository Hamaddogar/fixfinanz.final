/* eslint-disable  @typescript-eslint/no-explicit-any */
export interface Contact {
  id: string;
  firstName: string;
  lastName: string;
  company: string;
  phone: string;
  email: string;
  stage: string;
  leadSource: string;
  platform?: string;
  lead_type?: "ceo" | "customer" | string;
  status: string;
  createdAt: string;
  // Registration / login flags used by admin contact modal
  email_verified?: boolean;
  last_login?: string | null;
  /**
   * Raw timestamp (ms since epoch) used for stable sorting by created date.
   * Optional so existing usages donexc break.
   */
  createdTimestamp?: number | null;
  updatedAt: string;
  pipeline?: string;
  pipeline_id?: string;
  stage_id?: string;
  additional_data?: any;
  customer?: {
    id: string;
    company_name: string;
    website: string;
    status?: string;
    is_converted?: boolean;
    platform?: string;
    lead_type?: "ceo" | "customer" | string;
  };
}
