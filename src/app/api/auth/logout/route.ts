import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SESSION_COOKIE, getAdminAuth } from "@/lib/firebase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const token = cookies().get(SESSION_COOKIE)?.value;

  if (token) {
    try {
      const decoded = await getAdminAuth().verifySessionCookie(token, false);
      if (body?.everywhere) await getAdminAuth().revokeRefreshTokens(decoded.uid);
    } catch {
      /* an expired or invalid cookie still gets cleared below */
    }
  }

  cookies().delete(SESSION_COOKIE);
  return NextResponse.json({ ok: true });
}
