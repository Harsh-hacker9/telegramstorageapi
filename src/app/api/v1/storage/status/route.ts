import { authenticateApiKey, apiJson, isApiAuthFailure, logApiRequest } from "@/lib/api-auth";
import { resolveProjectStorage } from "@/lib/storage/resolve";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function GET(request: Request) {
  const startedAt = Date.now();
  const auth = await authenticateApiKey(request, "files:read");
  if (isApiAuthFailure(auth)) return auth.response;
  const { context } = auth;

  const storage = await resolveProjectStorage(context.projectId);

  let connection: { ok: boolean; detail: string } = {
    ok: false,
    detail: "No Telegram connection is linked to this project.",
  };
  if (storage) {
    connection = await storage.adapter.healthCheck();
  }

  const { data: files } = await context.admin
    .from("files")
    .select("status")
    .eq("user_id", context.userId)
    .eq("project_id", context.projectId);

  const counts: Record<string, number> = {};
  for (const row of (files ?? []) as any[]) {
    counts[row.status] = (counts[row.status] ?? 0) + 1;
  }

  const response = apiJson({
    project_id: context.projectId,
    key: { id: context.apiKeyId, scopes: context.scopes, rate_limit_per_minute: context.rateLimit },
    connection,
    files: {
      ready: counts.ready ?? 0,
      uploading: counts.uploading ?? 0,
      failed: counts.failed ?? 0,
    },
    server_time: new Date().toISOString(),
  });

  await logApiRequest({ context, request, path: "/api/v1/storage/status", status: 200, startedAt });
  return response;
}
