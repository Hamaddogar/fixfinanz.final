-- Create categories table
create table if not exists public.advisor_contract (
    id uuid primary key default uuid_generate_v4(),
    body text,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null,
    updated_at timestamp with time zone default timezone('utc'::text, now()) not null,
);

-- Enable RLS
alter table public.advisor_contract enable row level security;

create policy "Enable insert for authenticated users only"
on "public"."advisor_contract"
to authenticated
with check (true);

create policy "Enable read access for all users"
on "public"."advisor_contract"
to public
using (true);