create table contract_categories (
    id uuid default uuid_generate_v4() primary key,
    name text not null,
    user_id uuid references auth.users(id) not null,
    image_url text,
    is_deleted boolean default false,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null,
    updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Enable RLS
alter table contract_categories enable row level security;

-- Create policies
create policy "Users can view their own contract categories"
    on contract_categories for select
    using (auth.uid() = user_id and is_deleted = false);

create policy "Users can insert their own contract categories"
    on contract_categories for insert
    with check (auth.uid() = user_id);

create policy "Users can update their own contract categories"
    on contract_categories for update
    using (auth.uid() = user_id and is_deleted = false);

create policy "Users can delete their own contract categories"
    on contract_categories for update
    using (auth.uid() = user_id and is_deleted = false);

-- Create storage bucket for images
insert into storage.buckets (id, name, public) 
values ('contract-categories', 'contract-categories', true);

-- Create storage policies
create policy "Anyone can view contract category images"
    on storage.objects for select
    using (bucket_id = 'contract-categories');

create policy "Authenticated users can upload contract category images"
    on storage.objects for insert
    with check (
        bucket_id = 'contract-categories' 
        and auth.role() = 'authenticated'
    );

create policy "Users can update their own contract category images"
    on storage.objects for update
    using (
        bucket_id = 'contract-categories' 
        and auth.uid()::text = (storage.foldername(name))[1]
    );