import type { Account } from "../types";

/**
 * Account sign-in is optional. ReAwake's alarm, missions and focus timer work
 * without any account or network.
 *
 * TODO(owner): replace `mockAuthService` with Supabase Auth.
 * The UI only knows this interface, so no screen changes are needed later.
 */
export type AuthProvider = "google" | "apple";

export interface AuthResult {
  status: "success" | "unavailable" | "cancelled";
  message: string;
  account?: Account;
  /** True means this is a local preview, not a real provider account. */
  preview: boolean;
}

export interface AuthService {
  id: "mock" | "supabase";
  configured: boolean;
  signInWith(provider: AuthProvider): Promise<AuthResult>;
  signOut(): Promise<void>;
}

/**
 * Local preview provider. It never contacts Google or Apple and never creates
 * a password or token. The account is marked `preview` and every profile
 * screen says so.
 */
export const mockAuthService: AuthService = {
  id: "mock",
  configured: false,
  signInWith: async (provider) => ({
    status: "success",
    preview: true,
    message:
      provider === "google"
        ? "Local preview. This is not a real Google account."
        : "Local preview. This is not a real Apple account.",
    account: {
      name: provider === "google" ? "Google preview" : "Apple preview",
      email: `${provider}.preview@local.reawake`,
      method: provider,
      preview: true,
      at: Date.now(),
    },
  }),
  signOut: async () => undefined,
};

/** One switch point for the future live service. */
export function authService(): AuthService {
  return mockAuthService;
}
