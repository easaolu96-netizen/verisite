-- Verisite: owner admin dashboard (user status, last login, IP) and Pro-only plans.
-- Run this once in Supabase after 0005: Dashboard > SQL Editor > New query > paste > Run.

-- ---------------------------------------------------------------
-- profiles: what the admin dashboard shows and controls
-- ---------------------------------------------------------------
alter table public.profiles add column if not exists disabled boolean not null default false;
alter table public.profiles add column if not exists last_login_at timestamptz;
-- Recorded at login and on each scan, to spot abuse (many accounts from one address).
alter table public.profiles add column if not exists last_ip text;
alter table public.profiles add column if not exists last_seen_at timestamptz;

-- Agency is gone. Anyone who somehow has it becomes Pro, then only free/pro are allowed.
update public.profiles set plan = 'pro' where plan = 'agency';
alter table public.profiles drop constraint if exists profiles_plan_check;
alter table public.profiles add constraint profiles_plan_check check (plan in ('free', 'pro'));

update public.payments set plan = 'pro' where plan = 'agency';
alter table public.payments drop constraint if exists payments_plan_check;
alter table public.payments add constraint payments_plan_check check (plan in ('pro'));

-- ---------------------------------------------------------------
-- Scan counts per user, for the admin users table (one query instead of one per user)
-- ---------------------------------------------------------------
create or replace function public.admin_user_scan_counts()
returns table (user_id uuid, scans bigint, last_scan_at timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select s.user_id, count(*)::bigint, max(s.created_at)
  from public.scans s
  where s.user_id is not null
  group by s.user_id;
$$;

-- Only the server may call it. It reveals every account's activity.
revoke all on function public.admin_user_scan_counts() from public, anon, authenticated;
grant execute on function public.admin_user_scan_counts() to service_role;
