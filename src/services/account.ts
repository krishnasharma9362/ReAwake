/**
 * Account deletion is server-only because the auth user must be removed with
 * a service key. The app shows an honest error until the owner deploys the
 * delete-account Edge Function.
 *
 * Retention on deletion (server-side contract):
 * - Remove profile, wake events, leaderboard row and entitlement rows.
 * - Keep only tax/legal records and a hashed email identifier to know the
 *   address was used before. No readable email or profile is retained.
 * - Local alarms, settings and sounds stay on this phone.
 */
export async function deleteAccount(): Promise<{ ok: boolean; message: string }> {
  return (await import("./backend")).deleteMyAccount();
}
