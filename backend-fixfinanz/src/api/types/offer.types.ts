export interface IOffer {
  id: string;
  user_id: string;
  title: string;
  amount: number;
  description?: string;
  duration?: string;
  status: boolean;
  type_monthly: boolean;
  type_onetime: boolean;
  one_time_amount: number;
  monthly_title?: string;
  onetime_title?: string;
  onetime_desc?: string;
  monthly_desc?: string;
  created_at: string;
  updated_at: string;
}
