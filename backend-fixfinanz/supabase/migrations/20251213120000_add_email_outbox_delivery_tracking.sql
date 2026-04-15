-- Track provider delivery events (SendGrid) for lead notifications

ALTER TABLE email_outbox
  ADD COLUMN IF NOT EXISTS provider VARCHAR(50) DEFAULT 'sendgrid',
  ADD COLUMN IF NOT EXISTS provider_message_id TEXT,
  ADD COLUMN IF NOT EXISTS lead_user_id UUID,
  ADD COLUMN IF NOT EXISTS last_event TEXT,
  ADD COLUMN IF NOT EXISTS last_event_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_email_outbox_provider_message_id
  ON email_outbox(provider_message_id);

CREATE INDEX IF NOT EXISTS idx_email_outbox_lead_user_id
  ON email_outbox(lead_user_id);
