-- Create support_faqs table
create table support_faqs (
    id uuid primary key default uuid_generate_v4(),
    user_id uuid references users(id),
    category_id uuid references support_categories(id) not null,
    question text not null,
    answer text not null,
    is_deleted boolean default false,
    created_at timestamp with time zone default current_timestamp,
    updated_at timestamp with time zone default current_timestamp
);

-- Create updated_at trigger
create trigger set_updated_at
    before update on support_faqs
    for each row
    execute function update_updated_at_column();

-- Create indexes
create index support_faqs_user_id_idx on support_faqs(user_id);
create index support_faqs_category_id_idx on support_faqs(category_id);

-- Enable Row Level Security
alter table support_faqs enable row level security;

-- Create policies
-- Allow admins to do everything
create policy "Admins can do everything with support_faqs"
    on support_faqs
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

-- Allow finance advisors to view non-deleted FAQs
create policy "Finance advisors can view support_faqs"
    on support_faqs
    for select
    using (
        auth.uid() in (
            select id from users
            where role = 'finance_advisor'
        )
        and is_deleted = false
    );

-- Allow customers to view non-deleted FAQs
create policy "Customers can view support_faqs"
    on support_faqs
    for select
    using (
        auth.uid() in (
            select id from users
            where role = 'customer'
        )
        and is_deleted = false
    ); 