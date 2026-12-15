import { createAdminClient } from "@/lib/db/admin";
import { decryptSecret } from "@/lib/crypto";
import { TelegramStorageAdapter } from "./telegram";
import type { StorageAdapter } from "./types";

export type ResolvedStorage = {
  adapter: StorageAdapter;
  channelId: string;
  project: { id: string; user_id: string; name: string; is_active: boolean; connection_id: string | null };
  connection: { id: string; label: string; status: string };
};

/**
 * Loads and decrypts the Telegram credentials for a storage project.
 * Server-only: uses the service role client.
 */
export async function resolveProjectStorage(projectId: string): Promise<ResolvedStorage | null> {
  const admin = createAdminClient();

  const { data: project } = await admin
    .from("storage_projects")
    .select("id,user_id,name,is_active,connection_id")
    .eq("id", projectId)
    .maybeSingle();

  if (!project || !project.connection_id) return null;

  const { data: connection } = await admin
    .from("telegram_connections")
    .select("id,label,status,channel_id")
    .eq("id", project.connection_id)
    .maybeSingle();

  if (!connection) return null;

  const { data: secret } = await admin
    .from("telegram_secrets")
    .select("bot_token_encrypted")
    .eq("connection_id", connection.id)
    .maybeSingle();

  if (!secret?.bot_token_encrypted) return null;

  let token: string;
  try {
    token = decryptSecret(secret.bot_token_encrypted);
  } catch {
    return null;
  }

  return {
    adapter: new TelegramStorageAdapter(token, connection.channel_id),
    channelId: connection.channel_id,
    project,
    connection: { id: connection.id, label: connection.label, status: connection.status },
  };
}

export async function markConnectionHealthy(connectionId: string) {
  const admin = createAdminClient();
  await admin
    .from("telegram_connections")
    .update({ status: "active", last_error: null, last_checked_at: new Date().toISOString() })
    .eq("id", connectionId);
}

export async function markConnectionError(connectionId: string, message: string) {
  const admin = createAdminClient();
  await admin
    .from("telegram_connections")
    .update({ status: "error", last_error: message.slice(0, 500), last_checked_at: new Date().toISOString() })
    .eq("id", connectionId);
}
