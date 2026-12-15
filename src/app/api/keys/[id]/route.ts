import { createClient } from "@/lib/db/server";
import { createAdminClient } from "@/lib/db/admin";
import { jsonError, jsonOk } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(request: Request, context: { params: { id: string } }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return jsonError("Sign in first.", 401);

  const { data: key } = await supabase
    .from("api_keys")
    .select("id,user_id,status")
    .eq("id", context.params.id)
    .maybeSingle();
  if (!key || key.user_id !== user.id) return jsonError("Key not found.", 404);

  const body = await request.json().catch(() => ({}));
  const update: Record<string, unknown> = {};

  if (body?.revoke === true) {
    update.status = "revoked";
    update.revoked_at = new Date().toISOString();
  }
  if (typeof body?.name === "string" && body.name.trim()) update.name = body.name.trim().slice(0, 80);
  if (typeof body?.rateLimit === "number") {
    update.rate_limit_per_minute = Math.min(Math.max(body.rateLimit, 1), 1000);
  }

  if (!Object.keys(update).length) return jsonError("Nothing to update.", 400);

  const { data, error } = await supabase.from("api_keys").update(update).eq("id", key.id).select().single();
  if (error) return jsonError(error.message, 400);

  if (update.status === "revoked") {
    const admin = createAdminClient();
    await admin.from("api_key_secrets").delete().eq("api_key_id", key.id);
  }

  return jsonOk({ key: data });
}

export async function DELETE(_request: Request, context: { params: { id: string } }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return jsonError("Sign in first.", 401);

  const { data: key } = await supabase
    .from("api_keys")
    .select("id,user_id")
    .eq("id", context.params.id)
    .maybeSingle();
  if (!key || key.user_id !== user.id) return jsonError("Key not found.", 404);

  const admin = createAdminClient();
  await admin.from("api_key_secrets").delete().eq("api_key_id", key.id);

  const { error } = await supabase.from("api_keys").delete().eq("id", key.id);
  if (error) return jsonError(error.message, 400);

  return jsonOk({ deleted: true });
}
