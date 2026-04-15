create table user_address (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid not null,
  lat float8 not null,
  lng float8 not null,
  city text not null,
  postal_code text not null,
  state text,
  country text not null,
  is_deleted boolean default false,
  created_at timestamp with time zone default timezone('utc'::text, now()),
  updated_at timestamp with time zone default timezone('utc'::text, now())
);