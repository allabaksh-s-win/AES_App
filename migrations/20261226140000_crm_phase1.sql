-- AES CRM Phase 1: richer lead records (client, opportunity, commercial).
--
-- Run once in the Amplify SQL Editor (production branch), like the Invoices
-- setup. Safe to run again: every statement is idempotent.
--
-- What it does:
-- * Adds client / opportunity / commercial columns to public.leads.
-- * Widens the status check to also allow 'interested' and
--   'connect_future' (Connect in future). Existing statuses are unchanged.
-- * Adds indexes for the new CRM filters.
-- * Does NOT touch row-level security: the existing leads policies
--   (public insert of a fresh lead, staff manual insert, and
--   has_feature('leads') manage) already cover the new columns, so no
--   access is widened.
--
-- Until this SQL is run, the admin still works: it saves the core lead
-- fields and shows "Run CRM setup SQL to save commercial details".

alter table public.leads
  add column if not exists company_name text
    check (company_name is null or char_length(company_name) <= 200),
  add column if not exists designation text
    check (designation is null or char_length(designation) <= 120),
  add column if not exists lead_source text
    check (lead_source is null or char_length(lead_source) <= 80),
  add column if not exists business_vertical text
    check (business_vertical is null or business_vertical in (
      'EdTech', 'Community Clubs & Chapters', 'Events & Marketing',
      'Milestones', 'Podcast Chai Shai', 'Web Services', 'Ventures',
      'CSR', 'Other')),
  add column if not exists project_package text
    check (project_package is null or char_length(project_package) <= 200),
  add column if not exists lead_temperature text
    check (lead_temperature is null or lead_temperature in ('hot', 'warm', 'cold')),
  add column if not exists sales_stage text
    check (sales_stage is null or sales_stage in (
      'new_lead', 'contacted', 'interested', 'qualified', 'demo_booked',
      'connect_future', 'won', 'lost')),
  add column if not exists original_package_price numeric(14,2)
    check (original_package_price is null or original_package_price >= 0),
  add column if not exists quoted_amount numeric(14,2)
    check (quoted_amount is null or quoted_amount >= 0),
  add column if not exists final_confirmed_amount numeric(14,2)
    check (final_confirmed_amount is null or final_confirmed_amount >= 0),
  add column if not exists amount_received numeric(14,2)
    check (amount_received is null or amount_received >= 0),
  add column if not exists payment_terms text
    check (payment_terms is null or payment_terms in ('full', 'instalments', 'recurring')),
  add column if not exists payment_due_date date,
  add column if not exists instalment_count integer
    check (instalment_count is null or (instalment_count >= 1 and instalment_count <= 60)),
  add column if not exists instalment_amount numeric(14,2)
    check (instalment_amount is null or instalment_amount >= 0);

-- Outstanding (final - received) and discount (original - final) are
-- worked out in the admin from the amounts above, so they can never
-- disagree with the money recorded. No stored columns for them.

-- Widen the status check: drop whichever existing check constraint limits
-- status to the old list (its name may differ between environments), then
-- add the new one. The contact check (email/phone) is not touched.
do $$
declare
  c record;
begin
  for c in
    select conname
    from pg_constraint
    where conrelid = 'public.leads'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) like '%demo_booked%'
      and pg_get_constraintdef(oid) not like '%interested%'
  loop
    execute format('alter table public.leads drop constraint %I', c.conname);
  end loop;
end $$;

do $$
begin
  alter table public.leads
    add constraint leads_status_check
    check (status in ('new', 'contacted', 'interested', 'qualified',
                      'demo_booked', 'connect_future', 'won', 'lost'));
exception
  when duplicate_object then null;
end $$;

create index if not exists leads_status_idx on public.leads (status);
create index if not exists leads_business_vertical_idx on public.leads (business_vertical);
create index if not exists leads_lead_temperature_idx on public.leads (lead_temperature);
create index if not exists leads_sales_stage_idx on public.leads (sales_stage);
create index if not exists leads_payment_due_date_idx on public.leads (payment_due_date);
create index if not exists leads_follow_up_date_idx on public.leads (follow_up_date);
