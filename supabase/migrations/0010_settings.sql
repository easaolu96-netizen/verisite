-- Verisite: settings the owner changes from /admin (for now, the Pro price).
-- Run this once in Supabase after 0009: Dashboard > SQL Editor > New query > paste > Run.

create table if not exists public.settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

-- Locked to the public: only the server (service role) reads and writes settings,
-- and only after checking the owner is the one asking.
alter table public.settings enable row level security;
revoke all on public.settings from anon, authenticated;
grant select, insert, update on public.settings to service_role;

-- Start at the current price: ₦15,000 (in kobo).
insert into public.settings (key, value) values ('pro_price_kobo', '1500000'::jsonb)
on conflict (key) do nothing;
