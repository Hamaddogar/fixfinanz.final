-- Consultant-scoped lead dedupe.
--
-- Why:
-- The legacy get_user_id_by_email_or_phone() function is global and can
-- accidentally reuse a lead that belongs to a different advisor. That causes
-- Meta leads to be linked to a campaign (and counted) but never show up in the
-- correct advisor pipeline/stage.

create or replace function public.get_lead_user_id_by_email_or_phone_for_consultant(
  p_consultant_id uuid,
  p_lead_email text,
  p_lead_phone text
)
returns table(id uuid)
language sql
as $$
  select u.id
  from public.users u
  join public.customers c on c.user_id = u.id
  where u.role = 'user'
    and coalesce(u.signup, false) = false
    and c.consultant_id = p_consultant_id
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
