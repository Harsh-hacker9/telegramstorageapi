"use server";

import { revalidatePath } from "next/cache";
import { logAdminAction, requireAdmin } from "@/lib/data";
import { createAdminClient } from "@/lib/db/admin";
import { resolveProjectStorage } from "@/lib/storage/resolve";

type ActionResult = { ok: boolean; error?: string };

async function adminCount(): Promise<number> {
  const admin = createAdminClient();
  const { count } = await admin
    .from("profiles")
    .select("id", { count: "exact", head: true })
    .eq("role", "admin");
  return count ?? 0;
}

export async function setUserStatus(userId: string, status: "active" | "suspended"): Promise<ActionResult> {
  const { profile } = await requireAdmin();
  if (userId === profile.id) return { ok: false, error: "You cannot change your own status." };

  const admin = createAdminClient();
  const { data: target } = await admin
    .from("profiles")
    .select("email,role")
    .eq("id", userId)
    .maybeSingle();
  if (!target) return { ok: false, error: "User not found." };

  const { error } = await admin.from("profiles").update({ status }).eq("id", userId);
  if (error) return { ok: false, error: error.message };

  // Suspension also revokes sessions by banning the auth user.
  await admin.auth.admin.updateUserById(userId, {
    ban_duration: status === "suspended" ? "876000h" : "none",
  });

  await logAdminAction(profile, `user.${status === "suspended" ? "suspend" : "reactivate"}`, "user", userId, {
    email: target.email,
  });

  revalidatePath("/admin/users");
  revalidatePath("/admin/security");
  return { ok: true };
}

export async function setUserRole(userId: string, role: "admin" | "user"): Promise<ActionResult> {
  const { profile } = await requireAdmin();
  if (userId === profile.id) return { ok: false, error: "You cannot change your own role." };

  if (role === "user" && (await adminCount()) <= 1) {
    return { ok: false, error: "The platform needs at least one administrator." };
  }

  const admin = createAdminClient();
  const { error } = await admin.from("profiles").update({ role }).eq("id", userId);
  if (error) return { ok: false, error: error.message };

  await logAdminAction(profile, "user.role_change", "user", userId, { role });
  revalidatePath("/admin/users");
  return { ok: true };
}

export async function setUserQuota(userId: string, quotaMb: number): Promise<ActionResult> {
  const { profile } = await requireAdmin();
  if (!Number.isFinite(quotaMb) || quotaMb < 0) return { ok: false, error: "Quota must be zero or more." };

  const admin = createAdminClient();
  const bytes = Math.round(quotaMb * 1024 * 1024);
  const { error } = await admin.from("profiles").update({ storage_quota_bytes: bytes }).eq("id", userId);
  if (error) return { ok: false, error: error.message };

  await logAdminAction(profile, "user.quota_change", "user", userId, { quota_mb: quotaMb });
  revalidatePath("/admin/users");
  return { ok: true };
}

export async function deleteUser(userId: string): Promise<ActionResult> {
  const { profile } = await requireAdmin();
  if (userId === profile.id) return { ok: false, error: "You cannot delete your own account here." };

  const admin = createAdminClient();
  const { data: target } = await admin.from("profiles").select("email,role").eq("id", userId).maybeSingle();
  if (target?.role === "admin" && (await adminCount()) <= 1) {
    return { ok: false, error: "The platform needs at least one administrator." };
  }

  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) return { ok: false, error: error.message };

  await logAdminAction(profile, "user.delete", "user", userId, { email: target?.email ?? null });
  revalidatePath("/admin/users");
  return { ok: true };
}

export async function setProjectActive(projectId: string, active: boolean): Promise<ActionResult> {
  const { profile } = await requireAdmin();
  const admin = createAdminClient();
  const { error } = await admin.from("storage_projects").update({ is_active: active }).eq("id", projectId);
  if (error) return { ok: false, error: error.message };

  await logAdminAction(profile, "project.toggle", "project", projectId, { active });
  revalidatePath("/admin/api");
  return { ok: true };
}

export async function revokeApiKey(keyId: string): Promise<ActionResult> {
  const { profile } = await requireAdmin();
  const admin = createAdminClient();

  const { data: key } = await admin.from("api_keys").select("id,name,user_id").eq("id", keyId).maybeSingle();
  if (!key) return { ok: false, error: "Key not found." };

  const { error } = await admin
    .from("api_keys")
    .update({ status: "revoked", revoked_at: new Date().toISOString() })
    .eq("id", keyId);
  if (error) return { ok: false, error: error.message };

  await admin.from("api_key_secrets").delete().eq("api_key_id", keyId);
  await logAdminAction(profile, "api_key.revoke", "api_key", keyId, { name: key.name, owner: key.user_id });

  revalidatePath("/admin/api");
  return { ok: true };
}

export async function deleteFileAsAdmin(fileId: string): Promise<ActionResult> {
  const { profile } = await requireAdmin();
  const admin = createAdminClient();

  const { data: file } = await admin
    .from("files")
    .select("id,project_id,name,user_id")
    .eq("id", fileId)
    .maybeSingle();
  if (!file) return { ok: false, error: "File not found." };

  const { data: parts } = await admin
    .from("file_parts")
    .select("telegram_message_id")
    .eq("file_id", fileId);

  const storage = await resolveProjectStorage(file.project_id);
  if (storage) {
    await Promise.allSettled(
      (parts ?? [])
        .map((part) => part.telegram_message_id)
        .filter((id): id is number => typeof id === "number")
        .map((messageId) => storage.adapter.deleteMessage(messageId)),
    );
  }

  const { error } = await admin.from("files").delete().eq("id", fileId);
  if (error) return { ok: false, error: error.message };

  await logAdminAction(profile, "file.delete", "file", fileId, {
    name: file.name,
    owner: file.user_id,
  });

  revalidatePath("/admin/storage");
  revalidatePath("/admin");
  return { ok: true };
}

export async function savePlatformSettings(input: {
  siteName: string;
  logoUrl: string;
  supportEmail: string;
  registrationEnabled: boolean;
  maintenanceMode: boolean;
  maxUploadMb: number;
  maxParts: number;
  apiRateLimit: number;
  defaultQuotaGb: number;
}): Promise<ActionResult> {
  const { profile } = await requireAdmin();

  if (!input.siteName.trim()) return { ok: false, error: "Site name is required." };
  if (input.maxUploadMb < 1 || input.maxUploadMb > 2000) {
    return { ok: false, error: "Upload limit must be between 1 and 2000 MB." };
  }
  if (input.maxParts < 1 || input.maxParts > 2000) {
    return { ok: false, error: "Max parts must be between 1 and 2000." };
  }
  if (input.apiRateLimit < 1 || input.apiRateLimit > 100000) {
    return { ok: false, error: "API rate limit is out of range." };
  }

  const admin = createAdminClient();
  const { error } = await admin
    .from("platform_settings")
    .update({
      site_name: input.siteName.trim().slice(0, 80),
      logo_url: input.logoUrl.trim() || null,
      support_email: input.supportEmail.trim() || null,
      registration_enabled: input.registrationEnabled,
      maintenance_mode: input.maintenanceMode,
      max_upload_bytes: Math.round(input.maxUploadMb * 1024 * 1024),
      max_parts_per_file: Math.round(input.maxParts),
      api_rate_limit_per_minute: Math.round(input.apiRateLimit),
      default_storage_quota_bytes: Math.round(input.defaultQuotaGb * 1024 * 1024 * 1024),
      updated_at: new Date().toISOString(),
      updated_by: profile.id,
    })
    .eq("id", "global");

  if (error) return { ok: false, error: error.message };

  await logAdminAction(profile, "platform.settings_update", "platform", "global", {
    site_name: input.siteName,
    registration: input.registrationEnabled,
    maintenance: input.maintenanceMode,
  });

  revalidatePath("/admin/settings");
  revalidatePath("/admin");
  revalidatePath("/", "layout");
  return { ok: true };
}
