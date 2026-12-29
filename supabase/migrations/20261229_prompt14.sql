-- Idempotent migration: only adds what is genuinely missing on the live schema.
-- Safe to run more than once. Do not recreate or rename existing tables/columns.

create extension if not exists "pgcrypto";

-- profiles: add email opt-in columns if missing.
alter table public.profiles add column if not exists email_opt_in boolean not null default false;
alter table public.profiles add column if not exists email_opt_in_at timestamptz;

-- support_tickets: create only if absent.
create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  contact_email text not null,
  category text,
  subject text not null,
  message text not null,
  app_version text,
  status text not null default 'open',
  created_at timestamptz not null default now()
);

-- Enable RLS (no-op if already enabled).
alter table public.profiles enable row level security;
alter table public.entitlements enable row level security;
alter table public.wake_events enable row level security;
alter table public.referrals enable row level security;
alter table public.support_tickets enable row level security;
alter table public.promo_redemptions enable row level security;

-- Drop then create policies so re-running never fails on "already exists".
drop policy if exists "profiles own read" on public.profiles;
create policy "profiles own read" on public.profiles for select using (auth.uid() = id);

drop policy if exists "profiles own insert" on public.profiles;
create policy "profiles own insert" on public.profiles for insert with check (auth.uid() = id);

drop policy if exists "profiles own update" on public.profiles;
create policy "profiles own update" on public.profiles for update using (auth.uid() = id);

drop policy if exists "entitlements own read" on public.entitlements;
create policy "entitlements own read" on public.entitlements for select using (auth.uid() = user_id);

drop policy if exists "wake_events own insert" on public.wake_events;
create policy "wake_events own insert" on public.wake_events for insert with check (auth.uid() = user_id);

drop policy if exists "wake_events own read" on public.wake_events;
create policy "wake_events own read" on public.wake_events for select using (auth.uid() = user_id);

drop policy if exists "referrals own read" on public.referrals;
create policy "referrals own read" on public.referrals for select using (auth.uid() = referrer_id or auth.uid() = referee_id);

drop policy if exists "support_tickets own read" on public.support_tickets;
create policy "support_tickets own read" on public.support_tickets for select using (auth.uid() = user_id);

drop policy if exists "promo_redemptions own read" on public.promo_redemptions;
create policy "promo_redemptions own read" on public.promo_redemptions for select using (auth.uid() = user_id);
