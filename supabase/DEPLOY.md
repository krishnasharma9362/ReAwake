# Owner deploy steps (no CLI needed)

Do all of this in the Supabase dashboard for your project.

## 1. Run the migration

1. Open your project in the Supabase dashboard.
2. Go to **SQL Editor**.
3. Open `supabase/migrations/20261229_prompt14.sql` from this repo, copy all of it, paste it into a new query, and run it.
4. Run it again to confirm it is safe to run twice (no errors).

## 2. Create promo code hashes (if you use promo codes)

Promo codes are stored hashed. To add a code, insert a row into `promo_codes`
with `code_hash` = SHA-256 of the code after trimming and upper-casing it.
Example for code `WELCOME7`:

```sql
insert into public.promo_codes (code_hash, reward_days, max_uses, active)
values (encode(digest('WELCOME7', 'sha256'), 'hex'), 7, 100, true);
```

## 3. Deploy each Edge Function

Each function is one self-contained file. There are no shared files and no
relative imports. Do this once per function, in this order:

1. Open **Edge Functions** in the Supabase dashboard.
2. For each name in the list below, do these steps:
   - Open the function with that name. If it does not exist, click
     **Deploy a new function**, then **Via Editor**, and type the same name.
   - Select all of the code in the editor and delete it.
   - Open `supabase/functions/<name>/index.ts` from this repo, copy all of it,
     and paste it into the editor.
   - Click **Deploy**.
   - Wait for the green **Deployed** message before you go to the next name.

Use these exact names, in this order:

1. `redeem-code`
2. `referral-qualify`
3. `delete-account`
4. `support-ticket`
5. `email-consent`
6. `play-integrity-verify`

The function name must match the folder name exactly. The list above is the
only list of functions. Do not create a function called `_shared`.

## 4. Extra secrets (only these)

Supabase provides `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and
`SUPABASE_SERVICE_ROLE_KEY` to Edge Functions automatically. Do not set them.

Only set these if you use Play Integrity:

- `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON`
- `PLAY_INTEGRITY_PACKAGE_NAME`

Set them under **Project Settings → Edge Functions → Secrets**.

## 5. Verify

- Sign in with Google, open Settings → Redeem code, enter a promo code.
- Check the `entitlements` table for a new row.
- Complete an alarm and check `wake_events` for `success = true`.
