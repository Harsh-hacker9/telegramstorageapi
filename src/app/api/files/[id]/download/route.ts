import { createClient } from "@/lib/db/server";
import { resolveProjectStorage } from "@/lib/storage/resolve";
import { jsonError } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function contentDisposition(name: string, inline: boolean) {
  const ascii = name.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  return `${inline ? "inline" : "attachment"}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}

export async function GET(request: Request, context: { params: { id: string } }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return jsonError("Sign in to download files.", 401);

  const { data: profile } = await supabase.from("profiles").select("role,status").eq("id", user.id).maybeSingle();
  if (!profile || profile.status !== "active") return jsonError("Account is not active.", 403);

  const { data: file } = await supabase
    .from("files")
    .select("id,user_id,project_id,name,mime_type,size_bytes,status")
    .eq("id", context.params.id)
    .maybeSingle();

  if (!file) return jsonError("File not found.", 404);
  if (file.user_id !== user.id && profile.role !== "admin") return jsonError("File not found.", 404);
  if (file.status !== "ready") return jsonError("This file is not ready yet.", 409);

  const { data: parts } = await supabase
    .from("file_parts")
    .select("part_index,telegram_file_id")
    .eq("file_id", file.id)
    .order("part_index", { ascending: true });

  if (!parts?.length) return jsonError("No stored parts for this file.", 404);

  const storage = await resolveProjectStorage(file.project_id);
  if (!storage) return jsonError("The storage connection for this file is unavailable.", 503);

  const url = new URL(request.url);
  const inline = url.searchParams.get("inline") === "1";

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

  if (file.user_id === user.id) {
    await supabase
      .from("files")
      .update({ download_count: (await currentDownloads(supabase, file.id)) + 1 })
      .eq("id", file.id);
  }

  const headers: Record<string, string> = {
    "content-type": file.mime_type || "application/octet-stream",
    "content-disposition": contentDisposition(file.name, inline),
    "cache-control": "private, no-store",
    "x-content-type-options": "nosniff",
  };
  if (Number(file.size_bytes) > 0) headers["content-length"] = String(file.size_bytes);

  return new Response(stream, { headers });
}

async function currentDownloads(supabase: any, fileId: string): Promise<number> {
  const { data } = await supabase.from("files").select("download_count").eq("id", fileId).maybeSingle();
  return Number(data?.download_count ?? 0);
}
