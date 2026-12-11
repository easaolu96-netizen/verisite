-- Verisite Phase 1: scans + rate_limits
-- Run this once in Supabase: Dashboard > SQL Editor > New query > paste > Run.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------
-- scans: one row per scan report
-- ---------------------------------------------------------------
create table if not exists public.scans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  url text not null,
  final_url text not null,
  platform text,
  seo_score smallint not null check (seo_score between 0 and 100),
  security_score smallint not null check (security_score between 0 and 100),
  results jsonb not null,
  is_unlocked boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists scans_user_id_created_at_idx on public.scans (user_id, created_at desc);
create index if not exists scans_created_at_idx on public.scans (created_at desc);

alter table public.scans enable row level security;

-- Logged-in users can read their own scans (used from Phase 2).
drop policy if exists "Users can read their own scans" on public.scans;
create policy "Users can read their own scans"
  on public.scans for select
  to authenticated
  using (auth.uid() = user_id);

-- Anonymous scans (user_id is null) are deliberately NOT given a public select policy.
-- A policy like "using (user_id is null)" would let anyone with the anon key list every
-- anonymous scan. Instead the server looks a scan up by its id with the service role key,
-- which gives "anyone who has the id can read it" without allowing listing.

-- No insert/update/delete policies: all writes go through the server with the service role key.

-- ---------------------------------------------------------------
-- rate_limits: scan counts per IP or user per hour
-- ---------------------------------------------------------------
create table if not exists public.rate_limits (
  key text not null,
  window_start timestamptz not null,
  count integer not null default 0,
  primary key (key, window_start)
);

alter table public.rate_limits enable row level security;
-- No policies at all: only the service role (server) can touch this table.

-- Atomically add one to the counter for (key, window) and return the new count.
create or replace function public.increment_rate_limit(p_key text, p_window_start timestamptz)
returns integer
language sql
security definer
set search_path = public
as $$
  insert into public.rate_limits (key, window_start, count)
  values (p_key, p_window_start, 1)
  on conflict (key, window_start)
  do update set count = public.rate_limits.count + 1
  returning count;
$$;

-- Only the server may call it.
revoke all on function public.increment_rate_limit(text, timestamptz) from public, anon, authenticated;
grant execute on function public.increment_rate_limit(text, timestamptz) to service_role;

-- Old windows are useless after an hour. Run this occasionally (or schedule it in Phase 4):
-- delete from public.rate_limits where window_start < now() - interval '1 day';
