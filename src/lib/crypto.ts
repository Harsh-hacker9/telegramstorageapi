import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { encryptionKey } from "@/lib/env";

function key(): Buffer {
  return createHash("sha256").update(encryptionKey(), "utf8").digest();
}

/** Encrypt a Telegram bot token: iv | authTag | ciphertext (base64). */
export function encryptSecret(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64");
}

export function decryptSecret(payload: string): string {
  const raw = Buffer.from(payload, "base64");
  if (raw.length < 29) throw new Error("Encrypted value is malformed.");
  const iv = raw.subarray(0, 12);
  const tag = raw.subarray(12, 28);
  const body = raw.subarray(28);
  const decipher = createDecipheriv("aes-256-gcm", key(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(body), decipher.final()]).toString("utf8");
}

export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

/** 48 bytes of entropy, URL-safe. Prefix identifies the platform. */
export function generateApiKey(): { key: string; prefix: string; hash: string } {
  const secret = randomBytes(36).toString("base64url");
  const key = `tsk_live_${secret}`;
  return { key, prefix: key.slice(0, 16), hash: sha256(key) };
}

export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}
