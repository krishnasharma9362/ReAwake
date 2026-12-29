# Owner deploy steps

1. Install the Supabase CLI.
2. Run `supabase link --project-ref <project-ref>`.
3. Apply `supabase/migrations/20261229_prompt14.sql` in the SQL editor or with `supabase db push`.
4. Set secrets:
   - `supabase secrets set SUPABASE_SERVICE_ROLE_KEY=...`
   - `supabase secrets set SUPABASE_ANON_KEY=...`
   - `supabase secrets set SUPABASE_URL=...`
   - Optional Play Integrity: `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON=...` and `PLAY_INTEGRITY_PACKAGE_NAME=...`
5. Deploy each function:
   - `supabase functions deploy redeem-code`
   - `supabase functions deploy referral-qualify`
   - `supabase functions deploy delete-account`
   - `supabase functions deploy support-ticket`
   - `supabase functions deploy email-consent`
   - `supabase functions deploy play-integrity-verify`
6. Verify client calls use the same names and payloads documented in `src/services`.
