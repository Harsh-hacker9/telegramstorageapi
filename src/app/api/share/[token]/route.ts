import { createAdminClient } from "@/lib/db/admin";
import { resolveProjectStorage } from "@/lib/storage/resolve";
import { jsonError } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(_request: Request, context: { params: { token: string } }) {
  const admin = createAdminClient();

  const { data: link } = await admin
    .from("shared_links")
    .select("id,file_id,token,expires_at,max_downloads,download_count")
    .eq("token", context.params.token)
    .maybeSingle();

  if (!link) return jsonError("This link does not exist.", 404);
  if (link.expires_at && new Date(link.expires_at).getTime() < Date.now()) {
    return jsonError("This link has expired.", 410);
  }
  if (link.max_downloads && Number(link.download_count) >= Number(link.max_downloads)) {
    return jsonError("This link reached its download limit.", 410);
  }

  const { data: file } = await admin
    .from("files")
    .select("id,project_id,name,mime_type,size_bytes,status")
    .eq("id", link.file_id)
    .maybeSingle();

  if (!file || file.status !== "ready") return jsonError("The shared file is unavailable.", 404);

  const { data: parts } = await admin
    .from("file_parts")
    .select("part_index,telegram_file_id")
    .eq("file_id", file.id)
    .order("part_index", { ascending: true });

  if (!parts?.length) return jsonError("The shared file has no stored parts.", 404);

  const storage = await resolveProjectStorage(file.project_id);
  if (!storage) return jsonError("The storage connection is unavailable.", 503);

  await admin
    .from("shared_links")
    .update({ download_count: Number(link.download_count) + 1 })
    .eq("id", link.id);

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for (const part of parts) {
          const downloaded = await storage.adapter.downloadPart(part.telegram_file_id);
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

  const ascii = file.name.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");

  const headers: Record<string, string> = {
    "content-type": file.mime_type || "application/octet-stream",
    "content-disposition": `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(file.name)}`,
    "cache-control": "private, no-store",
    "x-content-type-options": "nosniff",
  };
  if (Number(file.size_bytes) > 0) headers["content-length"] = String(file.size_bytes);

  return new Response(stream, { headers });
}
