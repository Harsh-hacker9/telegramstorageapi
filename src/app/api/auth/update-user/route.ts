import { NextResponse } from "next/server";
import { getAdminAuth, getSessionUser } from "@/lib/firebase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function fail(message: string, status = 400) {
  return NextResponse.json({ error: { code: "update_failed", message } }, { status });
}

export async function PATCH(request: Request) {
  const user = await getSessionUser();
  if (!user) return fail("Sign in first.", 401);

  const body = await request.json().catch(() => ({}));
  const update: Record<string, unknown> = {};

  if (typeof body?.password === "string") {
    if (body.password.length < 8) return fail("Password must be at least 8 characters.", 400);
    update.password = body.password;
  }
  if (typeof body?.fullName === "string") {
    const fullName = body.fullName.trim().slice(0, 80);
    if (!fullName) return fail("Name cannot be empty.", 400);
    update.displayName = fullName;
  }
  if (typeof body?.email === "string" && body.email.trim()) {
    update.email = body.email.trim();
  }

  if (!Object.keys(update).length) return fail("Nothing to update.", 400);

  try {
    await getAdminAuth().updateUser(user.id, update as any);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not update account.", 400);
  }
}
