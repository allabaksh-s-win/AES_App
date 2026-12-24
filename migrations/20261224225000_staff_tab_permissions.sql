-- Per-user tab/feature permissions, chosen by the Super Admin in
-- Users & access. public.staff.permissions is a list like
--   {leads,content,posts}   or   {content,posts}   or   {leads}
-- NULL means "use the role defaults":
--   super_admin  every tab, including Users & access
--   admin        leads + content + posts
--   content/staff  content + posts
-- Super Admin always has every feature, whatever the list says.

alter table public.staff add column if not exists permissions text[];

create or replace function public.has_feature(feature text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((
    select case
      when role = 'super_admin' then true
      when permissions is not null then feature = any (permissions)
      when role = 'admin' then feature in ('leads', 'content', 'posts')
      else feature in ('content', 'posts')
    end
    from public.staff
    where user_id = (select auth.uid())
    limit 1
  ), false)
$$;

revoke all on function public.has_feature(text) from public;
grant execute on function public.has_feature(text) to authenticated;

-- Leads (CRM) + notes: only with the leads feature.
drop policy if exists "admin manage leads" on public.leads;
create policy "admin manage leads" on public.leads
  for all to authenticated
  using (public.has_feature('leads'))
  with check (public.has_feature('leads'));

drop policy if exists "admin manage notes" on public.lead_notes;
create policy "admin manage notes" on public.lead_notes
  for all to authenticated
  using (public.has_feature('leads'))
  with check (public.has_feature('leads'));

-- Updates & news: only with the posts feature.
drop policy if exists "content manage posts" on public.posts;
create policy "content manage posts" on public.posts
  for all to authenticated
  using (public.has_feature('posts'))
  with check (public.has_feature('posts'));

-- Website content: only with the content feature.
drop policy if exists "content manage content" on public.site_content;
create policy "content manage content" on public.site_content
  for all to authenticated
  using (public.has_feature('content'))
  with check (public.has_feature('content'));

-- User management: only with the users feature (Super Admin always),
-- and never your own row for update/delete.
drop policy if exists "staff read own or super admin" on public.staff;
create policy "staff read own or super admin" on public.staff
  for select to authenticated
  using (user_id = (select auth.uid()) or public.has_feature('users'));

drop policy if exists "super admin add staff" on public.staff;
create policy "super admin add staff" on public.staff
  for insert to authenticated
  with check (public.has_feature('users'));

drop policy if exists "super admin update staff" on public.staff;
create policy "super admin update staff" on public.staff
  for update to authenticated
  using (public.has_feature('users') and user_id <> (select auth.uid()))
  with check (public.has_feature('users') and user_id <> (select auth.uid()));

drop policy if exists "super admin remove staff" on public.staff;
create policy "super admin remove staff" on public.staff
  for delete to authenticated
  using (public.has_feature('users') and user_id <> (select auth.uid()));
