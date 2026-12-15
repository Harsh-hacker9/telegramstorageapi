import { randomUUID } from "node:crypto";
import { createClient } from "@/lib/db/server";
import { resolveProjectStorage, markConnectionError, markConnectionHealthy } from "@/lib/storage/resolve";
import { getPlatformSettings } from "@/lib/data";
import { safeFilename } from "@/lib/utils";
import { jsonError, jsonOk } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const PART_BYTES = 4 * 1024 * 1024;
const MAX_REQUEST_BYTES = 5 * 1024 * 1024;

export async function POST(request: Request) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return jsonError("Sign in to upload files.", 401);

  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > MAX_REQUEST_BYTES) {
    return jsonError("Chunk is too large. Send files in 4 MB parts.", 413);
  }

  const profileQuery = await supabase
    .from("profiles")
    .select("status,storage_quota_bytes")
    .eq("id", user.id)
    .maybeSingle();

  if (!profileQuery.data || profileQuery.data.status !== "active") {
    return jsonError("Your account cannot upload files right now.", 403);
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return jsonError("Upload body could not be parsed.", 400);
  }

  const blob = form.get("file");
  const projectId = String(form.get("projectId") ?? "");
  const fileName = safeFilename(String(form.get("fileName") ?? ""));
  const mimeType = String(form.get("mimeType") ?? "application/octet-stream").slice(0, 120);
  const sizeBytes = Number(form.get("sizeBytes") ?? 0);
  const totalParts = Number(form.get("totalParts") ?? 1);
  const partIndex = Number(form.get("partIndex") ?? 0);
  const folderId = String(form.get("folderId") ?? "") || null;
  const existingFileId = String(form.get("fileId") ?? "") || null;

  if (!(blob instanceof Blob) || blob.size === 0) return jsonError("File chunk is missing.", 400);
  if (blob.size > PART_BYTES) return jsonError("Chunk exceeds the 4 MB part limit.", 413);
  if (!projectId) return jsonError("Choose a storage project.", 400);
  if (!fileName) return jsonError("File name is required.", 400);
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) return jsonError("File size is invalid.", 400);
  if (!Number.isInteger(totalParts) || totalParts < 1 || totalParts > 2000) {
    return jsonError("Invalid part count.", 400);
  }
  if (!Number.isInteger(partIndex) || partIndex < 0 || partIndex >= totalParts) {
    return jsonError("Invalid part index.", 400);
  }

  const settings = await getPlatformSettings();
  if (sizeBytes > Number(settings.max_upload_bytes)) {
    return jsonError(
      `This file is larger than the platform limit (${Math.round(Number(settings.max_upload_bytes) / 1024 / 1024)} MB).`,
      413,
    );
  }
  if (totalParts > Number(settings.max_parts_per_file)) {
    return jsonError("This file needs more parts than the platform allows.", 413);
  }

  // Ownership of the project
  const { data: project } = await supabase
    .from("storage_projects")
    .select("id,user_id,is_active")
    .eq("id", projectId)
    .maybeSingle();

  if (!project || project.user_id !== user.id) return jsonError("Storage project not found.", 404);
  if (!project.is_active) return jsonError("This storage project is disabled.", 403);

  let folder: string | null = null;
  if (folderId) {
    const { data: folderRow } = await supabase
      .from("folders")
      .select("id,project_id")
      .eq("id", folderId)
      .maybeSingle();
    if (!folderRow || folderRow.project_id !== projectId) return jsonError("Folder not found.", 404);
    folder = folderRow.id;
  }

  // Quota check (first part only — the full size is declared up front)
  if (partIndex === 0) {
    const { data: stats } = await supabase.rpc("dashboard_stats");
    const quota = Number(stats?.quota_bytes ?? 0);
    const used = Number(stats?.total_bytes ?? 0);
    if (quota > 0 && used + sizeBytes > quota) {
      return jsonError(
        `Storage quota exceeded. ${Math.round((quota - used) / 1024 / 1024)} MB remaining.`,
        413,
      );
    }
  }

  // File record
  let fileId = existingFileId;
  if (partIndex === 0) {
    fileId = randomUUID();
    const { error: insertError } = await supabase.from("files").insert({
      id: fileId,
      user_id: user.id,
      project_id: projectId,
      folder_id: folder,
      name: fileName,
      mime_type: mimeType || "application/octet-stream",
      size_bytes: sizeBytes,
      parts_count: totalParts,
      status: "uploading",
    });
    if (insertError) return jsonError(insertError.message, 400);
  } else {
    if (!fileId) return jsonError("Upload session is missing.", 400);
    const { data: existing } = await supabase
      .from("files")
      .select("id,user_id,status,parts_count")
      .eq("id", fileId)
      .maybeSingle();
    if (!existing || existing.user_id !== user.id) return jsonError("Upload session not found.", 404);
    if (existing.status !== "uploading") return jsonError("This upload is already complete.", 409);
    if (Number(existing.parts_count) !== totalParts) return jsonError("Part count mismatch.", 400);
  }

  const storage = await resolveProjectStorage(projectId);
  if (!storage) {
    await supabase.from("files").update({ status: "failed" }).eq("id", fileId!);
    return jsonError("This project has no working Telegram connection.", 503);
  }

  try {
    const uploaded = await storage.adapter.uploadPart({
      data: new Uint8Array(await blob.arrayBuffer()),
      filename: totalParts > 1 ? `${fileName}.part${partIndex + 1}` : fileName,
      mimeType,
      caption: `TeleStore Cloud · ${fileName}${totalParts > 1 ? ` · part ${partIndex + 1}/${totalParts}` : ""}`,
    });

    const { error: partError } = await supabase.from("file_parts").upsert(
      {
        file_id: fileId,
        part_index: partIndex,
        size_bytes: blob.size,
        telegram_file_id: uploaded.fileId,
        telegram_file_unique_id: uploaded.uniqueId,
        telegram_message_id: uploaded.messageId,
      },
      { onConflict: "file_id,part_index" },
    );

    if (partError) throw new Error(partError.message);

    // A successful send proves the bot still has access to the channel, so a
    // connection left in the error state by an earlier failed attempt recovers.
    if (storage.connection.status === "error" && storage.project.connection_id) {
      await markConnectionHealthy(storage.project.connection_id);
    }

    if (partIndex === totalParts - 1) {
      await supabase
        .from("files")
        .update({ status: "ready", parts_count: totalParts, size_bytes: sizeBytes })
        .eq("id", fileId);
    }

    return jsonOk({ fileId, partIndex, uploadedParts: partIndex + 1, totalParts });
  } catch (error) {
    await supabase.from("files").update({ status: "failed" }).eq("id", fileId!);
    if (storage.project.connection_id) {
      await markConnectionError(storage.project.connection_id, error instanceof Error ? error.message : "Upload failed");
    }
    return jsonError(error instanceof Error ? error.message : "Upload to Telegram failed.", 502);
  }
}
