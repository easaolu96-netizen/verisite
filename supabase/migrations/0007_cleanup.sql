-- Verisite: automatic cleanup, to keep the database small on Supabase's free plan.
-- Free reports are deleted 24 hours after the scan. Pro, owner and paid-for reports after 30 days.
-- Usage numbers for the admin dashboard are kept as small counters, so deleting reports
-- doesn't wipe them out.
-- Run this once in Supabase after 0006: Dashboard > SQL Editor > New query > paste > Run.

-- ---------------------------------------------------------------
-- Counters that survive cleanup
-- ---------------------------------------------------------------
create table if not exists public.usage_daily (
  day date primary key,
  scans integer not null default 0
);
alter table public.usage_daily enable row level security;
-- No policies: only the server (service role) touches it.
grant select, insert, update, delete on public.usage_daily to service_role;
revoke all on public.usage_daily from anon, authenticated;

alter table public.profiles add column if not exists scan_count integer not null default 0;
alter table public.profiles add column if not exists last_scan_at timestamptz;

-- Start the counters from the scans that exist today.
insert into public.usage_daily (day, scans)
select (created_at at time zone 'utc')::date, count(*)
from public.scans
group by 1
on conflict (day) do update set scans = excluded.scans;

update public.profiles p
set scan_count = s.n, last_scan_at = s.last_at
from (select user_id, count(*)::int as n, max(created_at) as last_at from public.scans where user_id is not null group by user_id) s
where s.user_id = p.id;

-- Called by the server after every saved scan.
create or replace function public.record_scan(p_user uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.usage_daily (day, scans)
  values ((now() at time zone 'utc')::date, 1)
  on conflict (day) do update set scans = public.usage_daily.scans + 1;
  if p_user is not null then
    update public.profiles set scan_count = scan_count + 1, last_scan_at = now() where id = p_user;
  end if;
end;
$$;
revoke all on function public.record_scan(uuid) from public, anon, authenticated;
grant execute on function public.record_scan(uuid) to service_role;

-- The admin users table now reads the counters instead of counting reports that may be gone.
create or replace function public.admin_user_scan_counts()
returns table (user_id uuid, scans bigint, last_scan_at timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, p.scan_count::bigint, p.last_scan_at
  from public.profiles p
  where p.scan_count > 0;
$$;
revoke all on function public.admin_user_scan_counts() from public, anon, authenticated;
grant execute on function public.admin_user_scan_counts() to service_role;

-- ---------------------------------------------------------------
-- The cleanup itself. The server calls it every hour.
-- ---------------------------------------------------------------
create or replace function public.cleanup_old_data(p_free_hours integer, p_keep_days integer, p_owner_emails text[])
returns table (free_deleted integer, kept_deleted integer, rate_limits_deleted integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_free integer;
  v_kept integer;
  v_rl integer;
begin
  -- Free reports: logged-out scans and scans by free accounts that nobody paid for.
  -- A report someone is paying for right now is left alone, so the unlock can't miss it.
  delete from public.scans s
  where s.created_at < now() - make_interval(hours => p_free_hours)
    and not s.is_unlocked
    and (
      s.user_id is null
      or exists (
        select 1 from public.profiles p
        where p.id = s.user_id and p.plan = 'free' and lower(p.email) <> all (p_owner_emails)
      )
      or not exists (select 1 from public.profiles p where p.id = s.user_id)
    )
    and not exists (
      select 1 from public.payments pay
      where pay.scan_id = s.id and pay.status = 'pending' and pay.created_at > now() - interval '2 hours'
    );
  get diagnostics v_free = row_count;

  -- Everything else (Pro, owner, paid-for reports) after p_keep_days.
  delete from public.scans s where s.created_at < now() - make_interval(days => p_keep_days);
  get diagnostics v_kept = row_count;

  -- Scan-limit counters are only needed for the current day or hour.
  delete from public.rate_limits where window_start < now() - interval '2 days';
  get diagnostics v_rl = row_count;

  return query select v_free, v_kept, v_rl;
end;
$$;
revoke all on function public.cleanup_old_data(integer, integer, text[]) from public, anon, authenticated;
grant execute on function public.cleanup_old_data(integer, integer, text[]) to service_role;
