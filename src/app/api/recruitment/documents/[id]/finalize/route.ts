import { randomUUID } from "node:crypto";
import { createAdminClient } from "@/lib/db/admin";
import { getDb } from "@/lib/firebase/admin";
import { jsonError, jsonOk } from "@/lib/http";
import { resolveProjectStorage } from "@/lib/storage/resolve";
import {
  FINAL_PART_BYTES,
  chunkLengthFor,
  claimUpload,
  getActor,
  inactiveAccount,
  publicDocumentView,
  purgeStaging,
  unauthenticated,
  type RecruitmentDocument,
  type RecruitmentPart,
  type RecruitmentUpload,
} from "@/lib/recruitment";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * POST /api/recruitment/documents/:id/finalize
 *
 * Verifies every staged chunk, concatenates them in memory and uploads them as
 * 4 MB Telestore parts. The staging rows (and their bytes) are deleted on both
 * success and failure, so Firestore never keeps the document.
 */
export async function POST(_request: Request, context: { params: { id: string } }) {
  const actor = await getActor();
  if (!actor) return unauthenticated();
  if (!actor.isActive) return inactiveAccount();

  const admin = createAdminClient();
  const { data: existingRow } = await admin
    .from("recruitment_uploads")
    .select("*")
    .eq("id", context.params.id)
    .maybeSingle();

  const existing = existingRow as RecruitmentUpload | null;
  if (!existing || existing.applicant_id !== actor.user.id) {
    return jsonError("Upload session not found.", 404, "not_found");
  }

  // Idempotent replay: a completed finalize returns the stored document.
  if (existing.status === "ready" && existing.document_id) {
    const { data: documentRow } = await admin
      .from("recruitment_documents")
      .select("*")
      .eq("id", existing.document_id)
      .maybeSingle();
    if (documentRow) {
      return jsonOk({ data: publicDocumentView(documentRow as RecruitmentDocument, false) });
    }
  }

  if (existing.status !== "uploading") {
    return jsonError("This upload is already being finalized.", 409, "invalid_state");
  }

  const claimed = await claimUpload(existing.id, actor.user.id);
  if (claimed.ok === false) {
    return claimed.reason === "not_found"
      ? jsonError("Upload session not found.", 404, "not_found")
      : jsonError("This upload is already being finalized.", 409, "invalid_state");
  }

  const upload = claimed.upload;
  let fileId: string | null = null;
  const uploadedMessageIds: number[] = [];

  try {
    // 1. Read and validate the staged chunks by their deterministic ids.
    const chunks: Buffer[] = [];
    let seen = 0;

    for (let offset = 0; offset < upload.total_chunks; offset += 8) {
      const batch = Array.from(
        { length: Math.min(8, upload.total_chunks - offset) },
        (_, step) => offset + step,
      );
      const snapshots = await Promise.all(
        batch.map((index) => getDb().collection("recruitment_upload_chunks").doc(`${upload.id}_${index}`).get()),
      );

      for (let position = 0; position < batch.length; position += 1) {
        const index = batch[position];
        const snapshot = snapshots[position];
        if (!snapshot.exists) {
          throw new FinalizeError(`Chunk ${index + 1} of ${upload.total_chunks} is missing.`, 409, "missing_chunk");
        }
        const row = snapshot.data() as Record<string, unknown>;
        if (String(row.upload_id) !== upload.id || Number(row.part_index) !== index) {
          throw new FinalizeError("Staged chunk is inconsistent with its upload.", 409, "invalid_chunk");
        }

        const bytes = Buffer.from(String(row.data ?? ""), "base64");
        const expected = chunkLengthFor(upload.size_bytes, index);
        if (bytes.length !== expected) {
          throw new FinalizeError(`Chunk ${index + 1} has the wrong size.`, 409, "invalid_chunk");
        }

        chunks.push(bytes);
        seen += bytes.length;
      }
    }

    if (seen !== upload.size_bytes) {
      throw new FinalizeError("Staged chunks do not add up to the declared size.", 409, "size_mismatch");
    }

    const full = Buffer.concat(chunks);
    chunks.length = 0;

    // 2. Resolve the platform storage project and push 4 MB parts to Telegram.
    const storage = await resolveProjectStorage(upload.project_id);
    if (!storage) {
      throw new FinalizeError("The recruitment storage connection is unavailable.", 503, "storage_unavailable");
    }

    const totalParts = Math.max(1, Math.ceil(full.length / FINAL_PART_BYTES));
    const parts: Array<{ index: number; sizeBytes: number; fileId: string; uniqueId: string; messageId: number }> = [];

    for (let index = 0; index < totalParts; index += 1) {
      const slice = full.subarray(index * FINAL_PART_BYTES, Math.min(full.length, (index + 1) * FINAL_PART_BYTES));
      const uploaded = await storage.adapter.uploadPart({
        data: new Uint8Array(slice),
        filename: totalParts > 1 ? `${upload.name}.part${index + 1}` : upload.name,
        mimeType: upload.mime_type,
        caption: `Recruitment document · ${upload.name}${totalParts > 1 ? ` · part ${index + 1}/${totalParts}` : ""}`,
      });

      parts.push({
        index,
        sizeBytes: slice.length,
        fileId: uploaded.fileId,
        uniqueId: uploaded.uniqueId,
        messageId: uploaded.messageId,
      });
      uploadedMessageIds.push(uploaded.messageId);
    }

    // 3. Write the standard Telestore file record (owned by the project owner),
    //    so the platform's own metadata and download rules apply.
    fileId = randomUUID();
    const now = new Date().toISOString();

    const { error: fileError } = await admin.from("files").insert({
      id: fileId,
      user_id: storage.project.user_id,
      project_id: upload.project_id,
      folder_id: null,
      name: upload.name,
      mime_type: upload.mime_type,
      size_bytes: upload.size_bytes,
      parts_count: parts.length,
      status: "ready",
    });
    if (fileError) throw new FinalizeError("Could not save the document index.", 500, "db_error");

    for (const part of parts) {
      const { error: partError } = await admin.from("file_parts").insert({
        file_id: fileId,
        part_index: part.index,
        size_bytes: part.sizeBytes,
        telegram_file_id: part.fileId,
        telegram_file_unique_id: part.uniqueId,
        telegram_message_id: part.messageId,
      });
      if (partError) throw new FinalizeError("Could not save the document parts.", 500, "db_error");
    }

    const document: RecruitmentDocument = {
      id: randomUUID(),
      applicant_id: upload.applicant_id,
      applicant_email: upload.applicant_email,
      upload_id: upload.id,
      file_id: fileId,
      project_id: upload.project_id,
      name: upload.name,
      mime_type: upload.mime_type,
      size_bytes: upload.size_bytes,
      parts: parts.map<RecruitmentPart>((part) => ({ index: part.index, size_bytes: part.sizeBytes })),
      status: "ready",
      finalized_at: now,
      created_at: now,
    };

    const { error: documentError } = await admin.from("recruitment_documents").insert(document);
    if (documentError) throw new FinalizeError("Could not save the recruitment record.", 500, "db_error");

    await admin
      .from("recruitment_uploads")
      .update({ status: "ready", document_id: document.id, error: null, updated_at: now })
      .eq("id", upload.id);

    return jsonOk({ data: publicDocumentView(document, false) }, 201);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Finalize failed.";
    const status = error instanceof FinalizeError ? error.status : 502;
    const code = error instanceof FinalizeError ? error.code : "storage_error";

    // Remove anything that already reached Telegram so a retry starts clean.
    if (uploadedMessageIds.length) {
      const storage = await resolveProjectStorage(upload.project_id).catch(() => null);
      if (storage) {
        await Promise.allSettled(uploadedMessageIds.map((messageId) => storage.adapter.deleteMessage(messageId)));
      }
    }
    if (fileId) {
      await admin.from("file_parts").delete().eq("file_id", fileId);
      await admin.from("files").delete().eq("id", fileId);
    }

    return jsonError(message, status, code);
  } finally {
    // Staging never survives a finalize attempt, successful or not.
    await purgeStaging({ id: upload.id, total_chunks: upload.total_chunks }).catch(() => undefined);
    if (!uploadedMessageIds.length) {
      const { data } = await admin.from("recruitment_uploads").select("status").eq("id", upload.id).maybeSingle();
      if (data?.status !== "ready") {
        await admin
          .from("recruitment_uploads")
          .update({ status: "failed", error: "Finalize failed; staged chunks were removed.", updated_at: new Date().toISOString() })
          .eq("id", upload.id)
          .eq("status", "finalizing");
      }
    }
  }
}

class FinalizeError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message);
  }
}
