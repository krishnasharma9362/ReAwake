-- ReAwake initial backend schema
-- User-facing identity, consent, support, subscription entitlements and promo redemption.
-- Sensitive billing and promo operations remain server-side (service role / Edge Functions).

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    nullif(new.raw_user_meta_data ->> 'full_name', ''),
    nullif(new.raw_user_meta_data ->> 'avatar_url', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_reawake on auth.users;
create trigger on_auth_user_created_reawake
after insert on auth.users
for each row execute function public.handle_new_auth_user();

create table if not exists public.subscription_entitlements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id text not null,
  plan_code text not null,
  status text not null check (status in ('active','grace_period','expired','revoked','pending')),
  provider text not null check (provider in ('google_play','app_store','admin')),
  purchase_token_hash text,
  starts_at timestamptz,
  expires_at timestamptz,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists subscription_entitlements_user_status_idx
  on public.subscription_entitlements(user_id, status, expires_at);

drop trigger if exists subscription_entitlements_set_updated_at on public.subscription_entitlements;
create trigger subscription_entitlements_set_updated_at
before update on public.subscription_entitlements
for each row execute function public.set_updated_at();

create table if not exists public.promo_codes (
  id uuid primary key default gen_random_uuid(),
  code_hash text not null unique,
  plan_code text not null,
  max_redemptions integer check (max_redemptions is null or max_redemptions > 0),
  redemption_count integer not null default 0 check (redemption_count >= 0),
  starts_at timestamptz,
  expires_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.promo_redemptions (
  id uuid primary key default gen_random_uuid(),
  promo_code_id uuid not null references public.promo_codes(id),
  user_id uuid not null references auth.users(id) on delete cascade,
  redeemed_at timestamptz not null default now(),
  unique (promo_code_id, user_id)
);
create index if not exists promo_redemptions_user_idx
  on public.promo_redemptions(user_id, redeemed_at desc);

create table if not exists public.user_consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  consent_type text not null,
  policy_version text not null,
  granted boolean not null,
  recorded_at timestamptz not null default now(),
  metadata jsonb not null default '{}'::jsonb
);
create index if not exists user_consents_user_type_idx
  on public.user_consents(user_id, consent_type, recorded_at desc);

create table if not exists public.support_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  email text,
  category text not null,
  subject text not null,
  message text not null,
  status text not null default 'open' check (status in ('open','in_progress','resolved','closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists support_requests_user_idx
  on public.support_requests(user_id, created_at desc);

drop trigger if exists support_requests_set_updated_at on public.support_requests;
create trigger support_requests_set_updated_at
before update on public.support_requests
for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;
alter table public.subscription_entitlements enable row level security;
alter table public.promo_codes enable row level security;
alter table public.promo_redemptions enable row level security;
alter table public.user_consents enable row level security;
alter table public.support_requests enable row level security;

drop policy if exists "Users can read own profile" on public.profiles;
create policy "Users can read own profile" on public.profiles
for select to authenticated using (id = (select auth.uid()));

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile" on public.profiles
for update to authenticated using (id = (select auth.uid()))
with check (id = (select auth.uid()));

drop policy if exists "Users can read own consents" on public.user_consents;
create policy "Users can read own consents" on public.user_consents
for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "Users can record own consents" on public.user_consents;
create policy "Users can record own consents" on public.user_consents
for insert to authenticated with check (user_id = (select auth.uid()));

drop policy if exists "Users can create support requests" on public.support_requests;
create policy "Users can create support requests" on public.support_requests
for insert to authenticated with check (user_id = (select auth.uid()));

drop policy if exists "Users can read own support requests" on public.support_requests;
create policy "Users can read own support requests" on public.support_requests
for select to authenticated using (user_id = (select auth.uid()));

-- No client policies are created for entitlements, promo codes or redemptions.
-- These are accessed only through trusted server-side functions after verification.
