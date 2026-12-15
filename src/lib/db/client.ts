"use client";

import { getApps, initializeApp, type FirebaseApp } from "firebase/app";
import {
  GoogleAuthProvider,
  confirmPasswordReset,
  createUserWithEmailAndPassword,
  getAuth,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
  type Auth,
  type User,
} from "firebase/auth";
import { firebaseWebConfig } from "@/lib/firebase/config";

let app: FirebaseApp | null = null;

function clientAuth(): Auth {
  if (!app) {
    app = getApps().find((entry) => entry.name === "[DEFAULT]") ?? initializeApp(firebaseWebConfig);
  }
  return getAuth(app);
}

type AuthError = { message: string } | null;

function toError(cause: unknown): { error: AuthError } {
  const code = (cause as { code?: string })?.code;
  const message = (cause as { message?: string })?.message;
  return { error: { message: code || message || "Something went wrong. Please try again." } };
}

/** Exchanges a fresh Firebase ID token for the httpOnly session cookie. */
async function openServerSession(user: User): Promise<AuthError> {
  const idToken = await user.getIdToken(true);
  const response = await fetch("/api/auth/session", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ idToken }),
  });
  if (response.ok) return null;

  const payload = await response.json().catch(() => ({}));
  const error = (payload?.error ?? {}) as { message?: string; code?: string };
  return { message: error.code || error.message || "Could not start your session." };
}

function nextFromRedirect(redirectTo?: string): string {
  try {
    const url = new URL(redirectTo || "/dashboard", window.location.origin);
    const next = url.searchParams.get("next");
    return next && next.startsWith("/") ? next : "/dashboard";
  } catch {
    return "/dashboard";
  }
}

/**
 * Browser-side auth, shaped like the Supabase client the pages already call.
 * Firebase holds the credentials; the app itself runs on an httpOnly session
 * cookie created by `/api/auth/session`, so no token is kept in local storage.
 */
export function createClient() {
  return {
    auth: {
      async signInWithPassword({ email, password }: { email: string; password: string }) {
        try {
          const auth = clientAuth();
          const credential = await signInWithEmailAndPassword(auth, email, password);
          const error = await openServerSession(credential.user);
          if (error) {
            await firebaseSignOut(auth);
            return { data: { user: null, session: null }, error };
          }
          return { data: { user: credential.user, session: { active: true } }, error: null };
        } catch (cause) {
          return { data: { user: null, session: null }, ...toError(cause) };
        }
      },

      async signUp({
        email,
        password,
        options,
      }: {
        email: string;
        password: string;
        options?: { data?: { full_name?: string }; emailRedirectTo?: string };
      }) {
        try {
          const auth = clientAuth();
          const credential = await createUserWithEmailAndPassword(auth, email, password);
          const fullName = options?.data?.full_name?.trim();
          if (fullName) await updateProfile(credential.user, { displayName: fullName });

          const continueUrl =
            options?.emailRedirectTo?.split("?next=")[0] || `${window.location.origin}/login`;
          await sendEmailVerification(credential.user, { url: continueUrl });

          // Sign-in only starts after the address is verified.
          await firebaseSignOut(auth);
          return { data: { user: credential.user, session: null }, error: null };
        } catch (cause) {
          return { data: { user: null, session: null }, ...toError(cause) };
        }
      },

      async signInWithOAuth({ options }: { provider: string; options?: { redirectTo?: string } }) {
        try {
          const auth = clientAuth();
          const provider = new GoogleAuthProvider();
          provider.setCustomParameters({ prompt: "select_account" });
          const credential = await signInWithPopup(auth, provider);
          const error = await openServerSession(credential.user);
          if (error) {
            await firebaseSignOut(auth);
            return { data: null, error };
          }
          window.location.assign(nextFromRedirect(options?.redirectTo));
          return { data: null, error: null };
        } catch (cause) {
          return { data: null, ...toError(cause) };
        }
      },

      async resetPasswordForEmail(email: string, options?: { redirectTo?: string }) {
        try {
          const auth = clientAuth();
          await sendPasswordResetEmail(auth, email, {
            url: `${window.location.origin}/reset-password`,
          });
          return { data: {}, error: null };
        } catch (cause) {
          return { data: null, ...toError(cause) };
        }
      },

      /** Finishes a reset started from the emailed link (`oobCode`). */
      async completePasswordReset(oobCode: string, password: string) {
        try {
          await confirmPasswordReset(clientAuth(), oobCode, password);
          return { data: {}, error: null };
        } catch (cause) {
          return { data: null, ...toError(cause) };
        }
      },

      async updateUser(payload: { password?: string; data?: Record<string, unknown> }) {
        try {
          const body: Record<string, unknown> = {};
          if (payload.password) body.password = payload.password;
          if (typeof payload.data?.full_name === "string") body.fullName = payload.data.full_name;

          const response = await fetch("/api/auth/update-user", {
            method: "PATCH",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(body),
          });
          if (response.ok) return { data: { user: null }, error: null };

          const result = await response.json().catch(() => ({}));
          const message = (result?.error ?? {}) as { message?: string; code?: string };
          return {
            data: null,
            error: { message: message.code || message.message || "Could not update account." },
          };
        } catch (cause) {
          return { data: null, ...toError(cause) };
        }
      },

      async signOut(options?: { scope?: string }) {
        try {
          await firebaseSignOut(clientAuth()).catch(() => undefined);
          await fetch("/api/auth/logout", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ everywhere: options?.scope === "global" }),
          });
          return { error: null };
        } catch (cause) {
          return toError(cause);
        }
      },
    },
  };
}
