-- Verisite: Pro is now a one-time payment that lasts 30 days (no automatic renewal).
-- Paying again adds 30 more days on top of whatever is left.
-- Run this once in Supabase after 0008: Dashboard > SQL Editor > New query > paste > Run.

-- When the current Pro period ends. Pro only counts while this is in the future.
alter table public.profiles add column if not exists pro_until timestamptz;

-- Anyone already on Pro from the old monthly plan keeps it until their paid month runs out.
update public.profiles
set pro_until = coalesce(plan_renews_at, now() + interval '30 days')
where plan = 'pro' and pro_until is null;

-- A new kind of payment: the 30-day Pro pass. 'subscription' stays for old rows.
alter table public.payments drop constraint if exists payments_type_check;
alter table public.payments add constraint payments_type_check check (type in ('report', 'subscription', 'pro'));

-- Marks a pending Pro payment as paid AND adds the days, in one transaction. If either part
-- fails, neither happens and Paystack's retry tries again. If the payment was already marked
-- paid (a repeated webhook), nothing is added twice. Days are added to what's left, or to now
-- if Pro already ended. Returns the new end date, or null when there was nothing to do.
create or replace function public.complete_pro_payment(p_reference text, p_days integer, p_paid_at timestamptz)
returns timestamptz
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid;
  v_until timestamptz;
begin
  update public.payments
  set status = 'success', paid_at = coalesce(p_paid_at, now())
  where paystack_reference = p_reference and type = 'pro' and status = 'pending' and user_id is not null
  returning user_id into v_user;
  if v_user is null then
    return null;
  end if;

  update public.profiles
  set plan = 'pro',
      pro_until = greatest(coalesce(pro_until, now()), now()) + make_interval(days => p_days)
  where id = v_user
  returning pro_until into v_until;
  return v_until;
end;
$$;
revoke all on function public.complete_pro_payment(text, integer, timestamptz) from public, anon, authenticated;
grant execute on function public.complete_pro_payment(text, integer, timestamptz) to service_role;

-- The hourly cleanup now also ends Pro for accounts whose 30 days are up, before deciding
-- which reports count as free. Everything else is unchanged from 0008.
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
