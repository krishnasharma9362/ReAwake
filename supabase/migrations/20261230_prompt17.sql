-- Prompt 17 security migration. Idempotent: safe to run more than once.
-- Adds server rate-limit records, a deletion audit table with hashed email
-- only, a support sender IP column, and locks RLS down to own rows only.

-- 1. New tables (service role only, no client policies).
create table if not exists public.rate_events (
  id bigserial primary key,
  bucket text not null,
  key text not null,
  created_at timestamptz not null default now()
);
create index if not exists rate_events_lookup on public.rate_events (bucket, key, created_at desc);

create table if not exists public.account_deletions (
  id uuid primary key default gen_random_uuid(),
  email_hash text not null,
  deleted_at timestamptz not null default now()
);

-- 2. Support tickets: remember the sender IP for abuse limits.
alter table public.support_tickets add column if not exists sender_ip text;

-- 3. RLS on every app table.
alter table public.profiles enable row level security;
alter table public.entitlements enable row level security;
alter table public.wake_events enable row level security;
alter table public.referrals enable row level security;
alter table public.support_tickets enable row level security;
alter table public.promo_redemptions enable row level security;
alter table public.promo_codes enable row level security;
alter table public.rate_events enable row level security;
alter table public.account_deletions enable row level security;

-- 4. Remove every existing policy on these tables, so a wide old policy
-- (for example anon insert) cannot stay behind. Service role bypasses RLS,
-- so the Edge Functions keep working.
do $$
declare r record;
begin
  for r in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and tablename in (
        'profiles', 'entitlements', 'wake_events', 'referrals',
        'support_tickets', 'promo_redemptions', 'promo_codes',
        'rate_events', 'account_deletions'
      )
  loop
    execute format('drop policy if exists %I on %I.%I', r.policyname, r.schemaname, r.tablename);
  end loop;
end $$;

-- 5. Own rows only. No client write on money tables and no anon access.
create policy "profiles own read" on public.profiles
  for select using (auth.uid() = id);
create policy "profiles own insert" on public.profiles
  for insert with check (auth.uid() = id);
create policy "profiles own update" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

create policy "entitlements own read" on public.entitlements
  for select using (auth.uid() = user_id);

create policy "wake_events own read" on public.wake_events
  for select using (auth.uid() = user_id);
create policy "wake_events own insert" on public.wake_events
  for insert with check (auth.uid() = user_id);

create policy "referrals own read" on public.referrals
  for select using (auth.uid() = referrer_id or auth.uid() = referee_id);

create policy "support_tickets own read" on public.support_tickets
  for select using (auth.uid() = user_id);

create policy "promo_redemptions own read" on public.promo_redemptions
  for select using (auth.uid() = user_id);

-- promo_codes, rate_events and account_deletions have RLS on and no policy:
-- only the service role (Edge Functions) can read or write them.
