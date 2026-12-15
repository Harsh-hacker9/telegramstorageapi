"use client";

import * as React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Eraser,
  FileSearch,
  FileUp,
  Loader2,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const MAX_PART_BYTES = 4 * 1024 * 1024;
const KEY_STORAGE = "telestore-test-key";
const BASE_STORAGE = "telestore-test-base";

type LogEntry = {
  id: string;
  at: string;
  method: string;
  path: string;
  status: number | null;
  ok: boolean;
  ms: number;
  curl: string;
  body: string;
  hint?: string;
};

function pretty(text: string) {
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return text || "(empty response)";
  }
}

function humanBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function hintFor(status: number | null, path: string, body: string) {
  if (status === 401) return "Key is missing, wrong or revoked. Create a new one in API management.";
  if (status === 403 && body.includes("insufficient_scope")) return "This key is missing files:write. Re-create it with the write scope.";
  if (status === 403) return "Account suspended, project disabled, or the folder belongs to another project.";
  if (status === 404) return "File or folder not found inside the key's project.";
  if (status === 413) return "One request can carry at most 4 MB. Split the file or use the dashboard uploader.";
  if (status === 429) return "Per-minute key limit reached. Wait for retry-after, then retry.";
  if (status === 502) return "Telegram rejected the upload. Check the channel connection under Telegram → Verify.";
  if (status === 503) return "No healthy Telegram connection for this project, or the API backend is unavailable.";
  if (status && status >= 500) return "Server-side failure. Retry once, then check the project connection.";
  if (status === null) return "The request never reached the API — network, CORS or a wrong base URL.";
  if (status === 201 && path.includes("/upload")) return "Stored on Telegram. Delete it below to clean up the test message.";
  return undefined;
}

export function ApiTester() {
  const [key, setKey] = React.useState("");
  const [base, setBase] = React.useState("");
  const [fileId, setFileId] = React.useState("");
  const [file, setFile] = React.useState<File | null>(null);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [dragging, setDragging] = React.useState(false);
  const [log, setLog] = React.useState<LogEntry[]>([]);
  const inputRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    setBase(window.location.origin);
    try {
      const savedKey = sessionStorage.getItem(KEY_STORAGE);
      if (savedKey) setKey(savedKey);
      const savedBase = sessionStorage.getItem(BASE_STORAGE);
      if (savedBase) setBase(savedBase);
    } catch {
      /* storage can be blocked */
    }
  }, []);

  React.useEffect(() => {
    try {
      if (key) sessionStorage.setItem(KEY_STORAGE, key);
      else sessionStorage.removeItem(KEY_STORAGE);
    } catch {
      /* ignore */
    }
  }, [key]);

  React.useEffect(() => {
    try {
      if (base) sessionStorage.setItem(BASE_STORAGE, base);
    } catch {
      /* ignore */
    }
  }, [base]);

  const endpoint = React.useCallback(
    (path: string) => `${base.trim().replace(/\/+$/, "")}${path}`,
    [base],
  );

  const record = (entry: Omit<LogEntry, "id" | "at">) => {
    setLog((current) => [
      { ...entry, id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, at: new Date().toLocaleTimeString() },
      ...current,
    ].slice(0, 20));
  };

  async function run(
    action: string,
    method: string,
    path: string,
    init: RequestInit & { curlFile?: string } = {},
  ) {
    if (!key.trim()) {
      toast.error("Paste an API key first.");
      return null;
    }
    if (!base.trim()) {
      toast.error("Base URL is missing.");
      return null;
    }

    const started = performance.now();
    setBusy(action);
    let status: number | null = null;
    let body = "";
    let ok = false;

    try {
      const res = await fetch(endpoint(path), {
        ...init,
        method,
        cache: "no-store",
        headers: { authorization: `Bearer ${key.trim()}`, ...(init.headers ?? {}) },
      });
      status = res.status;
      ok = res.ok;
      body = pretty(await res.text());
    } catch (error) {
      body = JSON.stringify(
        { error: { code: "network_error", message: error instanceof Error ? error.message : "Request failed" } },
        null,
        2,
      );
    } finally {
      const ms = Math.round(performance.now() - started);
      const curl = [
        `curl -X ${method} "${endpoint(path)}" \\`,
        `  -H "Authorization: Bearer $TELESTORE_KEY"${init.curlFile ? " \\" : ""}`,
        ...(init.curlFile ? [`  -F "file=@${init.curlFile}"`] : []),
      ].join("\n");
      record({ method, path, status, ok, ms, curl, body, hint: hintFor(status, path, body) });
      setBusy(null);
      if (ok) toast.success(`${method} ${path} → ${status}`);
      else toast.error(`${method} ${path} → ${status ?? "network error"}`);
    }

    return { status, ok, body };
  }

  async function upload() {
    if (!file) {
      toast.error("Choose a file first.");
      return;
    }
    if (file.size === 0) {
      toast.error("That file is empty.");
      return;
    }
    if (file.size > MAX_PART_BYTES) {
      toast.error(`${humanBytes(file.size)} is over the 4 MB single-request limit.`);
      return;
    }

    const form = new FormData();
    form.append("file", file, file.name);

    const result = await run("upload", "POST", "/api/v1/files/upload", {
      body: form,
      curlFile: file.name,
    });

    if (result?.ok) {
      try {
        const parsed = JSON.parse(result.body) as { id?: string };
        if (parsed.id) setFileId(parsed.id);
      } catch {
        /* response was not JSON */
      }
    }
  }

  function pick(next: File | null) {
    if (!next) return;
    if (next.size > MAX_PART_BYTES) {
      toast.error(`${humanBytes(next.size)} is over 4 MB. Use a small file here.`);
      return;
    }
    setFile(next);
  }

  const hasKey = key.trim().length > 0;

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <div className="surface space-y-5 p-5 sm:p-6">
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="api-key" className="flex items-center gap-2">
              API key
              <Badge variant={hasKey ? "secondary" : "outline"} className="font-mono text-[10px]">
                {hasKey ? `${key.trim().slice(0, 12)}…` : "required"}
              </Badge>
            </Label>
            <Input
              id="api-key"
              type="password"
              autoComplete="off"
              spellCheck={false}
              placeholder="tsk_live_…"
              value={key}
              onChange={(event) => setKey(event.target.value)}
              className="font-mono text-xs"
            />
            <p className="text-xs text-muted-foreground">
              Kept in this tab's session storage only — never sent anywhere except your own API.
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="base-url">Base URL</Label>
            <Input
              id="base-url"
              spellCheck={false}
              value={base}
              onChange={(event) => setBase(event.target.value)}
              className="font-mono text-xs"
              placeholder="https://your-app.vercel.app"
            />
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          <Button variant="outline" onClick={() => run("status", "GET", "/api/v1/storage/status")} disabled={!!busy}>
            {busy === "status" ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
            Check connection
          </Button>
          <Button variant="outline" onClick={() => run("list", "GET", "/api/v1/files?limit=10")} disabled={!!busy}>
            {busy === "list" ? <Loader2 className="size-4 animate-spin" /> : <FileSearch className="size-4" />}
            List files
          </Button>
          <Button variant="outline" onClick={() => run("usage", "GET", "/api/v1/storage/usage")} disabled={!!busy}>
            {busy === "usage" ? <Loader2 className="size-4 animate-spin" /> : <ClipboardCheck className="size-4" />}
            Storage usage
          </Button>
          <Button
            variant="outline"
            onClick={() => run("detail", "GET", `/api/v1/files/${encodeURIComponent(fileId.trim())}`)}
            disabled={!!busy || !fileId.trim()}
          >
            {busy === "detail" ? <Loader2 className="size-4 animate-spin" /> : <FileUp className="size-4" />}
            File details
          </Button>
        </div>

        <div
          role="button"
          tabIndex={0}
          onClick={() => inputRef.current?.click()}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") inputRef.current?.click();
          }}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            pick(event.dataTransfer.files?.[0] ?? null);
          }}
          className={cn(
            "cursor-pointer rounded-xl border border-dashed border-border bg-muted/30 px-4 py-7 text-center transition-colors hover:border-primary/40 hover:bg-primary/5",
            dragging && "border-primary/60 bg-primary/5",
          )}
        >
          <UploadCloud className="mx-auto size-6 text-primary" />
          <p className="mt-2 text-sm font-medium">{file ? file.name : "Drop a file or click to choose"}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {file ? `${humanBytes(file.size)} · ready to upload` : `Max 4 MB per request · any file type`}
          </p>
          <input
            ref={inputRef}
            type="file"
            className="hidden"
            onChange={(event) => pick(event.target.files?.[0] ?? null)}
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <Button onClick={upload} disabled={!!busy || !file} className="flex-1">
            {busy === "upload" ? <Loader2 className="size-4 animate-spin" /> : <UploadCloud className="size-4" />}
            {busy === "upload" ? "Uploading…" : "Upload & test"}
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              setFile(null);
              if (inputRef.current) inputRef.current.value = "";
            }}
            disabled={!file || !!busy}
          >
            Clear
          </Button>
        </div>

        <div className="space-y-2 border-t border-border pt-4">
          <Label htmlFor="file-id">File ID (for details / delete)</Label>
          <div className="flex gap-2">
            <Input
              id="file-id"
              value={fileId}
              onChange={(event) => setFileId(event.target.value)}
              placeholder="id returned by an upload"
              className="font-mono text-xs"
              spellCheck={false}
            />
            <Button
              variant="destructive"
              disabled={!!busy || !fileId.trim()}
              onClick={() => {
                if (!window.confirm("Delete this file, its Telegram messages and its index rows?")) return;
                void run("delete", "DELETE", `/api/v1/files/${encodeURIComponent(fileId.trim())}`);
              }}
            >
              {busy === "delete" ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
              Delete
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Uploading writes a real message to your channel. Delete it here when the test is done.
          </p>
        </div>

        <div className="flex items-start gap-2 rounded-lg border border-amber-500/25 bg-amber-500/5 p-3 text-xs text-muted-foreground">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-500" />
          <span>
            Use a <span className="font-mono">files:write</span> key for uploads. A read-only key returns{" "}
            <span className="font-mono">403 insufficient_scope</span> — that is expected, not a bug.
          </span>
        </div>
      </div>

      <div className="surface flex min-h-[420px] flex-col p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="font-medium">Response log</p>
            <p className="text-xs text-muted-foreground">Newest first · last 20 requests</p>
          </div>
          <Button variant="ghost" size="sm" onClick={() => setLog([])} disabled={!log.length}>
            <Eraser className="size-4" /> Clear
          </Button>
        </div>

        {log.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border px-6 py-14 text-center">
            <FileSearch className="size-6 text-muted-foreground" />
            <p className="text-sm font-medium">No requests yet</p>
            <p className="max-w-xs text-xs text-muted-foreground">
              Paste a key and press “Check connection” to see the project, connection health and quota in one call.
            </p>
          </div>
        ) : (
          <div className="scrollbar-thin mt-4 max-h-[620px] space-y-3 overflow-y-auto pr-1">
            {log.map((entry) => (
              <article key={entry.id} className="rounded-xl border border-border bg-card">
                <header className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2">
                  <Badge
                    variant={entry.status && entry.status < 300 ? "secondary" : entry.status === null ? "outline" : "destructive"}
                    className="font-mono text-[10px]"
                  >
                    {entry.status ?? "ERR"}
                  </Badge>
                  <span className="font-mono text-[11px] font-semibold">{entry.method}</span>
                  <span className="truncate font-mono text-[11px] text-muted-foreground">{entry.path}</span>
                  <span className="ml-auto font-mono text-[10px] text-muted-foreground">
                    {entry.ms} ms · {entry.at}
                  </span>
                </header>
                <pre className="scrollbar-thin max-h-56 overflow-auto px-3 py-3 text-[11px] leading-relaxed text-muted-foreground">
                  <code>{entry.body}</code>
                </pre>
                {entry.hint ? (
                  <p className="border-t border-border px-3 py-2 text-[11px] text-foreground">
                    <span className="font-medium">Hint:</span> {entry.hint}
                  </p>
                ) : null}
                <footer className="border-t border-border px-3 py-2">
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(entry.curl);
                        toast.success("cURL copied");
                      } catch {
                        toast.error("Copy failed — select the text manually.");
                      }
                    }}
                    className="font-mono text-[11px] text-primary hover:underline"
                  >
                    copy as cURL
                  </button>
                </footer>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
