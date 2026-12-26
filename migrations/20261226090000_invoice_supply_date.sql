-- Invoices: date of supply + editable Supplier / VAT settings.
--
-- AES is NOT VAT registered yet (registration in progress), so invoice PDFs
-- are titled "INVOICE", print no TRN, and VAT defaults off. The single
-- invoice_settings row holds the supplier block printed on PDFs; when VAT
-- registration completes, set vat_registered = true and enter the VAT TRN
-- in Admin > Invoices > Supplier / VAT settings (no code change needed) and
-- PDFs become "TAX INVOICE" with the supplier TRN. Never enter the
-- Corporate Tax TRN as the VAT TRN.
--
-- Safe to run more than once (idempotent).

alter table public.invoices
  add column if not exists date_of_supply date;

-- New invoices default to no VAT until AES is VAT registered.
alter table public.invoices
  alter column vat_enabled set default false;

create table if not exists public.invoice_settings (
  id integer primary key check (id = 1),
  legal_name text not null default 'AES Edu Marketing Events Network (FZE)'
    check (char_length(legal_name) between 1 and 200),
  trading_name text check (trading_name is null or char_length(trading_name) <= 200),
  address text check (address is null or char_length(address) <= 600),
  licence_info text check (licence_info is null or char_length(licence_info) <= 300),
  vat_registered boolean not null default false,
  vat_trn text check (vat_trn is null or char_length(vat_trn) <= 40),
  updated_at timestamptz not null default now(),
  updated_by text
);

insert into public.invoice_settings
  (id, legal_name, trading_name, address, licence_info, vat_registered, vat_trn)
values
  (1, 'AES Edu Marketing Events Network (FZE)', 'AES Empowers',
   'A39, Ghoroob, Mirdiff, Dubai, UAE',
   'Licensed by Sharjah Research Technology and Innovation Park',
   false, '')
on conflict (id) do nothing;

alter table public.invoice_settings enable row level security;

drop policy if exists "invoices feature manage invoice settings"
  on public.invoice_settings;
create policy "invoices feature manage invoice settings"
  on public.invoice_settings
  for all to authenticated
  using (public.has_feature('invoices'))
  with check (public.has_feature('invoices'));

grant select, insert, update on public.invoice_settings to authenticated;
