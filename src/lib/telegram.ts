import { telegramApiBase } from "@/lib/env";

export class TelegramError extends Error {}

export type TelegramBot = { id: number; username: string; first_name: string };
export type TelegramChat = { id: number; type: string; title?: string; username?: string };
export type TelegramFileRef = {
  file_id: string;
  file_unique_id: string;
  file_name?: string;
  file_size?: number;
};

export type TelegramMessage = {
  message_id: number;
  document?: TelegramFileRef;
  video?: TelegramFileRef;
  audio?: TelegramFileRef;
  animation?: TelegramFileRef;
  voice?: TelegramFileRef;
};

/**
 * Telegram decides the media type itself: an MP4 sent with sendDocument comes
 * back as `video`, audio as `audio`, GIFs as `animation`. Always read whichever
 * field carries the file reference.
 */
export function messageFile(message: TelegramMessage): TelegramFileRef | null {
  return (
    message.document ??
    message.video ??
    message.audio ??
    message.animation ??
    message.voice ??
    null
  );
}

export function normaliseChannelId(input: string): string {
  let value = (input ?? "").trim();
  const link = value.match(/^(?:https?:\/\/)?(?:t\.me|telegram\.me)\/(.+)$/i);
  if (link) value = link[1];
  value = value.replace(/^@/, "");
  if (/^-?\d+$/.test(value)) return value;
  return `@${value}`;
}

export function friendlyTelegramError(description: string | undefined, status: number): string {
  const text = description || `Telegram API returned ${status}`;
  if (/unauthorized|not found/i.test(text)) {
    return "Bot token is invalid. Copy the token again from @BotFather.";
  }
  if (/chat not found/i.test(text)) {
    return "Channel not found. Add the bot to your channel as an admin, then check the channel ID.";
  }
  if (/not enough rights|chat_admin_required/i.test(text)) {
    return "The bot needs permission to post messages in this channel.";
  }
  if (/webhook|setWebhook/i.test(text)) {
    return "This bot has a webhook configured, so it cannot be used with the cloud API. Disable the webhook in @BotFather.";
  }
  if (/too big|file is too big/i.test(text)) {
    return "The file (or chunk) is larger than this Telegram bot allows.";
  }
  if (/flood|retry after/i.test(text)) {
    return "Telegram is rate limiting requests. Try again in a moment.";
  }
  return text;
}

async function telegramRequest<T>(
  token: string,
  method: string,
  body: BodyInit | Record<string, unknown>,
  isForm = false,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${telegramApiBase()}/bot${token}/${method}`, {
      method: "POST",
      headers: isForm ? undefined : { "content-type": "application/json" },
      body: isForm ? (body as BodyInit) : JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    throw new TelegramError("Could not reach the Telegram API. Check the server connection.");
  }

  const data = await response.json().catch(() => null);
  if (!data?.ok) {
    throw new TelegramError(friendlyTelegramError(data?.description, response.status));
  }
  return data.result as T;
}

export function getMe(token: string) {
  return telegramRequest<TelegramBot>(token, "getMe", {});
}

export function getChat(token: string, chatId: string) {
  return telegramRequest<TelegramChat>(token, "getChat", { chat_id: chatId });
}

export function getChatMember(token: string, chatId: string, userId: number) {
  return telegramRequest<{ status: string }>(token, "getChatMember", {
    chat_id: chatId,
    user_id: userId,
  });
}

export function sendDocument(
  token: string,
  chatId: string,
  file: Blob,
  filename: string,
  caption: string,
) {
  const form = new FormData();
  form.append("chat_id", chatId);
  form.append("caption", caption.slice(0, 1000));
  form.append("document", file, filename);
  return telegramRequest<TelegramMessage>(token, "sendDocument", form, true);
}

export async function getFileUrl(
  token: string,
  fileId: string,
): Promise<{ path: string; url: string }> {
  const info = await telegramRequest<{ file_path: string }>(token, "getFile", { file_id: fileId });
  if (!info?.file_path) throw new TelegramError("Telegram did not return a file path.");
  return {
    path: info.file_path,
    url: `${telegramApiBase()}/file/bot${token}/${info.file_path}`,
  };
}

export async function deleteMessage(token: string, chatId: string, messageId: number) {
  await telegramRequest(token, "deleteMessage", { chat_id: chatId, message_id: messageId });
}

export function isTelegramError(error: unknown): error is TelegramError {
  return error instanceof TelegramError;
}

export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return "Something went wrong while talking to Telegram.";
}
