import { randomBytes } from "node:crypto";
import { createClient } from "@/lib/db/server";
import { appUrl } from "@/lib/env";
import { jsonError, jsonOk } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: { id: string } }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return jsonError("Sign in first.", 401);

  const body = await request.json().catch(() => ({}));
  // "never" (or 0) creates a link with no expiry; omitting the field keeps the
  // previous 7-day default.
  const requested = body?.expiresInDays;
  const neverExpires = requested === "never" || requested === null || Number(requested) === 0;
  const expiresInDays = Math.min(Math.max(Number(requested ?? 7), 1), 3650);
  const maxDownloads = body?.maxDownloads ? Math.min(Math.max(Number(body.maxDownloads), 1), 100000) : null;

  const { data: file } = await supabase
    .from("files")
    .select("id,user_id,status")
    .eq("id", context.params.id)
    .maybeSingle();

  if (!file || file.user_id !== user.id) return jsonError("File not found.", 404);
  if (file.status !== "ready") return jsonError("Only completed files can be shared.", 409);

  const token = randomBytes(24).toString("base64url");
  const expiresAt = neverExpires ? null : new Date(Date.now() + expiresInDays * 86400000).toISOString();

  const { data: link, error } = await supabase
    .from("shared_links")
    .insert({
      file_id: file.id,
      user_id: user.id,
      token,
      expires_at: expiresAt,
      max_downloads: maxDownloads,
    })
    .select("id,token,expires_at,max_downloads")
    .single();

  if (error) return jsonError(error.message, 400);

  return jsonOk({
    link: { ...link, url: `${appUrl()}/api/share/${token}` },
  });
}
