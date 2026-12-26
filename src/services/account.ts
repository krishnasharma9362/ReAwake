import { deleteMyAccount } from "./backend";

/**
 * Account deletion is server-only because the auth user must be removed with
 * a service key. The app shows an honest error until the owner deploys the
 * delete-account Edge Function.
 */
export async function deleteAccount(): Promise<{ ok: boolean; message: string }> {
  return deleteMyAccount();
}
