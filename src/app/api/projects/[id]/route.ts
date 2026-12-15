import { createClient } from "@/lib/db/server";
import { jsonError, jsonOk } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(request: Request, context: { params: { id: string } }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return jsonError("Sign in first.", 401);

  const { data: project } = await supabase
    .from("storage_projects")
    .select("id,user_id")
    .eq("id", context.params.id)
    .maybeSingle();
  if (!project || project.user_id !== user.id) return jsonError("Project not found.", 404);

  const body = await request.json().catch(() => ({}));
  const update: Record<string, unknown> = {};
  if (typeof body.name === "string" && body.name.trim()) update.name = body.name.trim().slice(0, 80);
  if (typeof body.description === "string") update.description = body.description.trim().slice(0, 300);
  if (typeof body.is_active === "boolean") update.is_active = body.is_active;

  if (!Object.keys(update).length) return jsonError("Nothing to update.", 400);

  const { data, error } = await supabase
    .from("storage_projects")
    .update(update)
    .eq("id", project.id)
    .select()
    .single();

  if (error) return jsonError(error.message, 400);
  return jsonOk({ project: data });
}

export async function DELETE(_request: Request, context: { params: { id: string } }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return jsonError("Sign in first.", 401);

  const { data: project } = await supabase
    .from("storage_projects")
    .select("id,user_id")
    .eq("id", context.params.id)
    .maybeSingle();
  if (!project || project.user_id !== user.id) return jsonError("Project not found.", 404);

  const { count } = await supabase
    .from("files")
    .select("id", { count: "exact", head: true })
    .eq("project_id", project.id);

  if ((count ?? 0) > 0) {
    return jsonError("Move or delete the project's files before deleting it.", 409);
  }

  const { error } = await supabase.from("storage_projects").delete().eq("id", project.id);
  if (error) return jsonError(error.message, 400);
  return jsonOk({ deleted: true });
}
