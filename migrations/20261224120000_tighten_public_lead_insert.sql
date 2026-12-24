-- Visitors may only create a fresh, consented lead
drop policy if exists "public can submit lead" on public.leads;
create policy "public can submit lead" on public.leads
  for insert to anon, authenticated
  with check (status = 'new' and assigned_to is null and follow_up_date is null and consent = true);
