-- Run in Amplify > SQL Editor (production branch),
-- AFTER creating the 3 users in Authentication > Users.
-- Replace each PASTE_... value with that user's ID (the long string under
-- their email in Authentication > Users). Safe to re-run: it updates the
-- email/role if the user already exists.
--
-- Access levels:
--   super_admin  Allabaksh - full access (Leads + Content + Updates)
--   admin        Ayesha    - full access (Leads + Content + Updates)
--   content      Support   - Website content + Updates only (no leads)

insert into public.staff (user_id, email, role) values
  ('PASTE_ID_FOR_ALLABAKSH', 'allabaksh.s.win@gmail.com', 'super_admin'),
  ('PASTE_ID_FOR_AYESHA',    'ayesha.s@aesempowers.com',  'admin'),
  ('PASTE_ID_FOR_SUPPORT',   'support@aesempowers.com',   'content')
on conflict (user_id) do update
  set email = excluded.email, role = excluded.role;

-- Check: should return 3 rows with the roles above
select user_id, email, role from public.staff order by role, email;
