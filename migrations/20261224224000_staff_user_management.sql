-- Let the Super Admin manage staff access levels from the admin page
-- (Users & access tab): list staff, change roles (e.g. Support from
-- content to admin), add a staff row, or remove access.
--
-- A security-definer helper avoids row-level-security recursion on
-- public.staff (a policy on staff that queries staff would recurse).

create or replace function public.current_staff_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.staff
  where user_id = (select auth.uid())
  limit 1
$$;

revoke all on function public.current_staff_role() from public;
grant execute on function public.current_staff_role() to authenticated;

alter table public.staff enable row level security;

-- Read: your own row, or every row if you are Super Admin.
drop policy if exists "staff read own row" on public.staff;
drop policy if exists "staff read own or super admin" on public.staff;
create policy "staff read own or super admin" on public.staff
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or public.current_staff_role() = 'super_admin'
  );

-- Add a staff row: Super Admin only.
drop policy if exists "super admin add staff" on public.staff;
create policy "super admin add staff" on public.staff
  for insert to authenticated
  with check (public.current_staff_role() = 'super_admin');

-- Change a role: Super Admin only, and never your own row
-- (prevents accidentally locking yourself out).
drop policy if exists "super admin update staff" on public.staff;
create policy "super admin update staff" on public.staff
  for update to authenticated
  using (
    public.current_staff_role() = 'super_admin'
    and user_id <> (select auth.uid())
  )
  with check (
    public.current_staff_role() = 'super_admin'
    and user_id <> (select auth.uid())
  );

-- Remove access: Super Admin only, never your own row.
drop policy if exists "super admin remove staff" on public.staff;
create policy "super admin remove staff" on public.staff
  for delete to authenticated
  using (
    public.current_staff_role() = 'super_admin'
    and user_id <> (select auth.uid())
  );

grant select, insert, update, delete on public.staff to authenticated;
