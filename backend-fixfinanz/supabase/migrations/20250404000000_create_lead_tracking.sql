create table lead_tracking (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid not null,
  activity text not null check (activity in ('Send Invitation', 'Registered', 'User Visited')),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Add RLS policies if needed
alter table lead_tracking enable row level security;

-- Example policy to allow all authenticated users to read
create policy "Allow authenticated users to read lead tracking"
  on lead_tracking for select
  to authenticated
  using (true);

-- Example policy to allow users to create their own records
create policy "Allow users to create their own lead tracking records"
  on lead_tracking for insert
  to authenticated
  with check (auth.uid() = user_id);