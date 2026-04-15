-- Create support_welcome_message table
create table support_welcome_message (
    id uuid primary key default uuid_generate_v4(),
    message text not null,
    created_at timestamp with time zone default current_timestamp,
    updated_at timestamp with time zone default current_timestamp,
    -- Ensure only one row exists
    constraint single_row check (id = '00000000-0000-0000-0000-000000000000')
);

-- Create updated_at trigger
create trigger set_updated_at
    before update on support_welcome_message
    for each row
    execute function update_updated_at_column();

-- Enable Row Level Security
alter table support_welcome_message enable row level security;

-- Create policies
-- Allow admins to do everything
create policy "Admins can do everything with support_welcome_message"
    on support_welcome_message
    for all
    using (
        auth.uid() in (
            select id from users
            where role = 'admin'
        )
    )
    with check (
        auth.uid() in (
            select id from users
            where role = 'admin'
        )
    );

-- Allow all authenticated users to view
create policy "All authenticated users can view support_welcome_message"
    on support_welcome_message
    for select
    using (auth.role() = 'authenticated');

-- Insert initial row
insert into support_welcome_message (id, message)
values ('00000000-0000-0000-0000-000000000000', 'Welcome to our support center! How can we help you today?'); 