-- Create offers table
create table if not exists public.offers (
    id uuid not null default uuid_generate_v4(),
    user_id uuid not null references auth.users(id) on delete cascade,
    title text not null,
    description text,
    type_monthly boolean not null default false,
    type_onetime boolean not null default false,
    duration text,
    amount numeric(10,2) not null,
    one_time_amount numeric(10,2) not null,
    monthly_title text,
    onetime_title text,
    onetime_desc text,
    monthly_desc text,
    status boolean not null default true,
    created_at timestamp with time zone not null default now(),
    updated_at timestamp with time zone not null default now(),
    constraint offers_pkey primary key (id)
);

-- Set up Row Level Security (RLS)
alter table public.offers enable row level security;

-- Create policies
create policy "Offers are viewable by everyone"
    on public.offers for select
    using (true);

create policy "Offers can be created by admins"
    on public.offers for insert
    to authenticated
    with check (
        exists (
            select 1 from auth.users
            where auth.users.id = auth.uid()
            and auth.users.raw_user_meta_data->>'role' = 'ADMIN'
        )
    );

create policy "Offers can be updated by admins"
    on public.offers for update
    to authenticated
    using (
        exists (
            select 1 from auth.users
            where auth.users.id = auth.uid()
            and auth.users.raw_user_meta_data->>'role' = 'ADMIN'
        )
    );

create policy "Offers can be deleted by admins"
    on public.offers for delete
    to authenticated
    using (
        exists (
            select 1 from auth.users
            where auth.users.id = auth.uid()
            and auth.users.raw_user_meta_data->>'role' = 'ADMIN'
        )
    );