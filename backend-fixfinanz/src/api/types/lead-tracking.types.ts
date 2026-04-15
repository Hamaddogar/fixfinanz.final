import { LeadActivity } from '@api/lead-tracking/types/lead-activity.enum';

export interface LeadTracking {
  id: string;
  user_id: string;
  activity: LeadActivity;
  created_at: string;
  updated_at: string;
}
