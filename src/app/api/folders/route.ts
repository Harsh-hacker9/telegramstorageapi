import { createClient } from "@/lib/db/server";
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
  const name = String(body?.name ?? "").trim().slice(0, 120);
  const projectId = String(body?.projectId ?? "");
  const parentId = body?.parentId ? String(body.parentId) : null;

  if (!name) return jsonError("Folder name is required.", 400);
  if (!projectId) return jsonError("Project is required.", 400);

  const { data: project } = await supabase
    .from("storage_projects")
    .select("id,user_id")
    .eq("id", projectId)
    .maybeSingle();
  if (!project || project.user_id !== user.id) return jsonError("Project not found.", 404);

  if (parentId) {
    const { data: parent } = await supabase
      .from("folders")
      .select("id,project_id")
      .eq("id", parentId)
      .maybeSingle();
    if (!parent || parent.project_id !== projectId) return jsonError("Parent folder not found.", 404);
  }

  const { data, error } = await supabase
    .from("folders")
    .insert({ user_id: user.id, project_id: projectId, parent_id: parentId, name })
    .select()
    .single();

  if (error) {
    if (error.code === "23505" || error.message.includes("duplicate")) {
      return jsonError("A folder with this name already exists here.", 409);
    }
    return jsonError(error.message, 400);
  }

  return jsonOk({ folder: data });
}
