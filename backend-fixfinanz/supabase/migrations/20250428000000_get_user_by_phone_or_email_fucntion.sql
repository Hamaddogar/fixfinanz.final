create or replace function get_user_id_by_email_or_phone(
  p_lead_email text,
  p_lead_phone text
)
returns table(id uuid)  -- or id type depending on your 'users.id' column type
language sql
as $$
  select id
  from users
  where lead_email = p_lead_email
     or lead_phone = p_lead_phone;
$$;