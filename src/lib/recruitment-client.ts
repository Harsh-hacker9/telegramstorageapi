/**
 * Browser helper for the recruitment document pipeline:
 * 400 KB staging chunks to this app, then one finalize call.
 */

export const STAGING_CHUNK_BYTES = 400 * 1024;

const MIME_BY_EXTENSION: Record<string, string> = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  txt: "text/plain",
  csv: "text/csv",
  zip: "application/zip",
};

export type RecruitmentUploadTicket = {
  upload_id: string;
  name: string;
  mime_type: string;
  size_bytes: number;
  chunk_size: number;
  total_chunks: number;
  status: "uploading" | "finalizing" | "ready" | "failed";
  error: string | null;
  document_id: string | null;
  expires_at: string;
};

export type RecruitmentDocumentSummary = {
  id: string;
  name: string;
  mime_type: string;
  size_bytes: number;
  status: "ready";
  parts_count: number;
  finalized_at: string;
  created_at: string;
  applicant_email?: string;
  file_id?: string;
  content_url: string;
};

export class RecruitmentApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
  }
}

function resolveMime(file: File): string {
  const declared = (file.type || "").toLowerCase().split(";")[0].trim();
  if (declared) return declared;
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  return MIME_BY_EXTENSION[extension] ?? "application/octet-stream";
}

async function request<T>(input: string, init: RequestInit): Promise<T> {
  const response = await fetch(input, init);
  const payload = (await response.json().catch(() => null)) as
    | { data?: T; error?: string; code?: string }
    | null;

  if (!response.ok) {
    throw new RecruitmentApiError(
      payload?.error || `Request failed (${response.status}).`,
      response.status,
      payload?.code,
    );
  }
  return (payload?.data ?? (payload as T)) as T;
}

/**
 * Uploads one document: opens a session, pushes every 400 KB chunk and asks the
 * server to finalize. Progress runs 0–95 % for chunks, 100 % after finalize.
 */
export async function uploadRecruitmentDocument(
  file: File,
  options: {
    name?: string;
    mimeType?: string;
    onProgress?: (percent: number) => void;
    signal?: AbortSignal;
  } = {},
): Promise<RecruitmentDocumentSummary> {
  if (!file.size) throw new Error("Empty documents cannot be uploaded.");

  const ticket = await request<RecruitmentUploadTicket>("/api/recruitment/documents", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      name: options.name ?? file.name,
      mime_type: options.mimeType ?? resolveMime(file),
      size_bytes: file.size,
    }),
    signal: options.signal,
  });

  if (ticket.chunk_size !== STAGING_CHUNK_BYTES) {
    throw new Error("The server asked for an unsupported chunk size. Reload the page and retry.");
  }

  for (let index = 0; index < ticket.total_chunks; index += 1) {
    const start = index * STAGING_CHUNK_BYTES;
    const end = Math.min(file.size, start + STAGING_CHUNK_BYTES);
    const chunk = await file.slice(start, end).arrayBuffer();

    await request<{ index: number; size_bytes: number }>(
      `/api/recruitment/documents/${encodeURIComponent(ticket.upload_id)}/chunks?index=${index}`,
      {
        method: "POST",
        headers: { "content-type": "application/octet-stream" },
        body: chunk,
        signal: options.signal,
      },
    );

    options.onProgress?.(Math.min(95, Math.round(((index + 1) / ticket.total_chunks) * 95)));
  }

  const document = await request<RecruitmentDocumentSummary>(
    `/api/recruitment/documents/${encodeURIComponent(ticket.upload_id)}/finalize`,
    { method: "POST", signal: options.signal },
  );

  options.onProgress?.(100);
  return document;
}

export async function listRecruitmentDocuments(options: { limit?: number; status?: string } = {}) {
  const params = new URLSearchParams();
  if (options.limit) params.set("limit", String(options.limit));
  if (options.status) params.set("status", options.status);
  const suffix = params.toString() ? `?${params.toString()}` : "";

  const response = await fetch(`/api/recruitment/documents${suffix}`, { cache: "no-store" });
  const payload = (await response.json().catch(() => null)) as
    | { data?: RecruitmentDocumentSummary[]; error?: string }
    | null;
  if (!response.ok) throw new RecruitmentApiError(payload?.error || "Could not load documents.", response.status);
  return payload?.data ?? [];
}
