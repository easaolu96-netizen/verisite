-- Verisite Phase 3: Paystack payments
-- Run this once in Supabase after 0002: Dashboard > SQL Editor > New query > paste > Run.

-- ---------------------------------------------------------------
-- payments: one row per Paystack charge (report unlocks and subscription charges)
-- ---------------------------------------------------------------
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  scan_id uuid references public.scans (id) on delete set null,
  paystack_reference text not null unique,
  -- Kobo. For a report unlock this is what we asked for; the webhook checks Paystack charged at least this.
  amount integer not null check (amount >= 0),
  currency text not null default 'NGN',
  type text not null check (type in ('report', 'subscription')),
  plan text check (plan in ('pro', 'agency')),
  email text not null,
  status text not null default 'pending' check (status in ('pending', 'success', 'failed')),
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

create index if not exists payments_user_id_idx on public.payments (user_id, created_at desc);
create index if not exists payments_scan_id_idx on public.payments (scan_id);

alter table public.payments enable row level security;

drop policy if exists "Users can read their own payments" on public.payments;
create policy "Users can read their own payments"
  on public.payments for select
  to authenticated
  using (auth.uid() = user_id);

-- No insert/update policies: only the server (service role) writes payments, and only the
-- signature-checked webhook marks one successful.

-- ---------------------------------------------------------------
-- profiles: the Paystack subscription behind a Pro/Agency plan
-- ---------------------------------------------------------------
alter table public.profiles add column if not exists paystack_customer_code text;
alter table public.profiles add column if not exists paystack_subscription_code text;
alter table public.profiles add column if not exists plan_renews_at timestamptz;

create index if not exists profiles_paystack_customer_code_idx on public.profiles (paystack_customer_code);
