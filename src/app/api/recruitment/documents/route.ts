import { randomUUID } from "node:crypto";
import { createAdminClient } from "@/lib/db/admin";
import { getPlatformSettings } from "@/lib/data";
import { jsonError, jsonOk } from "@/lib/http";
import { safeFilename } from "@/lib/utils";
import {
  DOCUMENT_RATE_LIMIT_PER_MINUTE,
  MAX_CHUNKS,
  MAX_DOCUMENT_BYTES,
  STAGING_CHUNK_BYTES,
  STAGING_TTL_MS,
  allowRecruitmentRequest,
  getActor,
  inactiveAccount,
  normalizeMime,
  publicDocumentView,
  publicUploadView,
  purgeExpiredStaging,
  resolveRecruitmentProjectId,
  totalChunksFor,
  unauthenticated,
  type RecruitmentDocument,
  type RecruitmentUpload,
} from "@/lib/recruitment";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * POST /api/recruitment/documents
 * Opens a staged upload session. Body: { name, mime_type, size_bytes }.
 */
export async function POST(request: Request) {
  const actor = await getActor();
  if (!actor) return unauthenticated();
  if (!actor.isActive) return inactiveAccount();

  if (!(await allowRecruitmentRequest(`documents:${actor.user.id}`, DOCUMENT_RATE_LIMIT_PER_MINUTE))) {
    return jsonError("Too many upload attempts. Try again in a minute.", 429, "rate_limited");
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return jsonError("Invalid JSON body.", 400, "invalid_body");

  const name = safeFilename(String((body as Record<string, unknown>).name ?? ""));
  const mime = normalizeMime((body as Record<string, unknown>).mime_type);
  const sizeBytes = Number((body as Record<string, unknown>).size_bytes);

  if (!name || name === "file") return jsonError("Document name is required.", 400, "invalid_name");
  if (!mime) return jsonError("This file type is not allowed for recruitment documents.", 415, "unsupported_type");
  if (!Number.isInteger(sizeBytes) || sizeBytes <= 0) {
    return jsonError("size_bytes must be a positive integer.", 400, "invalid_size");
  }

  const settings = await getPlatformSettings();
  const platformLimit = Math.max(1, Math.min(MAX_DOCUMENT_BYTES, Number(settings.max_upload_bytes) || MAX_DOCUMENT_BYTES));
  if (sizeBytes > platformLimit) {
    return jsonError(
      `Document is larger than the ${Math.floor(platformLimit / 1024 / 1024)} MB limit.`,
      413,
      "payload_too_large",
    );
  }

  const totalChunks = totalChunksFor(sizeBytes);
  if (totalChunks > MAX_CHUNKS) return jsonError("Document needs too many chunks.", 413, "payload_too_large");

  const projectId = await resolveRecruitmentProjectId();
  if (!projectId) {
    return jsonError(
      "No recruitment storage project is configured. An admin must connect Telegram and create an active storage project.",
      503,
      "storage_unavailable",
    );
  }

  await purgeExpiredStaging().catch(() => undefined);

  const admin = createAdminClient();
  const now = new Date();
  const upload = {
    id: randomUUID(),
    applicant_id: actor.user.id,
    applicant_email: actor.user.email,
    name,
    mime_type: mime,
    size_bytes: sizeBytes,
    total_chunks: totalChunks,
    chunk_size: STAGING_CHUNK_BYTES,
    project_id: projectId,
    status: "uploading",
    error: null,
    document_id: null,
    created_at: now.toISOString(),
    updated_at: now.toISOString(),
    expires_at: new Date(now.getTime() + STAGING_TTL_MS).toISOString(),
  };

  const { error } = await admin.from("recruitment_uploads").insert(upload);
  if (error) return jsonError("Could not start the upload.", 500, "db_error");

  return jsonOk({ data: publicUploadView(upload as unknown as RecruitmentUpload) }, 201);
}

/**
 * GET /api/recruitment/documents
 * Applicants see their own finished documents; admins see everything.
 */
export async function GET(request: Request) {
  const actor = await getActor();
  if (!actor) return unauthenticated();
  if (!actor.isActive) return inactiveAccount();

  const url = new URL(request.url);
  const limit = Math.min(Math.max(Number(url.searchParams.get("limit") ?? 50), 1), 200);
  const status = url.searchParams.get("status");
  const applicantId = url.searchParams.get("applicant");
  const admin = createAdminClient();

  let query = admin
    .from("recruitment_documents")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (actor.isAdmin) {
    if (status) query = query.eq("status", status);
    if (applicantId) query = query.eq("applicant_id", applicantId);
  } else {
    query = query.eq("applicant_id", actor.user.id);
  }

  const { data, error } = await query;
  if (error) return jsonError("Could not list documents.", 500, "db_error");

  const rows = (data ?? []) as RecruitmentDocument[];
  return jsonOk({
    data: rows.map((row) => publicDocumentView(row, actor.isAdmin)),
    meta: { count: rows.length, limit, scope: actor.isAdmin ? "admin" : "self" },
  });
}
