-- AES Empowers CRM: tables + row-level security (runs on every deploy via Amplify)

create extension if not exists pgcrypto;

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  name text not null check (char_length(name) between 1 and 120),
  email text check (email is null or char_length(email) <= 200),
  phone text check (phone is null or char_length(phone) <= 40),
  interest text check (interest is null or char_length(interest) <= 80),
  message text check (message is null or char_length(message) <= 2000),
  status text not null default 'new'
    check (status in ('new','contacted','qualified','demo_booked','won','lost')),
  assigned_to text,
  follow_up_date date,
  source_page text,
  referrer text,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  consent boolean not null default false,
  constraint leads_contact_check check (email is not null or phone is not null)
);

create table if not exists public.lead_notes (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.leads(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 4000),
  author text,
  created_at timestamptz not null default now()
);

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  post_date date not null default current_date,
  title text not null check (char_length(title) between 1 and 200),
  body text check (body is null or char_length(body) <= 20000),
  image_url text check (image_url is null or char_length(image_url) <= 1000),
  published boolean not null default true
);

create table if not exists public.site_content (
  key text primary key check (char_length(key) between 1 and 100),
  value text not null default '' check (char_length(value) <= 20000),
  updated_at timestamptz not null default now(),
  updated_by text
);

-- Staff are identified by their Better Auth user id (auth.uid()), not by email
create table if not exists public.staff (
  user_id text primary key,
  email text not null,
  role text not null default 'content'
    check (role in ('super_admin','admin','content','staff'))
);

alter table public.leads enable row level security;
alter table public.lead_notes enable row level security;
alter table public.posts enable row level security;
alter table public.site_content enable row level security;
alter table public.staff enable row level security;

-- Staff can read only their own staff row. This also lets the policies below check staff status.
drop policy if exists "staff read own row" on public.staff;
create policy "staff read own row" on public.staff
  for select to authenticated using (user_id = (select auth.uid()));

-- Website visitors can submit a lead (insert only, never read)
drop policy if exists "public can submit lead" on public.leads;
create policy "public can submit lead" on public.leads
  for insert to anon, authenticated with check (true);

drop policy if exists "staff manage leads" on public.leads;
drop policy if exists "admin manage leads" on public.leads;
create policy "admin manage leads" on public.leads
  for all to authenticated
  using (exists (select 1 from public.staff s where s.user_id = (select auth.uid()) and s.role in ('super_admin','admin')))
  with check (exists (select 1 from public.staff s where s.user_id = (select auth.uid()) and s.role in ('super_admin','admin')));

drop policy if exists "staff manage notes" on public.lead_notes;
drop policy if exists "admin manage notes" on public.lead_notes;
create policy "admin manage notes" on public.lead_notes
  for all to authenticated
  using (exists (select 1 from public.staff s where s.user_id = (select auth.uid()) and s.role in ('super_admin','admin')))
  with check (exists (select 1 from public.staff s where s.user_id = (select auth.uid()) and s.role in ('super_admin','admin')));

-- Public website reads published posts and site content; only staff change them
drop policy if exists "public reads published posts" on public.posts;
create policy "public reads published posts" on public.posts
  for select to anon, authenticated using (published = true);

drop policy if exists "staff manage posts" on public.posts;
drop policy if exists "content manage posts" on public.posts;
create policy "content manage posts" on public.posts
  for all to authenticated
  using (exists (select 1 from public.staff s where s.user_id = (select auth.uid()) and s.role in ('super_admin','admin','content','staff')))
  with check (exists (select 1 from public.staff s where s.user_id = (select auth.uid()) and s.role in ('super_admin','admin','content','staff')));

drop policy if exists "anyone can read content" on public.site_content;
create policy "anyone can read content" on public.site_content
  for select to anon, authenticated using (true);

drop policy if exists "staff manage content" on public.site_content;
drop policy if exists "content manage content" on public.site_content;
create policy "content manage content" on public.site_content
  for all to authenticated
  using (exists (select 1 from public.staff s where s.user_id = (select auth.uid()) and s.role in ('super_admin','admin','content','staff')))
  with check (exists (select 1 from public.staff s where s.user_id = (select auth.uid()) and s.role in ('super_admin','admin','content','staff')));

-- Table permissions (needed in addition to the policies)
grant insert on public.leads to anon, authenticated;
grant select, insert, update, delete on public.leads, public.lead_notes, public.posts, public.site_content to authenticated;
grant select on public.posts, public.site_content to anon;
grant select on public.staff to authenticated;
