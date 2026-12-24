-- Staff access levels (groups) for the AES admin.
--
-- Roles in public.staff:
--   super_admin  full access (Leads CRM + Website content + Updates)
--   admin        full access (Leads CRM + Website content + Updates)
--   content      Website content + Updates only (no lead/personal data)
--   staff        legacy alias for content-only access
--
-- This migration only sets up the role column + row-level-security policies.
-- It deliberately does NOT drop the staff table and does NOT insert people:
-- add each person once in the SQL Editor after creating them under
-- Authentication > Users (see SETUP.md), e.g.
--   insert into public.staff (user_id, email, role) values
--     ('<auth-user-id>', 'person@example.com', 'super_admin')
--   on conflict (user_id) do update set email = excluded.email, role = excluded.role;

alter table public.staff add column if not exists role text not null default 'content';
update public.staff set role = 'content' where role is null or role = '';
alter table public.staff drop constraint if exists staff_role_check;
alter table public.staff add constraint staff_role_check
  check (role in ('super_admin', 'admin', 'content', 'staff'));

alter table public.leads enable row level security;
alter table public.lead_notes enable row level security;
alter table public.posts enable row level security;
alter table public.site_content enable row level security;
alter table public.staff enable row level security;

-- A signed-in user can read only their own staff row (this is how the
-- admin page learns their role). Staff rows are managed from the SQL
-- Editor / Amplify console, not from the website, so there is no
-- website write policy on public.staff.
drop policy if exists "staff read own row" on public.staff;
create policy "staff read own row" on public.staff
  for select to authenticated using (user_id = (select auth.uid()));

-- Leads (CRM): Super Admin + Admin only. Public lead submission is
-- unchanged (see the tighten_public_lead_insert migration).
drop policy if exists "staff manage leads" on public.leads;
drop policy if exists "admin manage leads" on public.leads;
create policy "admin manage leads" on public.leads
  for all to authenticated
  using (exists (
    select 1 from public.staff s
    where s.user_id = (select auth.uid()) and s.role in ('super_admin', 'admin')))
  with check (exists (
    select 1 from public.staff s
    where s.user_id = (select auth.uid()) and s.role in ('super_admin', 'admin')));

drop policy if exists "staff manage notes" on public.lead_notes;
drop policy if exists "admin manage notes" on public.lead_notes;
create policy "admin manage notes" on public.lead_notes
  for all to authenticated
  using (exists (
    select 1 from public.staff s
    where s.user_id = (select auth.uid()) and s.role in ('super_admin', 'admin')))
  with check (exists (
    select 1 from public.staff s
    where s.user_id = (select auth.uid()) and s.role in ('super_admin', 'admin')));

-- Website content + Updates: Super Admin, Admin and Content/Staff.
-- Public reading of published posts / site content is unchanged.
drop policy if exists "staff manage posts" on public.posts;
drop policy if exists "content manage posts" on public.posts;
create policy "content manage posts" on public.posts
  for all to authenticated
  using (exists (
    select 1 from public.staff s
    where s.user_id = (select auth.uid())
      and s.role in ('super_admin', 'admin', 'content', 'staff')))
  with check (exists (
    select 1 from public.staff s
    where s.user_id = (select auth.uid())
      and s.role in ('super_admin', 'admin', 'content', 'staff')));

drop policy if exists "staff manage content" on public.site_content;
drop policy if exists "content manage content" on public.site_content;
create policy "content manage content" on public.site_content
  for all to authenticated
  using (exists (
    select 1 from public.staff s
    where s.user_id = (select auth.uid())
      and s.role in ('super_admin', 'admin', 'content', 'staff')))
  with check (exists (
    select 1 from public.staff s
    where s.user_id = (select auth.uid())
      and s.role in ('super_admin', 'admin', 'content', 'staff')));

grant select on public.staff to authenticated;
grant select, insert, update, delete
  on public.leads, public.lead_notes, public.posts, public.site_content
  to authenticated;
