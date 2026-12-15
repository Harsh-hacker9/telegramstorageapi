import { createAdminClient } from "@/lib/db/admin";
import { sha256 } from "@/lib/crypto";

export type ApiAuthContext = {
  admin: ReturnType<typeof createAdminClient>;
  userId: string;
  projectId: string;
  apiKeyId: string;
  scopes: string[];
  rateLimit: number;
};

export type ApiAuthResult =
  | { ok: true; context: ApiAuthContext }
  | { ok: false; response: Response };

export function isApiAuthFailure(
  result: ApiAuthResult,
): result is { ok: false; response: Response } {
  return result.ok === false;
}

const jsonHeaders = { "content-type": "application/json; charset=utf-8" };

export function apiJson(data: unknown, status = 200, extraHeaders: Record<string, string> = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...jsonHeaders, ...extraHeaders },
  });
}

export function apiError(message: string, status = 400, code = "bad_request", extraHeaders: Record<string, string> = {}) {
  return apiJson({ error: { code, message } }, status, extraHeaders);
}

function bearerToken(request: Request): string | null {
  const header = request.headers.get("authorization") || "";
  const token = header.replace(/^Bearer\s+/i, "").trim();
  return token || null;
}

/**
 * Validates a Bearer API key:
 *  - looks up the SHA-256 hash (raw keys are never stored)
 *  - verifies key, project and connection are active
 *  - enforces the scope and the per-key rate limit
 *  - records usage counters
 */
export async function authenticateApiKey(
  request: Request,
  requiredScope?: string,
): Promise<ApiAuthResult> {
  const raw = bearerToken(request);
  if (!raw) {
    return {
      ok: false,
      response: apiError("Missing API key. Send Authorization: Bearer <key>.", 401, "missing_api_key"),
    };
  }

  let admin: any;
  try {
    admin = createAdminClient();
  } catch {
    return {
      ok: false,
      response: apiError("API is not configured on this deployment.", 503, "service_unavailable"),
    };
  }

  const { data: secret, error: secretError } = await admin
    .from("api_key_secrets")
    .select("api_key_id")
    .eq("key_hash", sha256(raw))
    .maybeSingle();

  if (secretError) {
    return { ok: false, response: apiError("API backend unavailable.", 503, "service_unavailable") };
  }

  if (!secret) {
    return { ok: false, response: apiError("Invalid API key.", 401, "invalid_api_key") };
  }

  const { data: key } = await admin
    .from("api_keys")
    .select("id,user_id,project_id,scopes,status,rate_limit_per_minute,request_count")
    .eq("id", secret.api_key_id)
    .maybeSingle();

  if (!key || key.status !== "active") {
    return { ok: false, response: apiError("This API key has been revoked.", 401, "revoked_api_key") };
  }

  const { data: project } = await admin
    .from("storage_projects")
    .select("id,user_id,is_active")
    .eq("id", key.project_id)
    .maybeSingle();

  if (!project || !project.is_active || project.user_id !== key.user_id) {
    return { ok: false, response: apiError("This storage project is disabled.", 403, "project_disabled") };
  }

  if (requiredScope && !(key.scopes ?? []).includes(requiredScope)) {
    return {
      ok: false,
      response: apiError(`This key is missing the "${requiredScope}" scope.`, 403, "insufficient_scope"),
    };
  }

  const limit = key.rate_limit_per_minute ?? 60;
  const { data: allowed, error: rateError } = await admin.rpc("bump_api_rate", {
    p_key: key.id,
    p_limit: limit,
  });

  if (rateError) {
    return { ok: false, response: apiError("Rate limiter unavailable.", 500, "server_error") };
  }
  if (!allowed) {
    return {
      ok: false,
      response: apiError("Rate limit exceeded. Try again shortly.", 429, "rate_limited", {
        "retry-after": "60",
        "x-ratelimit-limit": String(limit),
      }),
    };
  }

  await admin
    .from("api_keys")
    .update({ last_used_at: new Date().toISOString(), request_count: Number(key.request_count ?? 0) + 1 })
    .eq("id", key.id);

  return {
    ok: true,
    context: {
      admin,
      userId: key.user_id,
      projectId: key.project_id,
      apiKeyId: key.id,
      scopes: key.scopes ?? [],
      rateLimit: limit,
    },
  };
}

export async function logApiRequest(input: {
  context: Pick<ApiAuthContext, "admin" | "userId" | "projectId" | "apiKeyId">;
  request: Request;
  path: string;
  status: number;
  startedAt: number;
}) {
  const ip =
    input.request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    input.request.headers.get("x-real-ip") ||
    "unknown";

  try {
    await input.context.admin.from("api_logs").insert({
      user_id: input.context.userId,
      api_key_id: input.context.apiKeyId,
      project_id: input.context.projectId,
      method: input.request.method,
      path: input.path,
      status_code: input.status,
      duration_ms: Math.max(1, Date.now() - input.startedAt),
      ip,
      user_agent: (input.request.headers.get("user-agent") || "").slice(0, 250),
    });
  } catch {
    /* logging must never break an API response */
  }
}
