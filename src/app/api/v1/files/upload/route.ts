import { randomUUID } from "node:crypto";
import {
  authenticateApiKey,
  apiError,
  apiJson,
  isApiAuthFailure,
  logApiRequest,
} from "@/lib/api-auth";
import { resolveProjectStorage } from "@/lib/storage/resolve";
import { safeFilename } from "@/lib/utils";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_PART_BYTES = 4 * 1024 * 1024;

export async function POST(request: Request) {
  const startedAt = Date.now();
  const auth = await authenticateApiKey(request, "files:write");
  if (isApiAuthFailure(auth)) return auth.response;
  const { context } = auth;

  const finish = async (response: Response) => {
    await logApiRequest({
      context,
      request,
      path: "/api/v1/files/upload",
      status: response.status,
      startedAt,
    });
    return response;
  };

  if (Number(request.headers.get("content-length") ?? 0) > MAX_PART_BYTES + 512 * 1024) {
    return finish(apiError("Chunk exceeds the 4 MB API upload limit.", 413, "payload_too_large"));
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return finish(apiError("Expected multipart/form-data with a 'file' field.", 400, "invalid_body"));
  }

  const file = form.get("file");
  if (!(file instanceof Blob) || file.size === 0) {
    return finish(apiError("The 'file' field is required.", 400, "missing_file"));
  }
  if (file.size > MAX_PART_BYTES) {
    return finish(apiError("Files larger than 4 MB must use the app's chunked uploader.", 413, "payload_too_large"));
  }

  const fileName = safeFilename(String(form.get("name") ?? (file as File).name ?? "upload.bin"));
  const mimeType = String(form.get("mime") ?? file.type ?? "application/octet-stream").slice(0, 120);
  const folderId = String(form.get("folder") ?? "") || null;

  const { data: project } = await context.admin
    .from("storage_projects")
    .select("id,is_active")
    .eq("id", context.projectId)
    .maybeSingle();
  if (!project?.is_active) return finish(apiError("Storage project is disabled.", 403, "project_disabled"));

  if (folderId) {
    const { data: folder } = await context.admin
      .from("folders")
      .select("id,project_id,user_id")
      .eq("id", folderId)
      .maybeSingle();
    if (!folder || folder.project_id !== context.projectId || folder.user_id !== context.userId) {
      return finish(apiError("Folder not found in this project.", 404, "folder_not_found"));
    }
  }

  const { data: settings } = await context.admin
    .from("platform_settings")
    .select("max_upload_bytes")
    .eq("id", "global")
    .maybeSingle();

  if (settings && file.size > Number(settings.max_upload_bytes)) {
    return finish(apiError("File exceeds the platform limit.", 413, "payload_too_large"));
  }

  const storage = await resolveProjectStorage(context.projectId);
  if (!storage) return finish(apiError("No working Telegram connection for this project.", 503, "storage_unavailable"));

  const fileId = randomUUID();

  try {
    const uploaded = await storage.adapter.uploadPart({
      data: new Uint8Array(await file.arrayBuffer()),
      filename: fileName,
      mimeType,
      caption: `TeleStore Cloud API · ${fileName}`,
    });

    const { error } = await context.admin.from("files").insert({
      id: fileId,
      user_id: context.userId,
      project_id: context.projectId,
      folder_id: folderId,
      name: fileName,
      mime_type: mimeType,
      size_bytes: file.size,
      parts_count: 1,
      status: "ready",
    });
    if (error) return finish(apiError(error.message, 500, "db_error"));

    const { error: partError } = await context.admin.from("file_parts").insert({
      file_id: fileId,
      part_index: 0,
      size_bytes: file.size,
      telegram_file_id: uploaded.fileId,
      telegram_file_unique_id: uploaded.uniqueId,
      telegram_message_id: uploaded.messageId,
    });
    if (partError) {
      await context.admin.from("files").delete().eq("id", fileId);
      return finish(apiError(partError.message, 500, "db_error"));
    }

    return finish(
      apiJson(
        {
          id: fileId,
          name: fileName,
          mime_type: mimeType,
          size_bytes: file.size,
          status: "ready",
          project_id: context.projectId,
          folder_id: folderId,
        },
        201,
      ),
    );
  } catch (error) {
    return finish(
      apiError(error instanceof Error ? error.message : "Upload failed", 502, "storage_error"),
    );
  }
}
