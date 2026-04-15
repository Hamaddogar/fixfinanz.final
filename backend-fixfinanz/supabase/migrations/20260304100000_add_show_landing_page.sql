-- Add show_landing_page column to funnel_design_meta
ALTER TABLE "funnel_design_meta" ADD COLUMN IF NOT EXISTS "show_landing_page" boolean DEFAULT true;
