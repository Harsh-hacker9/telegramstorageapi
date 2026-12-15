/**
 * Firebase Authentication error codes mapped to user-facing text.
 * The client wrapper puts the Firebase error code in `message`, so both the
 * raw code and a plain message are handled here.
 */
export function authErrorMessage(message: string | undefined): string {
  const text = (message || "").toLowerCase();

  if (text.includes("auth/invalid-credential") || text.includes("auth/wrong-password") || text.includes("auth/user-not-found")) {
    return "Email or password is incorrect.";
  }
  if (text.includes("auth/invalid-email")) return "That email address looks invalid.";
  if (text.includes("auth/user-disabled")) return "This account has been suspended. Contact the administrator.";
  if (text.includes("auth/email-already-in-use")) return "An account with this email already exists.";
  if (text.includes("auth/weak-password")) return "Password must be at least 8 characters.";
  if (text.includes("auth/too-many-requests")) return "Too many attempts. Please wait a minute and try again.";
  if (text.includes("auth/network-request-failed")) return "Network problem. Check your connection and try again.";
  if (text.includes("auth/popup-closed-by-user") || text.includes("auth/cancelled-popup-request")) {
    return "Google sign-in was cancelled.";
  }
  if (text.includes("auth/popup-blocked")) return "Your browser blocked the Google sign-in window. Allow popups and retry.";
  if (text.includes("auth/operation-not-allowed")) {
    return "Email sign-in is disabled in this Firebase project. Enable it in Authentication → Sign-in method.";
  }
  if (text.includes("auth/account-exists-with-different-credential")) {
    return "This email already uses a different sign-in method. Use that method instead.";
  }
  if (text.includes("auth/requires-recent-login")) return "Please sign in again to make this change.";
  if (text.includes("auth/invalid-action-code") || text.includes("auth/expired-action-code")) {
    return "This reset link is invalid or has expired. Request a new email.";
  }
  if (text.includes("email_not_verified")) return "Verify your email address before signing in. Check your inbox.";
  if (text.includes("account_suspended")) return "This account is suspended. Contact the administrator.";
  if (text.includes("not_configured")) {
    return "Server authentication is not configured yet. Add the Firebase service account key to this deployment.";
  }
  if (text.includes("auth/invalid-api-key") || text.includes("auth/api-key-not-valid")) {
    return "The Firebase API key is invalid. Check NEXT_PUBLIC_FIREBASE_API_KEY.";
  }
  if (text.includes("auth/unauthorized-domain")) {
    return "This domain is not authorised in Firebase Authentication → Settings → Authorized domains.";
  }
  if (!text) return "Something went wrong. Please try again.";
  if (text.startsWith("auth/")) return message as string;
  return message as string;
}

export { isAuthConfigured } from "@/lib/firebase/config";
