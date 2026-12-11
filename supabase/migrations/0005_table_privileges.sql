-- Verisite: table permissions. Run this once in Supabase after 0001 to 0004.
--
-- Newer Supabase projects don't give their API roles access to tables you create with SQL.
-- Without this, every request fails with "permission denied for table ...".
-- These grants decide which tables a role may touch at all; Row Level Security (turned on in
-- 0001 to 0004) still decides which rows. Least access each:

-- The server (service role key). It writes everything and bypasses RLS on purpose.
grant usage on schema public to service_role;
grant select, insert, update, delete on public.scans, public.rate_limits, public.profiles,
  public.payments, public.monitors, public.whatsapp_clicks to service_role;
grant usage, select on all sequences in schema public to service_role;
grant execute on function public.increment_rate_limit(text, timestamptz) to service_role;

-- Logged-in users (publishable key + their session): read only, and RLS limits them to their own rows.
grant usage on schema public to authenticated;
grant select on public.scans, public.profiles, public.payments, public.monitors to authenticated;

-- Visitors who aren't logged in get no table access at all. The server reads reports for them.
revoke all on public.scans, public.rate_limits, public.profiles, public.payments,
  public.monitors, public.whatsapp_clicks from anon;
revoke execute on function public.increment_rate_limit(text, timestamptz) from anon, authenticated, public;
