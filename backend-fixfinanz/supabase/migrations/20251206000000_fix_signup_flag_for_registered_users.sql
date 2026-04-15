-- Mark existing fully registered users as signup = true so they appear under the Users tab

update public.users
set signup = true
where role = 'user'
  and is_active = true
  and email_verified = true
  and (signup is null or signup = false);
