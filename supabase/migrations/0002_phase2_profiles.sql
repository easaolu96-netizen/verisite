-- Verisite Phase 2: profiles (one per logged-in user, holds their plan)
-- Run this once in Supabase after 0001: Dashboard > SQL Editor > New query > paste > Run.
-- Also in Supabase: Authentication > URL Configuration > Redirect URLs, add
--   http://localhost:3000/auth/callback   (and your live domain's /auth/callback later)

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  plan text not null default 'free' check (plan in ('free', 'pro', 'agency')),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "Users can read their own profile" on public.profiles;
create policy "Users can read their own profile"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id);

-- No insert/update policies: users must not be able to change their own plan.
-- Rows are created by the trigger below; plan changes come from the server (Phase 3 payments).

-- Make a profile as soon as someone signs up through the magic link.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, coalesce(new.email, ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Users who signed up before this migration ran.
insert into public.profiles (id, email)
select id, coalesce(email, '') from auth.users
on conflict (id) do nothing;
