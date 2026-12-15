import { createAdminClient } from "@/lib/db/admin";
import { getDb } from "@/lib/firebase/admin";
import { jsonError, jsonOk } from "@/lib/http";
import {
  CHUNK_RATE_LIMIT_PER_MINUTE,
  MAX_CHUNK_BODY_BYTES,
  allowRecruitmentRequest,
  chunkLengthFor,
  getActor,
  inactiveAccount,
  unauthenticated,
  type RecruitmentUpload,
} from "@/lib/recruitment";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * POST /api/recruitment/documents/:id/chunks?index=N
 * Body: the raw 400 KB chunk (application/octet-stream).
 *
 * The chunk index is validated against the size declared when the session was
 * created, so a caller can neither overshoot the file nor inject extra bytes.
 */
export async function POST(request: Request, context: { params: { id: string } }) {
  const actor = await getActor();
  if (!actor) return unauthenticated();
  if (!actor.isActive) return inactiveAccount();

  const declaredLength = Number(request.headers.get("content-length") ?? 0);
  if (declaredLength > MAX_CHUNK_BODY_BYTES) {
    return jsonError("Chunk is larger than the 400 KB staging limit.", 413, "payload_too_large");
  }

  const url = new URL(request.url);
  const index = Number(url.searchParams.get("index") ?? request.headers.get("x-chunk-index") ?? "");
  if (!Number.isInteger(index) || index < 0) {
    return jsonError("A valid chunk index is required.", 400, "invalid_index");
  }

  if (!(await allowRecruitmentRequest(`chunks:${actor.user.id}`, CHUNK_RATE_LIMIT_PER_MINUTE))) {
    return jsonError("Too many chunk uploads. Slow down and retry.", 429, "rate_limited");
  }

  const admin = createAdminClient();
  const { data: uploadRow, error: uploadError } = await admin
    .from("recruitment_uploads")
    .select("*")
    .eq("id", context.params.id)
    .maybeSingle();

  if (uploadError) return jsonError("Upload backend unavailable.", 503, "db_error");
  const upload = uploadRow as RecruitmentUpload | null;

  // A document id that belongs to someone else is reported as missing.
  if (!upload || upload.applicant_id !== actor.user.id) return jsonError("Upload session not found.", 404, "not_found");
  if (upload.status !== "uploading") return jsonError("This upload is no longer accepting chunks.", 409, "invalid_state");
  if (Date.parse(upload.expires_at) < Date.now()) {
    return jsonError("This upload session expired. Start a new one.", 410, "expired");
  }
  if (index >= upload.total_chunks) return jsonError("Chunk index is out of range.", 400, "invalid_index");

  const expected = chunkLengthFor(upload.size_bytes, index);
  if (expected <= 0) return jsonError("Chunk index is out of range.", 400, "invalid_index");

  let body: ArrayBuffer;
  try {
    body = await request.arrayBuffer();
  } catch {
    return jsonError("Chunk body could not be read.", 400, "invalid_body");
  }

  if (body.byteLength !== expected) {
    return jsonError(
      `Chunk ${index} must be exactly ${expected} bytes (received ${body.byteLength}).`,
      400,
      "chunk_size_mismatch",
    );
  }

  const encoded = Buffer.from(body).toString("base64");

  const { error } = await admin.from("recruitment_upload_chunks").upsert(
    {
      id: `${upload.id}_${index}`,
      upload_id: upload.id,
      applicant_id: upload.applicant_id,
      part_index: index,
      size_bytes: body.byteLength,
      data: encoded,
      created_at: new Date().toISOString(),
    },
    { onConflict: "id" },
  );

  if (error) return jsonError("Could not store this chunk.", 500, "db_error");

  return jsonOk({ data: { index, size_bytes: body.byteLength, total_chunks: upload.total_chunks } });
}

/** DELETE /api/recruitment/documents/:id/chunks — abandons the staged upload. */
export async function DELETE(_request: Request, context: { params: { id: string } }) {
  const actor = await getActor();
  if (!actor) return unauthenticated();

  const admin = createAdminClient();
  const { data: uploadRow } = await admin
    .from("recruitment_uploads")
    .select("*")
    .eq("id", context.params.id)
    .maybeSingle();

  const upload = uploadRow as RecruitmentUpload | null;
  if (!upload || (upload.applicant_id !== actor.user.id && !actor.isAdmin)) {
    return jsonError("Upload session not found.", 404, "not_found");
  }
  if (upload.status !== "uploading" && upload.status !== "failed") {
    return jsonError("This upload can no longer be cancelled.", 409, "invalid_state");
  }

  const db = getDb();
  for (let offset = 0; offset < upload.total_chunks; offset += 20) {
    await Promise.all(
      Array.from({ length: Math.min(20, upload.total_chunks - offset) }, (_, step) =>
        db.collection("recruitment_upload_chunks").doc(`${upload.id}_${offset + step}`).delete().catch(() => undefined),
      ),
    );
  }

  await admin
    .from("recruitment_uploads")
    .update({ status: "failed", error: "Cancelled by the applicant.", updated_at: new Date().toISOString() })
    .eq("id", upload.id);

  return jsonOk({ data: { id: upload.id, status: "failed" } });
}
