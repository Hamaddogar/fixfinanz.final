-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- Create enum types
DO $$ BEGIN
    CREATE TYPE user_role AS ENUM ('admin', 'user', 'manager');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE employment_status AS ENUM (
        'full_time',
        'part_time',
        'self_employed',
        'unemployed',
        'retired',
        'student'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Create users table
create table if not exists public.users (
    id uuid references auth.users primary key,
    email text unique not null,
    first_name text not null,
    last_name text not null,
    phone text,
    role user_role not null default 'user',
    is_active boolean default true,
    is_approved boolean default false,
    last_login timestamp with time zone,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null,
    updated_at timestamp with time zone default timezone('utc'::text, now()) not null,
    deleted_at timestamp with time zone
);

-- Create updated_at trigger function
create or replace function public.handle_updated_at()
returns trigger as $$
begin
    new.updated_at = timezone('utc'::text, now());
    return new;
end;
$$ language plpgsql;

-- Create updated_at triggers
create trigger handle_users_updated_at
    before update on public.users
    for each row
    execute function public.handle_updated_at();

-- Enable Row Level Security (RLS)
alter table public.users enable row level security;

-- Create policies for users table
create policy "Users can view their own profile"
    on public.users for select
    using (auth.uid() = id);

create policy "Users can update their own profile"
    on public.users for update
    using (auth.uid() = id);

create policy "Admin users can view all profiles"
    on public.users for select
    using (auth.jwt() ->> 'role' = 'admin');

create policy "Admin users can update all profiles"
    on public.users for update
    using (auth.jwt() ->> 'role' = 'admin');

-- Create indexes
create index if not exists users_email_idx on public.users (email);

-- Comments
comment on table public.users is 'Stores user account information';

comment on column public.users.role is 'User role: admin, user, or manager';
comment on column public.users.is_active is 'Whether the user account is active';
comment on column public.users.is_approved is 'Whether the user has been approved by an admin';
comment on column public.users.deleted_at is 'Soft delete timestamp';