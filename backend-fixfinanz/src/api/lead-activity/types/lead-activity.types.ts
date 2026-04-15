export enum LeadActivityType {
  TELEPHONE = 'telephone',
  EMAIL = 'email',
}

export interface ILeadActivity {
  id: string;
  customer_id: string;
  user_id: string;
  stage_id: string;
  title: string;
  message: string;
  type: LeadActivityType;
  fromSource: string;
  achieved: boolean;
  date: Date;
  time: string;
  created_at: Date;
  updated_at: Date;
  deleted_at?: Date;
}
