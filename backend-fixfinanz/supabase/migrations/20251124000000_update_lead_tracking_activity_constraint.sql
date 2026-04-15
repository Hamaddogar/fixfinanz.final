-- Relax lead_tracking.activity constraint so we can store rich HTML activity logs
ALTER TABLE lead_tracking
  DROP CONSTRAINT IF EXISTS lead_tracking_activity_check;

-- activity stays as TEXT NOT NULL without value restrictions
