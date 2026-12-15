export const PART_BYTES = 4 * 1024 * 1024;

export type UploadProgress = {
  fileName: string;
  percent: number;
  status: "queued" | "uploading" | "done" | "error";
  error?: string;
};

export async function uploadFileChunked(input: {
  file: File;
  projectId: string;
  folderId?: string | null;
  onProgress?: (percent: number) => void;
  signal?: AbortSignal;
}): Promise<{ fileId: string }> {
  const { file, projectId, folderId, onProgress, signal } = input;

  if (!file.size) throw new Error("Empty files cannot be uploaded.");

  const totalParts = Math.max(1, Math.ceil(file.size / PART_BYTES));
  let fileId: string | null = null;

  for (let index = 0; index < totalParts; index += 1) {
    const start = index * PART_BYTES;
    const end = Math.min(file.size, start + PART_BYTES);
    const chunk = file.slice(start, end);

    const form = new FormData();
    form.append("file", chunk, `${file.name}.part${index + 1}`);
    form.append("fileName", file.name);
    form.append("mimeType", file.type || "application/octet-stream");
    form.append("sizeBytes", String(file.size));
    form.append("totalParts", String(totalParts));
    form.append("partIndex", String(index));
    form.append("projectId", projectId);
    if (folderId) form.append("folderId", folderId);
    if (fileId) form.append("fileId", fileId);

    const response = await fetch("/api/files/upload", {
      method: "POST",
      body: form,
      signal,
    });

    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(payload?.error || `Upload failed (${response.status}).`);
    }

    fileId = payload.fileId as string;
    onProgress?.(Math.round(((index + 1) / totalParts) * 100));
  }

  return { fileId: fileId as string };
}

export async function downloadFileViaApi(file: { id: string; name: string }, inline = false) {
  const response = await fetch(`/api/files/${file.id}/download${inline ? "?inline=1" : ""}`);
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw new Error(payload?.error || "Download failed.");
  }
  return response.blob();
}

export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
