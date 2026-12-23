-- Run ONCE in Amplify > Database > SQL Editor (preview or production branch),
-- AFTER creating the 3 staff users in Authentication > Users.
-- Replace each PASTE_... value with that user's ID (the long string under their email).

insert into public.staff (user_id, email, role) values
  ('PASTE_ID_FOR_ALLABAKSH', 'allabaksh.s.win@gmail.com', 'admin'),
  ('PASTE_ID_FOR_AYESHA',    'ayesha.s@aesempowers.com',  'staff'),
  ('PASTE_ID_FOR_SUPPORT',   'support@aesempowers.com',   'staff')
on conflict (user_id) do nothing;

-- Check: should return 3 rows
select user_id, email, role from public.staff;
