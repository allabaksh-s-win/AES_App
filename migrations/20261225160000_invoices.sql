-- Invoices module for the AES admin.
--
-- Access: new `invoices` feature permission, enforced by RLS through
-- public.has_feature('invoices') like every other tab.
--   super_admin  always (has_feature returns true)
--   admin        role default now includes invoices (see has_feature below);
--                admins with an explicit permissions list get 'invoices'
--                appended by the UPDATE at the end of this file
--   content/staff  no invoices unless the Super Admin ticks it for them
--
-- Design notes:
-- * Line items are stored as jsonb on the invoice row
--   ([{"description": "...", "qty": 1, "rate": 100}, ...]). The admin
--   backend bridge has no joins/transactions, so one row per invoice keeps
--   create/edit atomic and simple. Totals are computed in the browser and
--   stored denormalised (subtotal/discount/vat/total) for reporting.
-- * Payments are separate rows so an invoice can be paid in parts.
--   Payment proof / VAT receipt files (PDF or image, stored as a data URL
--   like photo uploads) live in their own table so listing invoices and
--   payments does not drag large files along.
-- * Stored status is only 'draft' or 'sent'. Partially Paid / Paid /
--   Overdue are derived in the admin from payments + due date, so they
--   can never disagree with the money recorded.
-- * invoice_number is unique; the admin generates AES-YYYY-NNNN from the
--   highest existing number for the year and retries on a clash.

create extension if not exists pgcrypto;

create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  invoice_number text not null unique
    check (invoice_number ~ '^AES-[0-9]{4}-[0-9]{4,}$'),
  client_name text not null check (char_length(client_name) between 1 and 160),
  client_email text check (client_email is null or char_length(client_email) <= 200),
  client_phone text check (client_phone is null or char_length(client_phone) <= 40),
  client_company text check (client_company is null or char_length(client_company) <= 200),
  client_address text check (client_address is null or char_length(client_address) <= 600),
  client_trn text check (client_trn is null or char_length(client_trn) <= 40),
  items jsonb not null default '[]'::jsonb,
  currency text not null default 'AED' check (currency = 'AED'),
  discount_amount numeric(14,2) not null default 0 check (discount_amount >= 0),
  vat_enabled boolean not null default true,
  vat_rate numeric(5,2) not null default 5 check (vat_rate >= 0 and vat_rate <= 100),
  subtotal numeric(14,2) not null default 0 check (subtotal >= 0),
  vat_amount numeric(14,2) not null default 0 check (vat_amount >= 0),
  total numeric(14,2) not null default 0 check (total >= 0),
  issue_date date not null default current_date,
  due_date date,
  status text not null default 'draft' check (status in ('draft', 'sent')),
  notes text check (notes is null or char_length(notes) <= 4000),
  created_by text
);

create table if not exists public.invoice_payments (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  created_at timestamptz not null default now(),
  amount numeric(14,2) not null check (amount > 0),
  paid_on date not null default current_date,
  method text not null default 'bank'
    check (method in ('bank', 'cash', 'card', 'other')),
  reference text check (reference is null or char_length(reference) <= 300),
  created_by text
);

create table if not exists public.invoice_payment_proofs (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references public.invoice_payments(id) on delete cascade,
  created_at timestamptz not null default now(),
  file_name text check (file_name is null or char_length(file_name) <= 300),
  mime_type text check (mime_type is null or char_length(mime_type) <= 100),
  -- Base64 data URL, capped at about 2 MB of text (~1.5 MB file).
  data_url text not null check (char_length(data_url) <= 2100000)
);

create index if not exists invoices_issue_date_idx on public.invoices (issue_date desc);
create index if not exists invoice_payments_invoice_idx on public.invoice_payments (invoice_id);
create index if not exists invoice_payment_proofs_payment_idx on public.invoice_payment_proofs (payment_id);

alter table public.invoices enable row level security;
alter table public.invoice_payments enable row level security;
alter table public.invoice_payment_proofs enable row level security;

drop policy if exists "invoices feature manage invoices" on public.invoices;
create policy "invoices feature manage invoices" on public.invoices
  for all to authenticated
  using (public.has_feature('invoices'))
  with check (public.has_feature('invoices'));

drop policy if exists "invoices feature manage payments" on public.invoice_payments;
create policy "invoices feature manage payments" on public.invoice_payments
  for all to authenticated
  using (public.has_feature('invoices'))
  with check (public.has_feature('invoices'));

drop policy if exists "invoices feature manage proofs" on public.invoice_payment_proofs;
create policy "invoices feature manage proofs" on public.invoice_payment_proofs
  for all to authenticated
  using (public.has_feature('invoices'))
  with check (public.has_feature('invoices'));

grant select, insert, update, delete
  on public.invoices, public.invoice_payments, public.invoice_payment_proofs
  to authenticated;

-- Role defaults: admin now includes invoices. (Super Admin always has
-- every feature; content/staff still get content + posts only.)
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
      when role = 'admin' then feature in ('leads', 'content', 'posts', 'invoices')
      else feature in ('content', 'posts')
    end
    from public.staff
    where user_id = (select auth.uid())
    limit 1
  ), false)
$$;

revoke all on function public.has_feature(text) from public;
grant execute on function public.has_feature(text) to authenticated;

-- Admins who already have an explicit tick-list (permissions is not null)
-- would otherwise miss the new tab: append 'invoices' for them once.
update public.staff
set permissions = array_append(permissions, 'invoices')
where role = 'admin'
  and permissions is not null
  and not ('invoices' = any (permissions));
