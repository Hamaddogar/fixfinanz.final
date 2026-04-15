-- Create email_signatures table
create table email_signatures (
    id uuid primary key default uuid_generate_v4(),
    user_id uuid references users(id) not null,
    title text not null,
    signature text not null,
    tag text not null,
    is_deleted boolean default false,
    created_at timestamp with time zone default current_timestamp,
    updated_at timestamp with time zone default current_timestamp
);

-- Create updated_at trigger
create trigger set_updated_at
    before update on email_signatures
    for each row
    execute function update_updated_at_column();

-- Create indexes
create index email_signatures_user_id_idx on email_signatures(user_id);
create index email_signatures_tag_idx on email_signatures(tag);

-- Enable Row Level Security
alter table email_signatures enable row level security;

-- Create policies
-- Allow users to view their own signatures
create policy "Users can view their own signatures"
    on email_signatures
    for select
    using (
        auth.uid() = user_id
        and is_deleted = false
    );

-- Allow users to insert their own signatures
create policy "Users can insert their own signatures"
    on email_signatures
    for insert
    with check (
        auth.uid() = user_id
        and auth.uid() in (
            select id from users
            where role in ('admin', 'finance_advisor')
        )
    );

-- Allow users to update their own signatures
create policy "Users can update their own signatures"
    on email_signatures
    for update
    using (
        auth.uid() = user_id
        and auth.uid() in (
            select id from users
            where role in ('admin', 'finance_advisor')
        )
        and is_deleted = false
    )
    with check (
        auth.uid() = user_id
        and auth.uid() in (
            select id from users
            where role in ('admin', 'finance_advisor')
        )
    );

-- Allow users to soft delete their own signatures
create policy "Users can soft delete their own signatures"
    on email_signatures
    for update
    using (
        auth.uid() = user_id
        and auth.uid() in (
            select id from users
            where role in ('admin', 'finance_advisor')
        )
        and is_deleted = false
    )
    with check (
        auth.uid() = user_id
        and auth.uid() in (
            select id from users
            where role in ('admin', 'finance_advisor')
        )
        and is_deleted = true
    ); 