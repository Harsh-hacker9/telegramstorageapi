import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/db/server";
import { createAdminClient } from "@/lib/db/admin";
import { isConfigured } from "@/lib/env";
import type {
  ActivityPoint,
  AdminStats,
  ApiLogRow,
  DashboardStats,
  FileWithProject,
  FolderRow,
  PlatformSettings,
  Profile,
  StorageProject,
  TelegramConnection,
} from "@/lib/types";

export const getSessionUser = cache(async () => {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
});

export async function requireUser() {
  if (!isConfigured()) redirect("/setup");

  const { supabase, user } = await getSessionUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("id,email,full_name,avatar_url,role,status,storage_quota_bytes,created_at,updated_at")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile) {
    // Auth user without a profile row (e.g. trigger not installed yet).
    const { error } = await supabase.from("profiles").upsert(
      {
        id: user.id,
        email: user.email ?? "",
        full_name: (user.user_metadata?.full_name as string) || user.email?.split("@")[0] || "User",
      },
      { onConflict: "id" },
    );
    if (error) redirect("/login?error=profile_missing");
    return requireUserProfile(supabase, user.id, user.email ?? "", user.user_metadata);
  }

  if (profile.status === "suspended") redirect("/suspended");

  return { supabase, user, profile: profile as Profile };
}

async function requireUserProfile(supabase: any, id: string, email: string, meta: any) {
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", id).single();
  if (!profile) redirect("/login?error=profile_missing");
  if (profile.status === "suspended") redirect("/suspended");
  return { supabase, user: { id, email, user_metadata: meta } as any, profile: profile as Profile };
}

export async function requireAdmin() {
  const context = await requireUser();
  if (context.profile.role !== "admin") redirect("/dashboard");
  return context;
}

export const getPlatformSettings = cache(async (): Promise<PlatformSettings> => {
  const supabase = createClient();
  const { data } = await supabase.from("platform_settings").select("*").eq("id", "global").maybeSingle();
  return (
    (data as PlatformSettings) ?? {
      id: "global",
      site_name: "TeleStore Cloud",
      logo_url: null,
      support_email: null,
      registration_enabled: true,
      maintenance_mode: false,
      max_upload_bytes: 2147483648,
      max_parts_per_file: 512,
      api_rate_limit_per_minute: 60,
      default_storage_quota_bytes: 5368709120,
      updated_at: new Date().toISOString(),
    }
  );
});

export async function getUserProjects(userId: string): Promise<StorageProject[]> {
  const supabase = createClient();
  const { data } = await supabase
    .from("storage_projects")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  return (data as StorageProject[]) ?? [];
}

export async function getUserConnections(userId: string): Promise<TelegramConnection[]> {
  const supabase = createClient();
  const { data } = await supabase
    .from("telegram_connections")
    .select(
      "id,user_id,label,bot_username,bot_id,channel_id,channel_title,status,last_checked_at,last_error,created_at,updated_at",
    )
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  return (data as TelegramConnection[]) ?? [];
}

export async function getUserFolders(userId: string, projectId?: string): Promise<FolderRow[]> {
  const supabase = createClient();
  let query = supabase.from("folders").select("*").eq("user_id", userId).order("name");
  if (projectId) query = query.eq("project_id", projectId);
  const { data } = await query;
  return (data as FolderRow[]) ?? [];
}

export async function getUserFiles(options: {
  userId: string;
  projectId?: string;
  folderId?: string | null;
  search?: string;
  limit?: number;
}): Promise<FileWithProject[]> {
  const supabase = createClient();
  let query = supabase
    .from("files")
    .select("*, storage_projects!files_project_id_fkey(name)")
    .eq("user_id", options.userId)
    .order("created_at", { ascending: false })
    .limit(options.limit ?? 200);

  if (options.projectId) query = query.eq("project_id", options.projectId);
  if (options.folderId !== undefined) {
    query = options.folderId === null ? query.is("folder_id", null) : query.eq("folder_id", options.folderId);
  }
  if (options.search) query = query.ilike("name", `%${options.search}%`);

  const { data } = await query;
  return (data as FileWithProject[]) ?? [];
}

export async function getDashboard(userId: string) {
  const supabase = createClient();

  const [{ data: statsRow }, { data: series }, { data: recent }, { data: typeRows }] =
    await Promise.all([
      supabase.rpc("dashboard_stats"),
      supabase.rpc("user_activity_series", { days: 14 }),
      supabase
        .from("files")
        .select("id,name,mime_type,size_bytes,status,created_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(6),
      supabase.from("files").select("mime_type,size_bytes").eq("user_id", userId).limit(2000),
    ]);

  const stats: DashboardStats = {
    total_files: 0,
    total_bytes: 0,
    api_requests_30d: 0,
    api_requests_24h: 0,
    projects: 0,
    connections: 0,
    active_keys: 0,
    shared_links: 0,
    quota_bytes: 5368709120,
    ...(statsRow ?? {}),
  };

  const byType = new Map<string, { bytes: number; files: number }>();
  for (const row of typeRows ?? []) {
    const key = (row.mime_type || "other").split("/")[0];
    const current = byType.get(key) ?? { bytes: 0, files: 0 };
    current.bytes += Number(row.size_bytes ?? 0);
    current.files += 1;
    byType.set(key, current);
  }

  return {
    stats,
    series: ((series ?? []) as ActivityPoint[]).map((point) => ({
      ...point,
      uploads: Number(point.uploads),
      bytes: Number(point.bytes),
      api_calls: Number(point.api_calls),
    })),
    recent: recent ?? [],
    byType: Array.from(byType.entries()).map(([type, value]) => ({ type, ...value })),
  };
}

export async function getAdminStats() {
  const supabase = createClient();
  const [{ data: stats }, { data: series }, { data: logs }] = await Promise.all([
    supabase.rpc("admin_stats"),
    supabase.rpc("admin_activity_series", { days: 14 }),
    supabase
      .from("admin_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(8),
  ]);
  return {
    stats: (stats ?? {}) as AdminStats,
    series: (series ?? []) as { day: string; uploads: number; api_calls: number }[],
    logs: logs ?? [],
  };
}

export async function getAdminUsers(search?: string) {
  const supabase = createClient();
  let query = supabase
    .from("profiles")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(200);
  if (search) query = query.or(`email.ilike.%${search}%,full_name.ilike.%${search}%`);
  const { data } = await query;
  return (data as Profile[]) ?? [];
}

export async function getAdminFiles(search?: string) {
  const supabase = createClient();
  let query = supabase
    .from("files")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(200);
  if (search) query = query.ilike("name", `%${search}%`);
  const { data } = await query;
  return (data as FileWithProject[]) ?? [];
}

export async function getApiLogs(userId: string, limit = 100): Promise<ApiLogRow[]> {
  const supabase = createClient();
  const { data } = await supabase
    .from("api_logs")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);
  return (data as ApiLogRow[]) ?? [];
}

export async function logAdminAction(
  actor: { id: string; email: string },
  action: string,
  targetType: string,
  targetId: string,
  metadata: Record<string, unknown> = {},
) {
  const admin = createAdminClient();
  await admin.from("admin_logs").insert({
    actor_id: actor.id,
    actor_email: actor.email,
    action,
    target_type: targetType,
    target_id: targetId,
    metadata,
  });
}
