export interface ICategory {
  id: string;
  user_id: string | null;
  name: string;
  image?: string | null;
  description?: string | null;
  sort_order?: number;
  created_at: Date;
  updated_at: Date;
  deleted_at?: Date;
}
