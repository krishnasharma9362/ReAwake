# ReAwake

ReAwake is the Redevelops alarm application.

## Project layout

- The React Native / Expo application and native Android alarm module are maintained at the repository root.
- Supabase migrations are stored in `supabase/migrations`.
- Do not put Supabase service-role keys, Google Play service-account credentials, App Store credentials, or signing keys in the repository.

## Backend

The initial migration creates:

- `profiles`: one profile per Supabase Auth user, created automatically after signup.
- `subscription_entitlements`: verified subscription state. Client access is intentionally blocked; trusted server functions must write this table.
- `promo_codes` and `promo_redemptions`: promo-code records and redemption history. These are server-side only.
- `user_consents`: versioned consent records belonging to each user.
- `support_requests`: authenticated users' support tickets.

Row Level Security is enabled on every table. The initial policies allow users to read/update only their own profile, read/record their own consent, and create/read their own support requests. No client policies are created for subscription or promo-code tables.

## Development status

The Supabase project is provisioned and the initial schema migration has been applied. The complete mobile source archive still needs to be pushed to this repository; do not treat this backend-only commit as the full application upload.

## Next backend work

1. Configure Supabase Auth providers and redirect URLs.
2. Add secure Edge Functions for Google Play purchase verification and promo-code redemption.
3. Add subscription lifecycle handling and tests.
4. Wire the app's auth/profile flows to Supabase.
5. Add environment-specific configuration without committing secrets.
