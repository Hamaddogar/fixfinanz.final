export interface UserAddress {
  id: string;
  user_id: string;
  lat: number;
  lng: number;
  address: string;
  city: string;
  postal_code: string;
  state: string;
  country: string;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
}
