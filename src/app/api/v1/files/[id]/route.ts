import {
  authenticateApiKey,
  apiError,
  apiJson,
  isApiAuthFailure,
  logApiRequest,
} from "@/lib/api-auth";
import { resolveProjectStorage } from "@/lib/storage/resolve";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: { id: string } }) {
  const startedAt = Date.now();
  const auth = await authenticateApiKey(request, "files:read");
  if (isApiAuthFailure(auth)) return auth.response;
  const { context } = auth;

  const { data: file } = await context.admin
    .from("files")
    .select("id,user_id,project_id,folder_id,name,mime_type,size_bytes,parts_count,status,download_count,created_at")
    .eq("id", params.id)
    .maybeSingle();

  if (!file || file.user_id !== context.userId || file.project_id !== context.projectId) {
    const response = apiError("File not found.", 404, "not_found");
    await logApiRequest({ context, request, path: `/api/v1/files/${params.id}`, status: 404, startedAt });
    return response;
  }

  const { data: parts } = await context.admin
    .from("file_parts")
    .select("part_index,size_bytes,telegram_file_unique_id")
    .eq("file_id", file.id)
    .order("part_index", { ascending: true });

  const response = apiJson({ ...file, parts: parts ?? [] });
  await logApiRequest({ context, request, path: `/api/v1/files/${params.id}`, status: 200, startedAt });
  return response;
}

export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  const startedAt = Date.now();
  const auth = await authenticateApiKey(request, "files:write");
  if (isApiAuthFailure(auth)) return auth.response;
  const { context } = auth;

  const { data: file } = await context.admin
    .from("files")
    .select("id,user_id,project_id")
    .eq("id", params.id)
    .maybeSingle();

  if (!file || file.user_id !== context.userId || file.project_id !== context.projectId) {
    const response = apiError("File not found.", 404, "not_found");
    await logApiRequest({ context, request, path: `/api/v1/files/${params.id}`, status: 404, startedAt });
    return response;
  }

  const { data: parts } = await context.admin
    .from("file_parts")
    .select("telegram_message_id")
    .eq("file_id", file.id);

  const storage = await resolveProjectStorage(file.project_id);
  if (storage) {
    await Promise.allSettled(
      (parts ?? [])
        .map((part) => part.telegram_message_id)
        .filter((id): id is number => typeof id === "number")
        .map((messageId) => storage.adapter.deleteMessage(messageId)),
    );
  }

  const { error } = await context.admin.from("files").delete().eq("id", file.id);
  const response = error
    ? apiError(error.message, 500, "db_error")
    : apiJson({ deleted: true, id: file.id });

  await logApiRequest({ context, request, path: `/api/v1/files/${params.id}`, status: response.status, startedAt });
  return response;
}
