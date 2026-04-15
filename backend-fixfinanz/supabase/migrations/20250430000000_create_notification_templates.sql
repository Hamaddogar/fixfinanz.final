-- Create notification_settings table to store enable/disable status
CREATE TABLE notification_settings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES auth.users(id),
    category VARCHAR(50) NOT NULL,
    type VARCHAR(50) NOT NULL,
    is_enabled BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, category, type)
);

-- Create notification_templates table
CREATE TABLE notification_templates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES auth.users(id),
    category VARCHAR(50) NOT NULL,
    type VARCHAR(50) NOT NULL,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    cc_emails TEXT[],
    signature_id UUID REFERENCES email_signatures(id),
    is_default BOOLEAN DEFAULT false,
    is_enabled BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, category, type)
);

-- Create email_outbox table
CREATE TABLE email_outbox (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES auth.users(id),
    template_id UUID REFERENCES notification_templates(id),
    category VARCHAR(50) NOT NULL,
    type VARCHAR(50) NOT NULL,
    recipient_email TEXT NOT NULL,
    cc_emails TEXT[],
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    sent_at TIMESTAMPTZ DEFAULT NOW(),
    status VARCHAR(20) DEFAULT 'sent',
    error_message TEXT
);

-- Add RLS policies
ALTER TABLE notification_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE email_outbox ENABLE ROW LEVEL SECURITY;

-- Policies for notification_settings
CREATE POLICY "Users can view their own notification settings"
    ON notification_settings FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can update their own notification settings"
    ON notification_settings FOR UPDATE
    USING (auth.uid() = user_id);

-- Policies for notification_templates
CREATE POLICY "Users can view their own and default templates"
    ON notification_templates FOR SELECT
    USING (auth.uid() = user_id OR is_default = true);

CREATE POLICY "Users can update their own templates"
    ON notification_templates FOR UPDATE
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own templates"
    ON notification_templates FOR INSERT
    WITH CHECK (auth.uid() = user_id);

-- Policies for email_outbox
CREATE POLICY "Users can view their own sent emails"
    ON email_outbox FOR SELECT
    USING (auth.uid() = user_id);

-- Create updated_at triggers
CREATE TRIGGER set_notification_settings_updated_at
    BEFORE UPDATE ON notification_settings
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER set_notification_templates_updated_at
    BEFORE UPDATE ON notification_templates
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column(); 