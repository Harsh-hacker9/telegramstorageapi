export type UploadPartInput = {
  data: Uint8Array;
  filename: string;
  mimeType: string;
  caption: string;
};

export type UploadPartResult = {
  fileId: string;
  uniqueId: string;
  messageId: number;
};

export type DownloadedPart = {
  body: ReadableStream<Uint8Array>;
  contentType: string | null;
  contentLength: string | null;
};

export interface StorageAdapter {
  readonly provider: string;
  uploadPart(input: UploadPartInput): Promise<UploadPartResult>;
  downloadPart(fileId: string): Promise<DownloadedPart>;
  deleteMessage(messageId: number): Promise<void>;
  healthCheck(): Promise<{ ok: boolean; detail: string }>;
}
