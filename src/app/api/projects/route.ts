import { createClient } from "@/lib/db/server";
import { slugify } from "@/lib/utils";
import { jsonError, jsonOk } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return jsonError("Sign in first.", 401);

  const body = await request.json().catch(() => null);
  const name = String(body?.name ?? "").trim().slice(0, 80);
  const description = body?.description ? String(body.description).trim().slice(0, 300) : null;
  const connectionId = body?.connectionId ? String(body.connectionId) : null;

  if (!name) return jsonError("Project name is required.", 400);
  if (!connectionId) return jsonError("Choose a Telegram connection for this project.", 400);

  const { data: connection } = await supabase
    .from("telegram_connections")
    .select("id,user_id,status")
    .eq("id", connectionId)
    .maybeSingle();

  if (!connection || connection.user_id !== user.id) return jsonError("Telegram connection not found.", 404);

  const { count } = await supabase
    .from("storage_projects")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id);

  if ((count ?? 0) >= 25) return jsonError("You reached the project limit (25).", 400);

  let slug = slugify(name);
  const { data: existing } = await supabase
    .from("storage_projects")
    .select("slug")
    .eq("user_id", user.id)
    .eq("slug", slug)
    .maybeSingle();
  if (existing) slug = `${slug}-${Math.random().toString(36).slice(2, 6)}`;

  const { data, error } = await supabase
    .from("storage_projects")
    .insert({ user_id: user.id, name, slug, description, connection_id: connectionId })
    .select()
    .single();

  if (error) return jsonError(error.message, 400);
  return jsonOk({ project: data });
}
