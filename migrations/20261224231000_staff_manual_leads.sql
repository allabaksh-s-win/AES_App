-- Let any staff member add a lead manually from the admin page
-- (for example a phone call, WhatsApp enquiry or walk-in), even if
-- their group does not include the Leads (CRM) tab. Viewing, editing
-- and deleting leads still requires the leads feature.

drop policy if exists "staff add leads manually" on public.leads;
create policy "staff add leads manually" on public.leads
  for insert to authenticated
  with check (public.current_staff_role() is not null);

grant insert on public.leads to authenticated;
