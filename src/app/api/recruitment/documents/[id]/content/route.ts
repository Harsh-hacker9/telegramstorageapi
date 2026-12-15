import { createAdminClient } from "@/lib/db/admin";
import { jsonError } from "@/lib/http";
import { logAdminAction } from "@/lib/data";
import { resolveProjectStorage } from "@/lib/storage/resolve";
import {
  contentDisposition,
  getActor,
  inactiveAccount,
  isInlineSafe,
  unauthenticated,
  type RecruitmentDocument,
} from "@/lib/recruitment";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * GET /api/recruitment/documents/:id/content[?download=1]
 *
 * Admins stream the document bytes from Telegram through this route; the
 * applicant never receives a direct link and Telegram file ids stay server-side.
 * Safe types (PDF, images) render inline, everything else is an attachment, and
 * every response is sandboxed and uncacheable.
 */
export async function GET(request: Request, context: { params: { id: string } }) {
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

  const isOwner = document.applicant_id === actor.user.id;
  // Applicants only ever see their own metadata; the bytes themselves are
  // reserved for admins so a leaked session cannot exfiltrate other records.
  if (!actor.isAdmin) return jsonError("Document not found.", 404, "not_found");
  if (document.status !== "ready") return jsonError("Document is not ready yet.", 409, "not_ready");

  const { data: fileRow } = await admin
    .from("files")
    .select("id,user_id,project_id,name,mime_type,size_bytes,status")
    .eq("id", document.file_id)
    .maybeSingle();

  if (!fileRow || fileRow.status !== "ready" || fileRow.project_id !== document.project_id) {
    return jsonError("Stored file for this document is unavailable.", 409, "invalid_record");
  }

  const { data: parts } = await admin
    .from("file_parts")
    .select("part_index,telegram_file_id")
    .eq("file_id", document.file_id)
    .order("part_index", { ascending: true });

  const ordered = (parts ?? [])
    .filter((part: Record<string, unknown>) => typeof part.telegram_file_id === "string")
    .sort((left: Record<string, unknown>, right: Record<string, unknown>) => Number(left.part_index) - Number(right.part_index));

  if (!ordered.length) return jsonError("No stored parts for this document.", 404, "no_parts");

  const storage = await resolveProjectStorage(document.project_id);
  if (!storage) return jsonError("The storage connection for this document is unavailable.", 503, "storage_unavailable");

  const url = new URL(request.url);
  const mime = String(fileRow.mime_type || "application/octet-stream").toLowerCase();
  const inline = url.searchParams.get("download") === "1" ? false : isInlineSafe(mime);
  const name = String(fileRow.name || document.name);

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for (const part of ordered) {
          const downloaded = await storage.adapter.downloadPart(String(part.telegram_file_id));
          const reader = downloaded.body.getReader();
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (value) controller.enqueue(value);
          }
        }
        controller.close();
      } catch (error) {
        controller.error(error);
      }
    },
  });

  await logAdminAction(
    { id: actor.user.id, email: actor.user.email },
    inline ? "recruitment.document.preview" : "recruitment.document.download",
    "recruitment_document",
    document.id,
    { applicant_id: document.applicant_id, owner: isOwner, inline },
  );

  const headers: Record<string, string> = {
    "content-type": mime,
    "content-disposition": contentDisposition(name, inline),
    "cache-control": "private, no-store, max-age=0",
    "x-content-type-options": "nosniff",
    "x-frame-options": "SAMEORIGIN",
    "referrer-policy": "no-referrer",
    "content-security-policy": "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; sandbox",
    "x-robots-tag": "noindex, nofollow",
  };
  if (Number(fileRow.size_bytes) > 0) headers["content-length"] = String(fileRow.size_bytes);

  return new Response(stream, { headers });
}
