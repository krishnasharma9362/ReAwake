# Owner deploy steps (no CLI needed)

Do all of this in the Supabase dashboard for your project, from your phone.

## 1. Run the migrations

1. Open your project in the Supabase dashboard.
2. Go to **SQL Editor**.
3. Run `supabase/migrations/20261229_prompt14.sql` first. Copy all of it,
   paste it into a new query, and run it.
4. Then run `supabase/migrations/20261230_prompt17.sql` the same way. Copy all
   of it, paste it into a new query, and run it.
5. Run both files again to confirm they are safe to run twice (no errors).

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
relative imports. Do this once per function, in this exact order:

1. Open **Edge Functions** in the Supabase dashboard.
2. For each name in the list below:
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
7. `rewarded-claim`

The function name must match the folder name exactly. The list above is the
only list of functions. Do not create a function called `_shared`.

Keep **Verify JWT** off for all seven functions. Each function checks the
caller's token itself where it needs an account.

## 4. Secrets (only these)

Supabase provides `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and
`SUPABASE_SERVICE_ROLE_KEY` to Edge Functions automatically. Do not set them.

Only set these if you turn on Play Integrity checks:

- `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON`
- `PLAY_INTEGRITY_PACKAGE_NAME` (for example `com.redevelops.rewakey`)
- `PLAY_INTEGRITY_ENFORCE` (set to `1` only after the two above work)

Set them under **Project Settings → Edge Functions → Secrets**.

With `PLAY_INTEGRITY_ENFORCE` not set, the server still rate-limits and caps
every claim, but it does not reject a device with a bad integrity result.
Set it to `1` after you test the two secrets, so bad devices are rejected.

## 5. Rewarded ad flow (what happens)

1. The app shows a rewarded ad (test ads in this build).
2. The ad grants its reward.
3. The app signs in the request and calls `rewarded-claim`.
4. The server checks: signed-in user, 5-minute cooldown, 8 claims per day,
   Play Integrity (when enforced), then adds 24 hours of Pro.
5. The server never lets ad rewards bank more than 3 days (72 hours) of Pro.
6. The app shows the server message, or the exact server error if it failed.

At public launch with live ads, add AdMob server-side verification (SSV):

1. In AdMob, open your rewarded ad unit → **Server-side verification**.
2. Set the SSV callback URL to a server endpoint you control that verifies
   the Google signature before granting. That endpoint is not part of this
   repo yet, so do not enable live rewarded ads before it exists.
3. The app already sends the signed-in user id as the SSV user id and the
   value `rewarded_pro` as custom data, so the callback can match the user.

## 6. Verify

- Sign in with Google, open Settings → Privacy choices, check the state.
- Open Settings → Refer & Earn. Copy your code. On a second account, enter
  the code in "Enter friend's code" and check the message.
- Watch one rewarded ad in Pro. You must see "24 hours of Pro added" and a
  new `entitlements` row with `source = rewarded`.
- Check the `rate_events` table for new rows after claims.
- Complete an alarm and check `wake_events` for `success = true`.
- Delete an account from Settings → Account & Data and check that
  `account_deletions` has one row with a hash only, and that the auth user
  and app rows are gone.
