import {
  authenticateApiKey,
  apiError,
  apiJson,
  isApiAuthFailure,
  logApiRequest,
} from "@/lib/api-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const startedAt = Date.now();
  const auth = await authenticateApiKey(request, "files:read");
  if (isApiAuthFailure(auth)) return auth.response;
  const { context } = auth;

  const url = new URL(request.url);
  const limit = Math.min(Math.max(Number(url.searchParams.get("limit") ?? 50), 1), 200);
  const search = url.searchParams.get("search");
  const folderId = url.searchParams.get("folder");

  let query = context.admin
    .from("files")
    .select(
      "id,name,mime_type,size_bytes,parts_count,status,folder_id,download_count,created_at",
    )
    .eq("user_id", context.userId)
    .eq("project_id", context.projectId)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (search) query = query.ilike("name", `%${search}%`);
  if (folderId) query = query.eq("folder_id", folderId);

  const { data, error } = await query;
  const response = error
    ? apiError(error.message, 500, "query_failed")
    : apiJson({
        data: data ?? [],
        meta: { count: data?.length ?? 0, limit, project_id: context.projectId },
      });

  await logApiRequest({
    context,
    request,
    path: url.pathname,
    status: response.status,
    startedAt,
  });
  return response;
}
