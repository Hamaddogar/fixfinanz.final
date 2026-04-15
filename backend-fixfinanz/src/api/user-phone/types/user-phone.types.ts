import { PhoneType } from './phone-type.enum';

export interface UserPhone {
  id: string;
  user_id: string;
  phone: string;
  type: PhoneType;
  verified: boolean;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
}
