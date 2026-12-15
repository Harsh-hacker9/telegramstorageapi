import { authenticateApiKey, apiJson, isApiAuthFailure, logApiRequest } from "@/lib/api-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const startedAt = Date.now();
  const auth = await authenticateApiKey(request, "files:read");
  if (isApiAuthFailure(auth)) return auth.response;
  const { context } = auth;

  const [{ data: rows }, { data: profile }, { data: project }] = await Promise.all([
    context.admin
      .from("files")
      .select("size_bytes,folder_id")
      .eq("user_id", context.userId)
      .eq("project_id", context.projectId)
      .eq("status", "ready"),
    context.admin
      .from("profiles")
      .select("storage_quota_bytes")
      .eq("id", context.userId)
      .maybeSingle(),
    context.admin
      .from("storage_projects")
      .select("name,slug,is_active")
      .eq("id", context.projectId)
      .maybeSingle(),
  ]);

  const bytes = (rows ?? []).reduce((sum, row) => sum + Number(row.size_bytes), 0);

  const response = apiJson({
    project: {
      id: context.projectId,
      name: project?.name ?? null,
      slug: project?.slug ?? null,
      active: project?.is_active ?? false,
    },
    usage: {
      files: rows?.length ?? 0,
      bytes,
      quota_bytes: Number(profile?.storage_quota_bytes ?? 0),
    },
  });

  await logApiRequest({
    context,
    request,
    path: "/api/v1/storage/usage",
    status: 200,
    startedAt,
  });
  return response;
}
