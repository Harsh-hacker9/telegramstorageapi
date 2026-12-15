import { hasAdminCredentials, isAuthConfigured } from "@/lib/firebase/config";

export function appUrl(): string {
  return process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
}

export function encryptionKey(): string {
  const value = process.env.TELEGRAM_ENCRYPTION_KEY;
  if (!value || value.length < 16) {
    throw new Error("TELEGRAM_ENCRYPTION_KEY must be set to a 32+ character secret.");
  }
  return value;
}

/**
 * The app is "configured" when the browser Firebase project is known and the
 * server can reach Firestore/Auth with a service account.
 */
export function isConfigured(): boolean {
  return isAuthConfigured() && hasAdminCredentials();
}

export function telegramApiBase(): string {
  return (process.env.TELEGRAM_API_BASE || "https://api.telegram.org").replace(/\/+$/, "");
}
