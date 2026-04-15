-- 2025-11-28: Ensure signup flag and logical lead role for existing user records
-- This migration normalizes existing data so the admin Users/Leads tabs
-- can reliably separate registered users (signup = true, role = 'user')
-- from leads (signup = false, exposed as role 'lead' in the API layer).

-- 1) Ensure all existing rows with role 'user' have a non-null signup flag.
--    Registered users: email_verified = true OR (is_active = true AND is_approved = true)
--    Everything else under role 'user' is treated as a lead (signup = false).

-- Mark clearly registered users as signup = true
UPDATE public.users
SET signup = TRUE
WHERE role = 'user'
  AND (
    email_verified = TRUE
    OR (is_active = TRUE AND is_approved = TRUE)
  );

-- Mark remaining user-role rows with null signup as leads (signup = false)
UPDATE public.users
SET signup = FALSE
WHERE role = 'user'
  AND signup IS NULL;

-- NOTE:
-- The application code still keeps the database role as 'user' for both
-- registered users and leads; the NestJS users.service maps
-- (role = 'user' AND signup = false) to API role 'lead' for /users/info
-- while filtering by signup=true/false per tab.
