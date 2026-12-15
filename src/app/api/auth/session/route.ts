import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SESSION_COOKIE, ensureProfile, getAdminAuth, getDb } from "@/lib/firebase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SESSION_MS = 5 * 24 * 60 * 60 * 1000;

function fail(message: string, status = 400, code = "auth_failed") {
  return NextResponse.json({ error: { code, message } }, { status });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const idToken = typeof body?.idToken === "string" ? body.idToken : "";
  if (!idToken) return fail("Missing sign-in token.", 400, "missing_token");

  try {
    const decoded = await getAdminAuth().verifyIdToken(idToken, true);
    const provider = decoded.firebase?.sign_in_provider;

    if (!decoded.email_verified && provider === "password") {
      return fail("Verify your email address before signing in.", 403, "email_not_verified");
    }

    await ensureProfile(decoded);

    const profile = await getDb().collection("profiles").doc(decoded.uid).get();
    if ((profile.data() as { status?: string } | undefined)?.status === "suspended") {
      return fail("This account is suspended. Contact the administrator.", 403, "account_suspended");
    }

    const sessionCookie = await getAdminAuth().createSessionCookie(idToken, { expiresIn: SESSION_MS });
    cookies().set(SESSION_COOKIE, sessionCookie, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: Math.floor(SESSION_MS / 1000),
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message.includes("Firebase Admin credentials are missing")) {
      return fail(
        "Server authentication is not configured. Add the Firebase service account key to this deployment.",
        503,
        "not_configured",
      );
    }
    return fail("Could not start your session. Please sign in again.", 401, "invalid_token");
  }
}
