create extension if not exists "pgcrypto";

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  referral_code text unique,
  referred_by text,
  email_opt_in boolean not null default false,
  email_opt_in_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.entitlements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  source text not null,
  label text,
  plan_id text,
  code text,
  starts_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.wake_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  event_at timestamptz not null default now(),
  alarm_id text,
  missions text[] not null default '{}',
  snooze_count integer not null default 0,
  mission_seconds integer
);

create table if not exists public.referrals (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references auth.users(id) on delete cascade,
  referred_id uuid not null references auth.users(id) on delete cascade,
  code text not null,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  qualified_at timestamptz
);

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

create table if not exists public.promo_codes (
  code text primary key,
  granted_days integer not null default 30,
  active boolean not null default true,
  expires_at timestamptz,
  usage_limit integer,
  used_count integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.promo_redemptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  code text not null references public.promo_codes(code),
  granted_days integer not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  unique (user_id, code)
);

alter table public.profiles enable row level security;
alter table public.entitlements enable row level security;
alter table public.wake_events enable row level security;
alter table public.referrals enable row level security;
alter table public.support_tickets enable row level security;

create policy "profiles own read" on public.profiles for select using (auth.uid() = id);
create policy "entitlements own read" on public.entitlements for select using (auth.uid() = user_id);
create policy "wake_events own insert" on public.wake_events for insert with check (auth.uid() = user_id);
create policy "referrals own read" on public.referrals for select using (auth.uid() = referrer_id or auth.uid() = referred_id);

update public.profiles
set referral_code = 'RAW' || upper(substr(md5(id::text), 1, 4))
where referral_code is null;

create policy "profiles own insert" on public.profiles for insert with check (auth.uid() = id);
create policy "profiles own update" on public.profiles for update using (auth.uid() = id);
