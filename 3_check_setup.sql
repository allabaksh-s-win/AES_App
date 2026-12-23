-- Optional checks, run in SQL Editor after steps 1 and 2.
-- Tables that should exist (expect 5 rows)
select table_name from information_schema.tables
where table_schema = 'public' order by table_name;

-- Row-level security should be ON for all 5 tables (expect 5 rows, all true)
select relname, relrowsecurity from pg_class
where relnamespace = 'public'::regnamespace
  and relname in ('leads','lead_notes','posts','site_content','staff')
order by relname;
