-- Create a function to handle user registration
create or replace function public.handle_user_registration(
  user_id uuid,
  email text,
  first_name text,
  last_name text,
  phone text,
  user_role text
)
returns json
language plpgsql
security definer -- This makes the function run with the privileges of the creator
set search_path = public
as $$
begin
  -- Insert into users table
  insert into public.users (
    id,
    email,
    first_name,
    last_name,
    phone,
    role,
    is_active,
    is_approved,
    created_at,
    updated_at
  ) values (
    user_id,
    email,
    first_name,
    last_name,
    phone,
    user_role::user_role,
    true,
    false,
    now(),
    now()
  );

  return json_build_object(
    'success', true,
    'user_id', user_id
  );
exception
  when others then
    return json_build_object(
      'success', false,
      'error', SQLERRM
    );
end;
$$;

-- Grant execute permission on the function
grant execute on function public.handle_user_registration to service_role;

-- Drop existing policies if they exist
drop policy if exists "Enable insert for authenticated users only" on public.users;


-- Grant necessary permissions to authenticated and anon users
grant usage on schema public to anon, authenticated;
grant all on public.users to anon, authenticated;

-- Drop existing meetings table if it exists
drop table if exists meetings;

-- Create meetings table with location fields
create table meetings (
    id uuid default uuid_generate_v4() primary key,
    user_id uuid references auth.users(id) not null,
    title text not null,
    source text not null,
    link text,
    -- Location fields
    address1 text,
    address2 text,
    city text,
    state text,
    zip text,
    country text,
    latitude double precision,
    longitude double precision,
    -- Timestamps
    created_at timestamp with time zone default timezone('utc'::text, now()) not null,
    updated_at timestamp with time zone default timezone('utc'::text, now()) not null,
    deleted_at timestamp with time zone,
    -- Constraints
    constraint valid_source check (source in ('Zoom', 'Google Meet', 'Microsoft Teams', 'Office Location')),
    constraint virtual_meeting_link check (
        (source in ('Zoom', 'Google Meet', 'Microsoft Teams') and link is not null and address1 is null) or
        (source = 'Office Location' and link is null and address1 is not null)
    )
);

-- Create indexes
create index meetings_user_id_idx on meetings(user_id);
create index meetings_deleted_at_idx on meetings(deleted_at);
create index meetings_source_idx on meetings(source);

-- Drop existing calendar_settings table if it exists
drop table if exists calendar_settings;

-- Create calendar_settings table
create table calendar_settings (
    id uuid default uuid_generate_v4() primary key,
    user_id uuid references auth.users(id) not null unique,
    consultation_color text not null,
    online_event_color text not null,
    profile_booking_color text not null,
    appointment_duration integer not null check (appointment_duration >= 15 and appointment_duration <= 120),
    reminder_email_minutes integer not null check (reminder_email_minutes >= 0 and reminder_email_minutes <= 1440),
    google_calendar_id text,
    weekly_schedule jsonb not null,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null,
    updated_at timestamp with time zone default timezone('utc'::text, now()) not null,
    constraint valid_colors check (
        consultation_color ~ '^#[0-9A-Fa-f]{6}$' and
        online_event_color ~ '^#[0-9A-Fa-f]{6}$' and
        profile_booking_color ~ '^#[0-9A-Fa-f]{6}$'
    ),
    constraint valid_weekly_schedule check (
        jsonb_array_length(weekly_schedule) = 7 and
        weekly_schedule @> '[{"weekday": "Monday"}, {"weekday": "Tuesday"}, {"weekday": "Wednesday"}, 
                           {"weekday": "Thursday"}, {"weekday": "Friday"}, {"weekday": "Saturday"}, {"weekday": "Sunday"}]'
    )
);

-- Create index
create index calendar_settings_user_id_idx on calendar_settings(user_id);

-- Create RLS policies
alter table calendar_settings enable row level security;

create policy "Users can view their own calendar settings"
    on calendar_settings for select
    using (auth.uid() = user_id);

create policy "Users can update their own calendar settings"
    on calendar_settings for update
    using (auth.uid() = user_id);

create policy "Users can delete their own calendar settings"
    on calendar_settings for delete
    using (auth.uid() = user_id);

create policy "Users can insert their own calendar settings"
    on calendar_settings for insert
    with check (auth.uid() = user_id); 