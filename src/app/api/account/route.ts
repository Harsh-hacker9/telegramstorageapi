import { createClient } from "@/lib/db/server";
import { createAdminClient } from "@/lib/db/admin";
import { jsonError, jsonOk } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(request: Request) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return jsonError("Sign in first.", 401);

  const body = await request.json().catch(() => ({}));
  const updates: Promise<unknown>[] = [];

  if (typeof body?.fullName === "string") {
    const fullName = body.fullName.trim().slice(0, 80);
    if (!fullName) return jsonError("Name cannot be empty.", 400);
    updates.push(
      supabase.from("profiles").update({ full_name: fullName }).eq("id", user.id).then(() => null),
      supabase.auth.updateUser({ data: { full_name: fullName } }),
    );
  }

  if (typeof body?.avatarUrl === "string") {
    updates.push(
      supabase
        .from("profiles")
        .update({ avatar_url: body.avatarUrl.trim().slice(0, 500) || null })
        .eq("id", user.id)
        .then(() => null),
    );
  }

  const settingsPatch: Record<string, unknown> = {};
  if (body?.theme === "light" || body?.theme === "dark" || body?.theme === "system") {
    settingsPatch.theme = body.theme;
  }
  if (typeof body?.emailNotifications === "boolean") {
    settingsPatch.email_notifications = body.emailNotifications;
  }
  if (body?.defaultProjectId === null) {
    settingsPatch.default_project_id = null;
  } else if (typeof body?.defaultProjectId === "string" && body.defaultProjectId) {
    const { data: project } = await supabase
      .from("storage_projects")
      .select("id")
      .eq("id", body.defaultProjectId)
      .eq("user_id", user.id)
      .maybeSingle();
    if (!project) return jsonError("Project not found.", 404);
    settingsPatch.default_project_id = project.id;
  }

  if (Object.keys(settingsPatch).length) {
    updates.push(
      supabase
        .from("user_settings")
        .upsert({ user_id: user.id, ...settingsPatch }, { onConflict: "user_id" })
        .then(() => null),
    );
  }

  if (!updates.length) return jsonError("Nothing to update.", 400);

  await Promise.all(updates);
  return jsonOk({ updated: true });
}

export async function DELETE(request: Request) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return jsonError("Sign in first.", 401);

  const body = await request.json().catch(() => ({}));
  if (String(body?.confirm ?? "").toUpperCase() !== "DELETE") {
    return jsonError('Type "DELETE" to confirm account deletion.', 400);
  }

  const admin = createAdminClient();
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) return jsonError(error.message, 400);

  await supabase.auth.signOut();
  return jsonOk({ deleted: true });
}
