-- Add 'funnel' and 'profile' to the allowed platform values
ALTER TABLE customers DROP CONSTRAINT IF EXISTS customers_platform_check;
ALTER TABLE customers ADD CONSTRAINT customers_platform_check
  CHECK (platform IN ('fb', 'ig', 'meta', 'manual', 'funnel', 'profile'));
