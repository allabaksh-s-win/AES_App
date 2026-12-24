-- Permission groups for staff users, chosen in Users & access.
-- A group is a named preset of tab/feature permissions, for example:
--   all_access        leads + content + posts + users
--   leads_team        leads
--   leads_and_content leads + content + posts
--   content_team      content + posts
--   content_only      content
--   updates_only      posts
--   custom            whatever tabs are ticked for that person
-- The actual access is still enforced by staff.permissions through
-- public.has_feature(); staff_group only remembers which preset was picked.

alter table public.staff add column if not exists staff_group text;
