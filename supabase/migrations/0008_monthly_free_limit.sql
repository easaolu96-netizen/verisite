-- Verisite: free plan is now 1 scan a month. The hourly cleanup must keep this month's
-- counters, otherwise the free scan would reset two days into the month.
-- Run this once in Supabase after 0007: Dashboard > SQL Editor > New query > paste > Run.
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

  -- Scan-limit counters: hourly ones are only needed for the current hour. Monthly ones
  -- (the free allowance) must last the whole month, or the free scan would reset early.
  delete from public.rate_limits
  where (key like 'month:%' and window_start < date_trunc('month', now(), 'UTC'))
     or (key not like 'month:%' and window_start < now() - interval '2 days');
  get diagnostics v_rl = row_count;

  return query select v_free, v_kept, v_rl;
end;
$$;
revoke all on function public.cleanup_old_data(integer, integer, text[]) from public, anon, authenticated;
grant execute on function public.cleanup_old_data(integer, integer, text[]) to service_role;
