import { NextResponse } from "next/server";
import { getDb, DEFAULT_PLATFORM_SETTINGS } from "@/lib/firebase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Public flags the registration page needs before anyone is signed in. */
export async function GET() {
  const fallback = {
    site_name: DEFAULT_PLATFORM_SETTINGS.site_name,
    registration_enabled: true,
    maintenance_mode: false,
  };

  try {
    const snapshot = await getDb().collection("platform_settings").doc("global").get();
    if (!snapshot.exists) return NextResponse.json(fallback);

    const data = snapshot.data() as Record<string, unknown>;
    return NextResponse.json({
      site_name: typeof data.site_name === "string" ? data.site_name : fallback.site_name,
      registration_enabled: data.registration_enabled !== false,
      maintenance_mode: data.maintenance_mode === true,
    });
  } catch {
    return NextResponse.json(fallback);
  }
}
