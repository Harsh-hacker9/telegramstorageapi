import { createClient } from "@/lib/db/server";
import { createAdminClient } from "@/lib/db/admin";
import { encryptSecret } from "@/lib/crypto";
import { getChat, getChatMember, getMe, normaliseChannelId } from "@/lib/telegram";
import { jsonError, jsonOk } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const TOKEN_PATTERN = /^\d{6,12}:[A-Za-z0-9_-]{25,}$/;

export async function POST(request: Request) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return jsonError("Sign in first.", 401);

  const { data: profile } = await supabase.from("profiles").select("status").eq("id", user.id).maybeSingle();
  if (!profile || profile.status !== "active") return jsonError("Account is not active.", 403);

  const body = await request.json().catch(() => null);
  const label = String(body?.label ?? "").trim().slice(0, 80);
  const botToken = String(body?.botToken ?? "").trim();
  const channelInput = String(body?.channelId ?? "").trim();

  if (!label) return jsonError("Give this connection a name.", 400);
  if (!TOKEN_PATTERN.test(botToken)) {
    return jsonError("That does not look like a bot token. Copy it from @BotFather.", 400);
  }
  if (!channelInput) return jsonError("Channel ID is required.", 400);

  const channelId = normaliseChannelId(channelInput);

  const { count } = await supabase
    .from("telegram_connections")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id);

  if ((count ?? 0) >= 10) return jsonError("You reached the connection limit (10).", 400);

  try {
    const [bot, chat] = await Promise.all([getMe(botToken), getChat(botToken, channelId)]);

    // A private chat cannot receive files as a channel; require channel/supergroup/group.
    if (!["channel", "supergroup", "group"].includes(chat.type)) {
      return jsonError("That chat is not a channel or group. Create a private channel and add the bot as admin.", 400);
    }

    // Verify the bot can post (admin rights) where Telegram exposes membership.
    try {
      const member = await getChatMember(botToken, channelId, bot.id);
      if (chat.type === "channel" && !["administrator", "creator"].includes(member.status)) {
        return jsonError("Add this bot as an administrator of the channel with posting rights.", 400);
      }
    } catch {
      /* getChatMember can be restricted for some chat types — getChat success is enough. */
    }

    const { data: connection, error } = await supabase
      .from("telegram_connections")
      .insert({
        user_id: user.id,
        label,
        bot_username: bot.username,
        bot_id: bot.id,
        channel_id: channelId,
        channel_title: chat.title || chat.username || channelId,
        status: "active",
        last_checked_at: new Date().toISOString(),
        last_error: null,
      })
      .select()
      .single();

    if (error) return jsonError(error.message, 400);

    const admin = createAdminClient();
    const { error: secretError } = await admin.from("telegram_secrets").insert({
      connection_id: connection.id,
      bot_token_encrypted: encryptSecret(botToken),
    });

    if (secretError) {
      await supabase.from("telegram_connections").delete().eq("id", connection.id);
      return jsonError("Could not store the token securely. Check TELEGRAM_ENCRYPTION_KEY.", 500);
    }

    return jsonOk({ connection });
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : "Telegram verification failed.", 400);
  }
}
