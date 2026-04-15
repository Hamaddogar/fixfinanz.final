-- Migration: Add new fields to funnel tables
-- Run this SQL in your Supabase SQL editor

-- Add new columns to funnel_design_meta table for form settings
ALTER TABLE funnel_design_meta
ADD COLUMN IF NOT EXISTS custom_url VARCHAR(255) UNIQUE,
ADD COLUMN IF NOT EXISTS privacy_policy TEXT,
ADD COLUMN IF NOT EXISTS show_progress_bar BOOLEAN DEFAULT true,
ADD COLUMN IF NOT EXISTS next_button_text VARCHAR(100) DEFAULT 'Weiter',
ADD COLUMN IF NOT EXISTS next_button_color VARCHAR(50) DEFAULT '#10b981',
ADD COLUMN IF NOT EXISTS next_button_hover_color VARCHAR(50) DEFAULT '#059669',
ADD COLUMN IF NOT EXISTS previous_button_text VARCHAR(100) DEFAULT 'Zurück',
ADD COLUMN IF NOT EXISTS previous_button_color VARCHAR(50) DEFAULT '#6b7280',
ADD COLUMN IF NOT EXISTS previous_button_hover_color VARCHAR(50) DEFAULT '#4b5563';

-- Add new columns to funnel_components table
ALTER TABLE funnel_components
ADD COLUMN IF NOT EXISTS hover_color VARCHAR(50),
ADD COLUMN IF NOT EXISTS icon VARCHAR(50),
ADD COLUMN IF NOT EXISTS text_align VARCHAR(20) DEFAULT 'left',
ADD COLUMN IF NOT EXISTS options JSONB;

-- Add index on custom_url for faster lookups
CREATE INDEX IF NOT EXISTS idx_funnel_design_meta_custom_url 
ON funnel_design_meta(custom_url);

-- Add check constraint for text_align
ALTER TABLE funnel_components
DROP CONSTRAINT IF EXISTS check_text_align,
ADD CONSTRAINT check_text_align 
CHECK (text_align IN ('left', 'center', 'right'));

-- Add comment to explain the new columns
COMMENT ON COLUMN funnel_design_meta.custom_url IS 'Custom URL slug for the funnel (unique)';
COMMENT ON COLUMN funnel_design_meta.privacy_policy IS 'Privacy policy text to display in the funnel';
COMMENT ON COLUMN funnel_design_meta.show_progress_bar IS 'Whether to show progress bar in multi-step funnels';
COMMENT ON COLUMN funnel_components.hover_color IS 'Color when hovering over buttons';
COMMENT ON COLUMN funnel_components.icon IS 'Icon/emoji to display in buttons';
COMMENT ON COLUMN funnel_components.text_align IS 'Text alignment: left, center, or right';
COMMENT ON COLUMN funnel_components.options IS 'Array of options for multiple choice questions';

-- Create function to validate custom URL format
CREATE OR REPLACE FUNCTION validate_custom_url()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.custom_url IS NOT NULL AND NEW.custom_url !~ '^[a-z0-9-]+$' THEN
    RAISE EXCEPTION 'Custom URL can only contain lowercase letters, numbers, and hyphens';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to validate custom URL on insert/update
DROP TRIGGER IF EXISTS validate_custom_url_trigger ON funnel_design_meta;
CREATE TRIGGER validate_custom_url_trigger
  BEFORE INSERT OR UPDATE ON funnel_design_meta
  FOR EACH ROW
  EXECUTE FUNCTION validate_custom_url();

-- Update existing records to have default values
UPDATE funnel_design_meta
SET 
  show_progress_bar = true,
  next_button_text = 'Weiter',
  next_button_color = '#10b981',
  next_button_hover_color = '#059669',
  previous_button_text = 'Zurück',
  previous_button_color = '#6b7280',
  previous_button_hover_color = '#4b5563'
WHERE show_progress_bar IS NULL;

UPDATE funnel_components
SET text_align = 'left'
WHERE text_align IS NULL;

-- Grant necessary permissions (adjust based on your RLS policies)
-- GRANT SELECT, INSERT, UPDATE ON funnel_design_meta TO authenticated;
-- GRANT SELECT, INSERT, UPDATE ON funnel_components TO authenticated;