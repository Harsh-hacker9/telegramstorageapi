import { createClient } from "@/lib/db/server";
import { createAdminClient } from "@/lib/db/admin";
import { decryptSecret } from "@/lib/crypto";
import { getChat, getMe } from "@/lib/telegram";
import { jsonError, jsonOk } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function loadConnection(userId: string, connectionId: string) {
  const supabase = createClient();
  const { data: connection } = await supabase
    .from("telegram_connections")
    .select("id,user_id,label,channel_id")
    .eq("id", connectionId)
    .maybeSingle();
  if (!connection || connection.user_id !== userId) return null;
  return connection;
}

export async function POST(_request: Request, context: { params: { id: string } }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return jsonError("Sign in first.", 401);

  const connection = await loadConnection(user.id, context.params.id);
  if (!connection) return jsonError("Connection not found.", 404);

  const admin = createAdminClient();
  const { data: secret } = await admin
    .from("telegram_secrets")
    .select("bot_token_encrypted")
    .eq("connection_id", connection.id)
    .maybeSingle();

  if (!secret?.bot_token_encrypted) return jsonError("Stored credentials are missing.", 500);

  try {
    const token = decryptSecret(secret.bot_token_encrypted);
    const [bot, chat] = await Promise.all([getMe(token), getChat(token, connection.channel_id)]);

    await supabase
      .from("telegram_connections")
      .update({
        status: "active",
        last_checked_at: new Date().toISOString(),
        last_error: null,
        bot_username: bot.username,
        channel_title: chat.title || chat.username || connection.channel_id,
      })
      .eq("id", connection.id);

    return jsonOk({
      ok: true,
      bot: bot.username,
      channel: chat.title || chat.username || connection.channel_id,
      type: chat.type,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Verification failed";
    await supabase
      .from("telegram_connections")
      .update({ status: "error", last_error: message.slice(0, 500), last_checked_at: new Date().toISOString() })
      .eq("id", connection.id);
    return jsonError(message, 400);
  }
}

export async function DELETE(_request: Request, context: { params: { id: string } }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return jsonError("Sign in first.", 401);

  const connection = await loadConnection(user.id, context.params.id);
  if (!connection) return jsonError("Connection not found.", 404);

  const admin = createAdminClient();
  await admin.from("telegram_secrets").delete().eq("connection_id", connection.id);

  const { error } = await supabase.from("telegram_connections").delete().eq("id", connection.id);
  if (error) return jsonError(error.message, 400);

  return jsonOk({ deleted: true });
}
