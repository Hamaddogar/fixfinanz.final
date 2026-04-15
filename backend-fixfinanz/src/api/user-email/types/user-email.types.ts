import { EmailType } from './email-type.enum';

export interface UserEmail {
  id: string;
  user_id: string;
  email: string;
  type: EmailType;
  verified: boolean;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
}
