-- Create default notification templates for appointment confirmations
-- These templates will be used when no user-specific templates are found

BEGIN;

-- Insert default template for video consultation appointments
INSERT INTO public.notification_templates (
  category,
  type,
  title,
  body,
  is_default,
  created_by
) VALUES (
  'video_consultation',
  'appointment_confirmation',
  'Appointment Confirmation - {{customerName}}',
  'Dear {{advisorName}},

your appointment has been successfully booked with {{customerName}}.

📅 Date: {{date}}
⏰ Time: {{time}}
⏱️ Duration: {{duration}} minutes
🎥 Type: {{type}}

Customer Information:
Name: {{customerName}}
Email: {{customerEmail}}

Notes: {{notes}}

Please prepare for this meeting and ensure you have the necessary materials ready.

Best regards,
FixFinanz Team',
  true,
  NULL
) ON CONFLICT DO NOTHING;

-- Insert default template for telephone appointments
INSERT INTO public.notification_templates (
  category,
  type,
  title,
  body,
  is_default,
  created_by
) VALUES (
  'telephone_appointments',
  'appointment_confirmation',
  'Appointment Confirmation - {{customerName}}',
  'Dear {{advisorName}},

your telephone appointment has been successfully booked with {{customerName}}.

📅 Date: {{date}}
⏰ Time: {{time}}
⏱️ Duration: {{duration}} minutes
☎️ Type: {{type}}

Customer Information:
Name: {{customerName}}
Phone: {{customerPhone}}

Notes: {{notes}}

Please ensure you are available and have the customer''s information ready before the call.

Best regards,
FixFinanz Team',
  true,
  NULL
) ON CONFLICT DO NOTHING;

COMMIT;
