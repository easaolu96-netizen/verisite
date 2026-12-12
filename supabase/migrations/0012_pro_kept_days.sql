-- Verisite: a Pro or owner account's reports are now kept for however many days the owner sets
-- for Pro in /admin (pro_days), instead of a fixed 30. A one-off paid report unlock, for an
-- account that isn't currently Pro or the owner, still keeps the fixed p_keep_days.
-- Run this once in Supabase after 0011: Dashboard > SQL Editor > New query > paste > Run.

drop function if exists public.cleanup_old_data(integer, integer, text[]);

create or replace function public.cleanup_old_data(p_free_hours integer, p_keep_days integer, p_pro_days integer, p_owner_emails text[])
returns table (free_deleted integer, kept_deleted integer, rate_limits_deleted integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_free integer;
  v_pro integer;
  v_paid integer;
  v_rl integer;
begin
  update public.profiles set plan = 'free'
  where plan = 'pro' and (pro_until is null or pro_until < now());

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

  -- A currently-Pro or owner account's own reports: kept p_pro_days (the owner's /admin setting).
  delete from public.scans s
  where s.created_at < now() - make_interval(days => p_pro_days)
    and exists (
      select 1 from public.profiles p
      where p.id = s.user_id and (p.plan = 'pro' or lower(p.email) = any (p_owner_emails))
    );
  get diagnostics v_pro = row_count;

  -- A one-off paid report unlock, for anyone not currently Pro or the owner: kept p_keep_days.
  delete from public.scans s
  where s.created_at < now() - make_interval(days => p_keep_days)
    and s.is_unlocked
    and not exists (
      select 1 from public.profiles p
      where p.id = s.user_id and (p.plan = 'pro' or lower(p.email) = any (p_owner_emails))
    );
  get diagnostics v_paid = row_count;

  -- Scan-limit counters: hourly ones are only needed for the current hour. Monthly ones
  -- (the free allowance) must last the whole month, or the free scan would reset early.
  delete from public.rate_limits
  where (key like 'month:%' and window_start < date_trunc('month', now(), 'UTC'))
     or (key not like 'month:%' and window_start < now() - interval '2 days');
  get diagnostics v_rl = row_count;

  return query select v_free, v_pro + v_paid, v_rl;
end;
$$;
revoke all on function public.cleanup_old_data(integer, integer, integer, text[]) from public, anon, authenticated;
grant execute on function public.cleanup_old_data(integer, integer, integer, text[]) to service_role;
