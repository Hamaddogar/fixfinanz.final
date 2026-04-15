-- Ensure we always reuse a single canonical lead user (role = 'user', signup = false)
-- for a given normalized email/phone combination.
create or replace function public.get_user_id_by_email_or_phone(
  p_lead_email text,
  p_lead_phone text
)
returns table(id uuid)
language sql
as $$
  select u.id
  from public.users u
  where u.role = 'user'
    and coalesce(u.signup, false) = false
    and (
      (
        p_lead_email is not null
        and btrim(p_lead_email) <> ''
        and lower(btrim(coalesce(u.lead_email, u.email, ''))) = lower(btrim(p_lead_email))
      )
      or (
        p_lead_phone is not null
        and regexp_replace(coalesce(u.lead_phone, u.phone, ''), '[^0-9]', '', 'g') =
            regexp_replace(p_lead_phone, '[^0-9]', '', 'g')
      )
    );
$$;
