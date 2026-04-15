-- 2026-02-07: Migrate all existing usernames to 'firstname-lastname' format
-- This migration updates all users in the database to follow the new username schema.
-- Handles duplicates by adding numeric suffixes (e.g., max-muster-2, max-muster-3).

DO $$
DECLARE
    user_record RECORD;
    base_username TEXT;
    unique_username TEXT;
    suffix INTEGER;
    username_exists BOOLEAN;
BEGIN
    -- Loop through users with specific advisor/admin roles only
    FOR user_record IN 
        SELECT id, first_name, last_name, username, role
        FROM public.users
        WHERE role IN (
            'admin',
            'premium-financial-advisor',
            'free-financial-advisor',
            'agency-financial-advisor'
        )
        ORDER BY created_at ASC NULLS LAST, id ASC
    LOOP
        -- Generate base username from first_name and last_name
        -- Apply LOWER first, then remove special characters
        base_username := REGEXP_REPLACE(
            LOWER(
                COALESCE(user_record.first_name, '') || 
                CASE 
                    WHEN COALESCE(user_record.first_name, '') != '' 
                         AND COALESCE(user_record.last_name, '') != '' 
                    THEN '-' 
                    ELSE '' 
                END || 
                COALESCE(user_record.last_name, '')
            ),
            '[^a-z0-9-]',
            '',
            'g'
        );
        
        -- Remove leading/trailing hyphens and collapse multiple hyphens
        base_username := REGEXP_REPLACE(
            REGEXP_REPLACE(base_username, '-+', '-', 'g'),
            '^-+|-+$',
            '',
            'g'
        );
        
        -- Fallback to 'user' if both names are empty
        IF base_username = '' THEN
            base_username := 'user';
        END IF;
        
        -- Start with base username
        unique_username := base_username;
        suffix := 2;
        
        -- Check if username exists (excluding current user)
        SELECT EXISTS(
            SELECT 1 
            FROM public.users 
            WHERE username = unique_username 
            AND id != user_record.id
        ) INTO username_exists;
        
        -- Add suffix until we find a unique username
        WHILE username_exists LOOP
            unique_username := base_username || '-' || suffix;
            suffix := suffix + 1;
            
            SELECT EXISTS(
                SELECT 1 
                FROM public.users 
                WHERE username = unique_username 
                AND id != user_record.id
            ) INTO username_exists;
        END LOOP;
        
        -- Update the user with the new unique username
        UPDATE public.users
        SET username = unique_username
        WHERE id = user_record.id;
        
        -- Log progress (optional, can be removed in production)
        RAISE NOTICE 'Updated user % from "%" to "%"', 
            user_record.id, 
            user_record.username, 
            unique_username;
    END LOOP;
    
    RAISE NOTICE 'Username migration completed successfully';
END $$;
