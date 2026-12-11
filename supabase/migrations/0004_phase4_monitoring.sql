-- Verisite Phase 4: weekly monitoring + WhatsApp click counts
-- Run this once in Supabase after 0003: Dashboard > SQL Editor > New query > paste > Run.

-- ---------------------------------------------------------------
-- monitors: sites a Pro/Agency user wants rescanned every week
-- ---------------------------------------------------------------
create table if not exists public.monitors (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  url text not null,
  frequency text not null default 'weekly' check (frequency in ('weekly')),
  -- The scan the next rescan is compared against.
  last_scan_id uuid references public.scans (id) on delete set null,
  last_run_at timestamptz,
  last_alert_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, url)
);

-- The rescan job picks the monitors that have waited longest.
create index if not exists monitors_last_run_at_idx on public.monitors (last_run_at nulls first);

alter table public.monitors enable row level security;

drop policy if exists "Users can read their own monitors" on public.monitors;
create policy "Users can read their own monitors"
  on public.monitors for select
  to authenticated
  using (auth.uid() = user_id);

-- No insert/update/delete policies: the server adds and removes monitors with the service role,
-- after checking the user's plan.

-- ---------------------------------------------------------------
-- whatsapp_clicks: one row per "Fix this for me" click, for the admin stats page
-- ---------------------------------------------------------------
create table if not exists public.whatsapp_clicks (
  id bigint generated always as identity primary key,
  -- Null for the sample report.
  scan_id uuid references public.scans (id) on delete set null,
  placement text not null check (placement in ('banner', 'check')),
  created_at timestamptz not null default now()
);

create index if not exists whatsapp_clicks_created_at_idx on public.whatsapp_clicks (created_at desc);

-- RLS on with no policies: nobody can read or write this table except the server (service role).
alter table public.whatsapp_clicks enable row level security;
