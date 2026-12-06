-- =====================================================================
-- Moni Natural — give a user administrator rights
-- 1. First create the user: Authentication → Users → Add user → Create new user
-- 2. Replace the e-mail below with that user's e-mail, then Run.
-- Running it twice is harmless.
-- =====================================================================

insert into public.admins (user_id, email)
select id, email
from auth.users
where lower(email) = lower('naturalmoni4@gmail.com')   -- ← put the owner's e-mail here
on conflict (user_id) do nothing;

-- Check the result: you should see the e-mail in this list.
-- If the list is empty, the e-mail above does not match the user you created.
select email, created_at from public.admins;

-- To REMOVE admin rights later:
-- delete from public.admins where lower(email) = lower('naturalmoni4@gmail.com');
