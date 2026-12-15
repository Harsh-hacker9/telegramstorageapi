import { getDb, getSessionUser } from "@/lib/firebase/admin";
import { createAdminClient } from "@/lib/db/admin";
import { jsonError } from "@/lib/http";

/**
 * Recruitment document pipeline.
 *
 * Browser -> this app in 400 KB staging chunks (Firestore) -> finalize ->
 * 4 MB Telestore parts (Telegram) -> one `files` + `file_parts` record.
 *
 * Staging rows are deleted after finalize and after 24 h, whichever comes
 * first. Telegram file ids never leave the server: the applicant only ever
 * sees status metadata, an admin streams the bytes through this app.
 */

export const STAGING_CHUNK_BYTES = 400 * 1024;
export const FINAL_PART_BYTES = 4 * 1024 * 1024;
export const MAX_DOCUMENT_BYTES = 20 * 1024 * 1024;
export const MAX_CHUNKS = Math.ceil(MAX_DOCUMENT_BYTES / STAGING_CHUNK_BYTES);
export const STAGING_TTL_MS = 24 * 60 * 60 * 1000;

/** Hard cap on the raw body we are willing to buffer for one chunk request. */
export const MAX_CHUNK_BODY_BYTES = STAGING_CHUNK_BYTES + 8 * 1024;

/** Chunk uploads are cheap but they must not become a write amplifier. */
export const CHUNK_RATE_LIMIT_PER_MINUTE = 240;
export const DOCUMENT_RATE_LIMIT_PER_MINUTE = 20;

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "text/plain",
  "text/csv",
  "application/zip",
]);

/** Types the browser may render inline; everything else downloads. */
const INLINE_MIME_TYPES = new Set(["application/pdf", "image/png", "image/jpeg", "image/webp", "image/gif"]);

export type RecruitmentUploadStatus = "uploading" | "finalizing" | "ready" | "failed";

export type RecruitmentUpload = {
  id: string;
  applicant_id: string;
  applicant_email: string;
  name: string;
  mime_type: string;
  size_bytes: number;
  total_chunks: number;
  chunk_size: number;
  project_id: string;
  status: RecruitmentUploadStatus;
  error: string | null;
  document_id: string | null;
  created_at: string;
  updated_at: string;
  expires_at: string;
};

export type RecruitmentPart = { index: number; size_bytes: number };

export type RecruitmentDocument = {
  id: string;
  applicant_id: string;
  applicant_email: string;
  upload_id: string;
  file_id: string;
  project_id: string;
  name: string;
  mime_type: string;
  size_bytes: number;
  parts: RecruitmentPart[];
  status: "ready";
  finalized_at: string;
  created_at: string;
};

export type Actor = {
  user: { id: string; email: string };
  profile: { role?: string; status?: string } | null;
  isAdmin: boolean;
  isActive: boolean;
};

const UPLOADS = "recruitment_uploads";
const CHUNKS = "recruitment_upload_chunks";
const DOCUMENTS = "recruitment_documents";

export function normalizeMime(input: unknown): string | null {
  const value = String(input ?? "").toLowerCase().split(";")[0].trim();
  if (!value) return "application/octet-stream";
  return ALLOWED_MIME_TYPES.has(value) ? value : null;
}

export function isInlineSafe(mime: string): boolean {
  return INLINE_MIME_TYPES.has(mime.toLowerCase());
}

export function chunkLengthFor(sizeBytes: number, index: number): number {
  const remaining = sizeBytes - index * STAGING_CHUNK_BYTES;
  if (remaining <= 0) return 0;
  return Math.min(remaining, STAGING_CHUNK_BYTES);
}

export function totalChunksFor(sizeBytes: number): number {
  return Math.max(1, Math.ceil(sizeBytes / STAGING_CHUNK_BYTES));
}

export function contentDisposition(name: string, inline: boolean): string {
  const ascii = name.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  return `${inline ? "inline" : "attachment"}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}

/** Signed-in actor with a fresh profile read (role/status are never trusted from the client). */
export async function getActor(): Promise<Actor | null> {
  const user = await getSessionUser();
  if (!user) return null;

  const snapshot = await getDb().collection("profiles").doc(user.id).get();
  const profile = (snapshot.data() ?? null) as Actor["profile"];
  return {
    user: { id: user.id, email: user.email },
    profile,
    isAdmin: profile?.role === "admin",
    isActive: profile?.status === "active",
  };
}

export function unauthenticated(): Response {
  return jsonError("Sign in first.", 401);
}

export function inactiveAccount(): Response {
  return jsonError("This account cannot upload documents right now.", 403);
}

/**
 * Documents live in one platform storage project so applicants do not need
 * their own bot. Configure `RECRUITMENT_PROJECT_ID`, otherwise the first
 * active project owned by an active admin is used.
 */
export async function resolveRecruitmentProjectId(): Promise<string | null> {
  const admin = createAdminClient();
  const configured = process.env.RECRUITMENT_PROJECT_ID?.trim();

  if (configured) {
    const { data } = await admin
      .from("storage_projects")
      .select("id,is_active")
      .eq("id", configured)
      .maybeSingle();
    return data?.is_active ? String(data.id) : null;
  }

  const { data: projects } = await admin
    .from("storage_projects")
    .select("id,user_id,is_active,created_at")
    .eq("is_active", true)
    .order("created_at", { ascending: true })
    .limit(200);

  for (const project of projects ?? []) {
    const { data: profile } = await admin
      .from("profiles")
      .select("role,status")
      .eq("id", project.user_id)
      .maybeSingle();
    if (profile?.role === "admin" && profile?.status === "active") return String(project.id);
  }

  return null;
}

/** Fixed-window limiter, transaction-backed so concurrent requests cannot bypass it. */
export async function allowRecruitmentRequest(bucket: string, limit: number): Promise<boolean> {
  const db = getDb();
  const ref = db.collection("api_rate_buckets").doc(`recruitment_${bucket}`);
  const window = new Date().toISOString().slice(0, 16);

  return db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(ref);
    const current = (snapshot.data() ?? {}) as Record<string, unknown>;
    const count = current.bucket === window ? Number(current.count ?? 0) + 1 : 1;
    transaction.set(
      ref,
      { bucket: window, count, updated_at: new Date().toISOString() },
      { merge: true },
    );
    return count <= limit;
  });
}

/** Atomically moves an upload from `uploading` to `finalizing` so finalize runs once. */
export async function claimUpload(
  uploadId: string,
  applicantId: string,
): Promise<{ ok: true; upload: RecruitmentUpload } | { ok: false; reason: "not_found" | "conflict" }> {
  const db = getDb();
  const ref = db.collection(UPLOADS).doc(uploadId);

  return db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists) return { ok: false as const, reason: "not_found" as const };
    const upload = { id: snapshot.id, ...(snapshot.data() as Record<string, unknown>) } as unknown as RecruitmentUpload;
    if (upload.applicant_id !== applicantId) return { ok: false as const, reason: "not_found" as const };
    if (upload.status !== "uploading") return { ok: false as const, reason: "conflict" as const };

    const updatedAt = new Date().toISOString();
    transaction.set(ref, { status: "finalizing", error: null, updated_at: updatedAt }, { merge: true });
    return { ok: true as const, upload: { ...upload, status: "finalizing", error: null, updated_at: updatedAt } };
  });
}

/** Removes every staged chunk of an upload (bounded by its declared chunk count). */
export async function purgeStaging(upload: Pick<RecruitmentUpload, "id" | "total_chunks">): Promise<void> {
  const db = getDb();
  const total = Math.min(Math.max(Number(upload.total_chunks) || 0, 0), MAX_CHUNKS);
  const ids = Array.from({ length: total }, (_, index) => `${upload.id}_${index}`);

  for (let offset = 0; offset < ids.length; offset += 20) {
    await Promise.all(
      ids.slice(offset, offset + 20).map((id) =>
        db.collection(CHUNKS).doc(id).delete().catch(() => undefined),
      ),
    );
  }
}

/** Best-effort housekeeping for uploads abandoned for more than 24 h. */
export async function purgeExpiredStaging(): Promise<void> {
  const admin = createAdminClient();
  const now = new Date().toISOString();

  const { data: open } = await admin.from(UPLOADS).select("id,total_chunks,status").eq("status", "uploading").limit(50);
  const { data: failed } = await admin.from(UPLOADS).select("id,total_chunks,status").eq("status", "failed").limit(50);
  const { data: claimed } = await admin.from(UPLOADS).select("id,total_chunks,status").eq("status", "finalizing").limit(50);

  const rows = [...(open ?? []), ...(failed ?? []), ...(claimed ?? [])] as Array<Record<string, any>>;
  for (const row of rows) {
    const createdAt = Date.parse(String(row.created_at ?? ""));
    const isStale = Number.isFinite(createdAt) && Date.now() - createdAt > STAGING_TTL_MS;
    const isClaimedButStuck = row.status === "finalizing" && isStale;
    if (!isStale && !isClaimedButStuck) continue;
    await purgeStaging({ id: String(row.id), total_chunks: Number(row.total_chunks ?? 0) });
    await admin.from(UPLOADS).update({ status: "failed", error: "Upload expired.", updated_at: now }).eq("id", row.id);
  }
}

export function publicUploadView(upload: RecruitmentUpload) {
  return {
    upload_id: upload.id,
    name: upload.name,
    mime_type: upload.mime_type,
    size_bytes: upload.size_bytes,
    chunk_size: upload.chunk_size,
    total_chunks: upload.total_chunks,
    status: upload.status,
    error: upload.error ?? null,
    document_id: upload.document_id ?? null,
    expires_at: upload.expires_at,
  };
}

/** Never exposes Telegram ids or storage project internals to the applicant. */
export function publicDocumentView(document: RecruitmentDocument, includeFileId: boolean) {
  return {
    id: document.id,
    name: document.name,
    mime_type: document.mime_type,
    size_bytes: document.size_bytes,
    status: document.status,
    parts_count: Array.isArray(document.parts) ? document.parts.length : 0,
    finalized_at: document.finalized_at,
    created_at: document.created_at,
    applicant_email: includeFileId ? document.applicant_email : undefined,
    file_id: includeFileId ? document.file_id : undefined,
    content_url: `/api/recruitment/documents/${document.id}/content`,
  };
}
