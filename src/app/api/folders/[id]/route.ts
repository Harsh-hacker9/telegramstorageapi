import { createClient } from "@/lib/db/server";
import { jsonError, jsonOk } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(_request: Request, context: { params: { id: string } }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return jsonError("Sign in first.", 401);

  const { data: folder } = await supabase
    .from("folders")
    .select("id,user_id")
    .eq("id", context.params.id)
    .maybeSingle();

  if (!folder || folder.user_id !== user.id) return jsonError("Folder not found.", 404);

  const { error } = await supabase.from("folders").delete().eq("id", folder.id);
  if (error) return jsonError(error.message, 400);

  return jsonOk({ deleted: true });
}
