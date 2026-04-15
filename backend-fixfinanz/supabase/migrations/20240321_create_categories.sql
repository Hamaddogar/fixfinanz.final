-- Create categories table
create table if not exists public.categories (
    id uuid primary key default uuid_generate_v4(),
    user_id uuid references public.users(id) not null,
    name varchar(255) not null,
    image varchar(255),
    description text,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null,
    updated_at timestamp with time zone default timezone('utc'::text, now()) not null,
    deleted_at timestamp with time zone
);

-- Create subcategories table
create table if not exists public.sub_categories (
    id uuid primary key default uuid_generate_v4(),
    name varchar(255) not null,
    category_id uuid references public.categories(id) not null,
    created_by uuid references public.users(id) not null,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null,
    updated_at timestamp with time zone default timezone('utc'::text, now()) not null,
    deleted_at timestamp with time zone
);

-- Create indexes
create index if not exists categories_user_id_idx on public.categories(user_id);
create index if not exists sub_categories_category_id_idx on public.sub_categories(category_id);
create index if not exists sub_categories_created_by_idx on public.sub_categories(created_by);

-- Enable RLS
alter table public.categories enable row level security;
alter table public.sub_categories enable row level security;

-- Create RLS policies for categories
create policy "Users can view categories"
    on public.categories for select
    using (true);

create policy "Users can create their own categories"
    on public.categories for insert
    with check (auth.uid() = user_id);

create policy "Users can update their own categories"
    on public.categories for update
    using (auth.uid() = user_id);

create policy "Users can delete their own categories"
    on public.categories for delete
    using (auth.uid() = user_id);

-- Create RLS policies for subcategories
create policy "Users can view subcategories"
    on public.sub_categories for select
    using (true);

create policy "Users can create subcategories for their categories"
    on public.sub_categories for insert
    with check (auth.uid() = created_by);

create policy "Users can update their subcategories"
    on public.sub_categories for update
    using (auth.uid() = created_by);

create policy "Users can delete their subcategories"
    on public.sub_categories for delete
    using (auth.uid() = created_by);

-- Insert initial categories data
insert into public.categories (user_id, name, image, description, created_at, updated_at)
values 
    ((select id from public.users where email = 'admin@example.com' limit 1), 'Baufinanzierung', 'Baufinanzierung-1711611333.jpg', null, '2024-03-28 06:16:37', '2024-03-28 06:35:33'),
    ((select id from public.users where email = 'admin@example.com' limit 1), 'Geldanlage', 'Geldanlage-1711611745.jpg', null, '2024-03-28 06:42:25', '2024-03-28 06:42:25'),
    ((select id from public.users where email = 'admin@example.com' limit 1), 'Immobilien', 'Immobilien-1712402833.jpg', null, '2024-04-06 09:25:28', '2024-04-06 09:27:13'),
    ((select id from public.users where email = 'admin@example.com' limit 1), 'Altersvorsorge', 'Altervorsorge-1712403690.jpg', null, '2024-04-06 09:41:30', '2024-04-06 09:41:30'),
    ((select id from public.users where email = 'admin@example.com' limit 1), 'Versicherungen', 'Versicherungen-1712403899.jpg', null, '2024-04-06 09:44:59', '2024-04-06 09:44:59'),
    ((select id from public.users where email = 'admin@example.com' limit 1), 'Strom & Energie', 'Strom Energie-1712404324.jpg', 'Jetzt Energiesparen', '2024-04-06 09:52:04', '2024-04-06 09:52:04'),
    ((select id from public.users where email = 'admin@example.com' limit 1), 'Gewerbeversicherung', 'Geschäftskunden-1717584554.jpg', null, '2024-06-05 08:34:10', '2024-07-02 14:27:29'),
    ((select id from public.users where email = 'admin@example.com' limit 1), 'Investmentfonds und ETF-Beratung', 'ETF-1723740413.jpg', null, '2024-08-15 14:46:53', '2024-08-15 14:46:53');

-- Insert initial subcategories data
insert into public.sub_categories (name, category_id, created_by, created_at, updated_at)
values 
    ('Stromvertrag', (select id from public.categories where name = 'Strom & Energie' limit 1), (select id from public.users where email = 'admin@example.com' limit 1), '2024-05-29 12:01:39', '2024-05-29 12:01:39'),
    ('Baufinanzierung', (select id from public.categories where name = 'Baufinanzierung' limit 1), (select id from public.users where email = 'admin@example.com' limit 1), '2024-07-02 15:06:02', '2024-07-02 15:06:02'),
    ('KFZ Versicherung', (select id from public.categories where name = 'Versicherungen' limit 1), (select id from public.users where email = 'admin@example.com' limit 1), '2024-07-02 15:06:19', '2024-07-02 15:06:19'); 