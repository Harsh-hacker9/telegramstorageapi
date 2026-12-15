import { createAdminClient } from "@/lib/db/admin";
import { jsonError, jsonOk } from "@/lib/http";
import { resolveProjectStorage } from "@/lib/storage/resolve";
import {
  getActor,
  inactiveAccount,
  publicDocumentView,
  purgeStaging,
  unauthenticated,
  type RecruitmentDocument,
  type RecruitmentUpload,
} from "@/lib/recruitment";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/recruitment/documents/:id — metadata only, no storage identifiers. */
export async function GET(_request: Request, context: { params: { id: string } }) {
  const actor = await getActor();
  if (!actor) return unauthenticated();
  if (!actor.isActive) return inactiveAccount();

  const admin = createAdminClient();
  const { data: documentRow } = await admin
    .from("recruitment_documents")
    .select("*")
    .eq("id", context.params.id)
    .maybeSingle();

  const document = documentRow as RecruitmentDocument | null;
  if (!document) return jsonError("Document not found.", 404, "not_found");
  if (document.applicant_id !== actor.user.id && !actor.isAdmin) {
    return jsonError("Document not found.", 404, "not_found");
  }

  return jsonOk({ data: publicDocumentView(document, actor.isAdmin) });
}

/**
 * DELETE /api/recruitment/documents/:id
 * Admins can delete any record; an applicant can only cancel an unfinished one.
 */
export async function DELETE(_request: Request, context: { params: { id: string } }) {
  const actor = await getActor();
  if (!actor) return unauthenticated();
  if (!actor.isActive) return inactiveAccount();

  const admin = createAdminClient();
  const { data: documentRow } = await admin
    .from("recruitment_documents")
    .select("*")
    .eq("id", context.params.id)
    .maybeSingle();

  const document = documentRow as RecruitmentDocument | null;

  if (!document) {
    // An unfinished upload can be cancelled through its upload session id.
    const { data: uploadRow } = await admin
      .from("recruitment_uploads")
      .select("*")
      .eq("id", context.params.id)
      .maybeSingle();
    const upload = uploadRow as RecruitmentUpload | null;
    if (!upload || (upload.applicant_id !== actor.user.id && !actor.isAdmin)) {
      return jsonError("Document not found.", 404, "not_found");
    }
    if (upload.status === "ready" || upload.status === "finalizing") {
      return jsonError("This upload is already complete.", 409, "invalid_state");
    }
    await purgeStaging({ id: upload.id, total_chunks: upload.total_chunks });
    await admin
      .from("recruitment_uploads")
      .update({ status: "failed", error: "Cancelled.", updated_at: new Date().toISOString() })
      .eq("id", upload.id);
    return jsonOk({ data: { id: upload.id, deleted: true } });
  }

  if (document.applicant_id !== actor.user.id && !actor.isAdmin) {
    return jsonError("Document not found.", 404, "not_found");
  }
  // Only an admin may remove a completed record, so audit history stays intact.
  if (!actor.isAdmin) return jsonError("Only an admin can delete a completed document.", 403, "forbidden");

  const { data: parts } = await admin
    .from("file_parts")
    .select("telegram_message_id")
    .eq("file_id", document.file_id);

  const storage = await resolveProjectStorage(document.project_id);
  if (storage) {
    await Promise.allSettled(
      (parts ?? [])
        .map((part: Record<string, unknown>) => part.telegram_message_id)
        .filter((id): id is number => typeof id === "number")
        .map((messageId) => storage.adapter.deleteMessage(messageId)),
    );
  }

  await admin.from("file_parts").delete().eq("file_id", document.file_id);
  await admin.from("files").delete().eq("id", document.file_id);
  await admin.from("recruitment_documents").delete().eq("id", document.id);

  const { data: uploadRow } = await admin
    .from("recruitment_uploads")
    .select("id,total_chunks")
    .eq("id", document.upload_id)
    .maybeSingle();
  if (uploadRow) {
    await purgeStaging({ id: String(uploadRow.id), total_chunks: Number(uploadRow.total_chunks) });
    await admin.from("recruitment_uploads").delete().eq("id", uploadRow.id);
  }

  return jsonOk({ data: { id: document.id, deleted: true } });
}
