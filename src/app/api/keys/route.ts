import { createClient } from "@/lib/db/server";
import { createAdminClient } from "@/lib/db/admin";
import { generateApiKey } from "@/lib/crypto";
import { jsonError, jsonOk } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const VALID_SCOPES = ["files:read", "files:write"];

export async function POST(request: Request) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return jsonError("Sign in first.", 401);

  const { data: profile } = await supabase
    .from("profiles")
    .select("status")
    .eq("id", user.id)
    .maybeSingle();
  if (!profile || profile.status !== "active") return jsonError("Account is not active.", 403);

  const body = await request.json().catch(() => null);
  const projectId = String(body?.projectId ?? "");
  const name = String(body?.name ?? "").trim().slice(0, 80);
  const requestedScopes: string[] = Array.isArray(body?.scopes) ? body.scopes : ["files:read", "files:write"];
  const rateLimit = body?.rateLimit ? Math.min(Math.max(Number(body.rateLimit), 1), 1000) : null;

  if (!projectId) return jsonError("Choose a storage project.", 400);
  if (!name) return jsonError("Give this key a name.", 400);

  const scopes = requestedScopes.filter((scope) => VALID_SCOPES.includes(scope));
  if (!scopes.length) return jsonError("Select at least one scope.", 400);

  const { data: project } = await supabase
    .from("storage_projects")
    .select("id,user_id")
    .eq("id", projectId)
    .maybeSingle();
  if (!project || project.user_id !== user.id) return jsonError("Project not found.", 404);

  const { count } = await supabase
    .from("api_keys")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .eq("status", "active");
  if ((count ?? 0) >= 50) return jsonError("Active key limit reached (50).", 400);

  const generated = generateApiKey();

  const { data: key, error } = await supabase
    .from("api_keys")
    .insert({
      user_id: user.id,
      project_id: projectId,
      name,
      key_prefix: generated.prefix,
      scopes,
      rate_limit_per_minute: rateLimit,
    })
    .select()
    .single();

  if (error) return jsonError(error.message, 400);

  const admin = createAdminClient();
  const { error: secretError } = await admin
    .from("api_key_secrets")
    .insert({ api_key_id: key.id, key_hash: generated.hash });

  if (secretError) {
    await supabase.from("api_keys").delete().eq("id", key.id);
    return jsonError("Could not store the key hash.", 500);
  }

  // The raw key is returned here and never stored or shown again.
  return jsonOk({ key, secret: generated.key }, 201);
}
