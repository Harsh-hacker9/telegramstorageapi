import {
  deleteMessage,
  getChat,
  getFileUrl,
  messageFile,
  sendDocument,
  TelegramError,
} from "@/lib/telegram";
import type { DownloadedPart, StorageAdapter, UploadPartInput, UploadPartResult } from "./types";

export class TelegramStorageAdapter implements StorageAdapter {
  readonly provider = "telegram";

  constructor(
    private readonly botToken: string,
    private readonly channelId: string,
  ) {}

  async uploadPart({ data, filename, mimeType, caption }: UploadPartInput): Promise<UploadPartResult> {
    const blob = new Blob([data as unknown as BlobPart], {
      type: mimeType || "application/octet-stream",
    });
    const message = await sendDocument(this.botToken, this.channelId, blob, filename, caption);

    const file = messageFile(message);
    if (!file) {
      throw new TelegramError("Telegram accepted the upload but returned no file reference.");
    }

    return {
      fileId: file.file_id,
      uniqueId: file.file_unique_id,
      messageId: message.message_id,
    };
  }

  async downloadPart(fileId: string): Promise<DownloadedPart> {
    const { url } = await getFileUrl(this.botToken, fileId);
    const response = await fetch(url, { cache: "no-store" });
    if (!response.ok || !response.body) {
      throw new TelegramError("Telegram could not return this file. It may have been removed.");
    }
    return {
      body: response.body,
      contentType: response.headers.get("content-type"),
      contentLength: response.headers.get("content-length"),
    };
  }

  async deleteMessage(messageId: number): Promise<void> {
    await deleteMessage(this.botToken, this.channelId, messageId);
  }

  async healthCheck(): Promise<{ ok: boolean; detail: string }> {
    try {
      const chat = await getChat(this.botToken, this.channelId);
      return { ok: true, detail: chat.title || chat.username || String(chat.id) };
    } catch (error) {
      return {
        ok: false,
        detail: error instanceof Error ? error.message : "Telegram check failed",
      };
    }
  }
}
