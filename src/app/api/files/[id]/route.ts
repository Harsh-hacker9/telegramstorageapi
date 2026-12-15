import { createClient } from "@/lib/db/server";
import { resolveProjectStorage } from "@/lib/storage/resolve";
import { safeFilename } from "@/lib/utils";
import { jsonError, jsonOk } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(request: Request, context: { params: { id: string } }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return jsonError("Sign in first.", 401);

  const body = await request.json().catch(() => null);
  if (!body) return jsonError("Invalid JSON body.", 400);

  const { data: file } = await supabase
    .from("files")
    .select("id,user_id,project_id")
    .eq("id", context.params.id)
    .maybeSingle();
  if (!file || file.user_id !== user.id) return jsonError("File not found.", 404);

  const update: Record<string, unknown> = {};

  if (typeof body.name === "string") {
    const name = safeFilename(body.name);
    if (!name) return jsonError("Name cannot be empty.", 400);
    update.name = name;
  }

  if (body.folderId === null) {
    update.folder_id = null;
  } else if (typeof body.folderId === "string" && body.folderId) {
    const { data: folder } = await supabase
      .from("folders")
      .select("id,project_id")
      .eq("id", body.folderId)
      .maybeSingle();
    if (!folder || folder.project_id !== file.project_id) return jsonError("Folder not found.", 404);
    update.folder_id = folder.id;
  }

  if (Object.keys(update).length === 0) return jsonError("Nothing to update.", 400);

  const { data, error } = await supabase.from("files").update(update).eq("id", file.id).select().single();
  if (error) return jsonError(error.message, 400);
  return jsonOk({ file: data });
}

export async function DELETE(_request: Request, context: { params: { id: string } }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return jsonError("Sign in first.", 401);

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();

  const { data: file } = await supabase
    .from("files")
    .select("id,user_id,project_id,name")
    .eq("id", context.params.id)
    .maybeSingle();

  if (!file) return jsonError("File not found.", 404);
  if (file.user_id !== user.id && profile?.role !== "admin") return jsonError("File not found.", 404);

  const { data: parts } = await supabase
    .from("file_parts")
    .select("telegram_message_id")
    .eq("file_id", file.id);

  // Remove Telegram messages first (best effort), then the index rows.
  const storage = await resolveProjectStorage(file.project_id);
  if (storage) {
    await Promise.allSettled(
      (parts ?? [])
        .map((part) => part.telegram_message_id)
        .filter((id): id is number => typeof id === "number")
        .map((messageId) => storage.adapter.deleteMessage(messageId)),
    );
  }

  const { error } = await supabase.from("files").delete().eq("id", file.id);
  if (error) return jsonError(error.message, 400);

  return jsonOk({ deleted: true, id: file.id });
}
