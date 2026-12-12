-- Verisite: the owner sets how many days one Pro payment lasts and how many scans Pro gets a day.
-- Run this once in Supabase after 0010: Dashboard > SQL Editor > New query > paste > Run.

-- Starting values (the owner changes them in /admin).
insert into public.settings (key, value) values
  ('pro_days', '30'::jsonb),
  ('pro_scans_per_day', '50'::jsonb)
on conflict (key) do nothing;

-- Each Pro payment remembers the days it was bought with, so changing the setting later never
-- changes what someone already paid for.
alter table public.payments add column if not exists pro_days integer check (pro_days between 1 and 365);

-- Same as 0009, except the days come from the payment itself when it has them.
create or replace function public.complete_pro_payment(p_reference text, p_days integer, p_paid_at timestamptz)
returns timestamptz
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid;
  v_days integer;
  v_until timestamptz;
begin
  update public.payments
  set status = 'success', paid_at = coalesce(p_paid_at, now())
  where paystack_reference = p_reference and type = 'pro' and status = 'pending' and user_id is not null
  returning user_id, coalesce(pro_days, p_days) into v_user, v_days;
  if v_user is null then
    return null;
  end if;

  update public.profiles
  set plan = 'pro',
      pro_until = greatest(coalesce(pro_until, now()), now()) + make_interval(days => v_days)
  where id = v_user
  returning pro_until into v_until;
  return v_until;
end;
$$;
revoke all on function public.complete_pro_payment(text, integer, timestamptz) from public, anon, authenticated;
grant execute on function public.complete_pro_payment(text, integer, timestamptz) to service_role;
