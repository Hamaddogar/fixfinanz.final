# Supabase Migrations

This directory contains database migrations for the FixFinanz project.

## Migration Files

- `00000000000000_init.sql`: Initial schema setup
  - Creates user roles and employment status enums
  - Sets up users and profiles tables
  - Configures Row Level Security (RLS) policies
  - Adds necessary indexes and triggers

## How to Apply Migrations

### Local Development

1. Install Supabase CLI if you haven't already:
```bash
npm install -g supabase
```

2. Start Supabase locally:
```bash
supabase start
```

3. Apply migrations:
```bash
supabase db reset
```

### Production

1. Link your project (first time only):
```bash
supabase link --project-ref your-project-ref
```

2. Push migrations to production:
```bash
supabase db push
```

## Creating New Migrations

To create a new migration:

1. Create a new file in this directory with the format:
```
YYYYMMDDHHMMSS_description.sql
```

2. Add your SQL commands to the file

3. Apply the migration using the commands above

## Database Schema

### Users Table
- Primary user information
- Linked to Supabase Auth
- Includes role and status flags

### Profiles Table
- Extended user information
- One-to-one relationship with users
- Includes personal and financial information

## Security

- Row Level Security (RLS) is enabled on all tables
- Users can only access their own data
- Admin users have full access to all data
- All sensitive operations are logged 