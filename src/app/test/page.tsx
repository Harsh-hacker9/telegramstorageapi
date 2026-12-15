import Link from "next/link";
import {
  ArrowRight,
  Beaker,
  CheckCircle2,
  CircleAlert,
  Cloud,
  Code2,
  Gauge,
  KeyRound,
  LifeBuoy,
  ListChecks,
  Lock,
  ShieldCheck,
  Terminal,
  UploadCloud,
} from "lucide-react";
import { ApiTester } from "@/components/api/api-tester";
import { CodeBlock } from "@/components/code-block";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const metadata = {
  title: "API test console & integration guide",
  description:
    "Paste your TeleStore Cloud API key, run real upload / list / usage / delete calls and follow a detailed REST v1 integration guide.",
};

const TOC = [
  { href: "#console", label: "Live test console" },
  { href: "#key", label: "1. Create a key" },
  { href: "#auth", label: "2. Authentication" },
  { href: "#quickstart", label: "3. Quickstart" },
  { href: "#endpoints", label: "4. Endpoints" },
  { href: "#usage", label: "5. Upload storage/usage" },
  { href: "#snippets", label: "6. Code samples" },
  { href: "#limits", label: "7. Limits & quotas" },
  { href: "#errors", label: "8. Error handling" },
  { href: "#security", label: "9. Security" },
  { href: "#checklist", label: "10. Go-live checklist" },
  { href: "#faq", label: "FAQ" },
];

const ENDPOINTS = [
  {
    method: "GET",
    path: "/api/v1/files",
    scope: "files:read",
    summary: "List the files of the key's project, newest first.",
    params: [
      ["limit", "1–200, default 50"],
      ["search", "case-insensitive substring of the file name"],
      ["folder", "folder id, must belong to the same project"],
    ],
    response: `{
  "data": [
    {
      "id": "0f3c9a2e-7d51-4b8e-9f1a-2c6d8e4b7a10",
      "name": "report.pdf",
      "mime_type": "application/pdf",
      "size_bytes": 482113,
      "parts_count": 2,
      "status": "ready",
      "folder_id": null,
      "download_count": 4,
      "created_at": "2026-05-02T08:12:31.992Z"
    }
  ],
  "meta": { "count": 1, "limit": 50, "project_id": "b3e9ab00-…" }
}`,
  },
  {
    method: "POST",
    path: "/api/v1/files/upload",
    scope: "files:write",
    summary: "Upload one file of at most 4 MB as multipart/form-data.",
    params: [
      ["file", "required — the blob itself"],
      ["name", "optional file name override"],
      ["mime", "optional MIME type override"],
      ["folder", "optional folder id in the same project"],
    ],
    response: `201 Created
{
  "id": "b18a4c07-…",
  "name": "report.pdf",
  "mime_type": "application/pdf",
  "size_bytes": 482113,
  "status": "ready",
  "project_id": "b3e9ab00-…",
  "folder_id": null
}`,
  },
  {
    method: "GET",
    path: "/api/v1/files/:id",
    scope: "files:read",
    summary: "Fetch one file with its stored Telegram part references.",
    params: [["id", "file id from a listing or an upload"]],
    response: `{
  "id": "0f3c9a2e-…",
  "name": "report.pdf",
  "mime_type": "application/pdf",
  "size_bytes": 482113,
  "parts_count": 1,
  "status": "ready",
  "parts": [
    { "part_index": 0, "size_bytes": 482113, "telegram_message_id": 4821 }
  ]
}`,
  },
  {
    method: "DELETE",
    path: "/api/v1/files/:id",
    scope: "files:write",
    summary: "Delete the file, its Telegram messages (best effort) and its index rows.",
    params: [["id", "file id — this is permanent"]],
    response: `{ "deleted": true, "id": "0f3c9a2e-…" }`,
  },
  {
    method: "GET",
    path: "/api/v1/storage/usage",
    scope: "files:read",
    summary: "Project identity, bytes stored and the account quota.",
    params: [["—", "no query parameters"]],
    response: `{
  "project": { "id": "b3e9ab00-…", "name": "Personal", "slug": "personal", "active": true },
  "usage": { "files": 128, "bytes": 4810362, "quota_bytes": 5368709120 }
}`,
  },
  {
    method: "GET",
    path: "/api/v1/storage/status",
    scope: "files:read",
    summary: "Telegram connection health plus file-state counters — the cheapest health check.",
    params: [["—", "no query parameters"]],
    response: `{
  "project_id": "b3e9ab00-…",
  "connection": { "ok": true, "detail": "telestore" },
  "files": { "ready": 128, "uploading": 0, "failed": 1 },
  "server_time": "2026-05-02T08:20:00.000Z"
}`,
  },
];

const ERRORS = [
  ["400", "invalid_body / missing_file", "Multipart body missing, or the file field is empty."],
  ["401", "missing_api_key", "No Authorization header, or it does not start with Bearer."],
  ["401", "invalid_api_key", "The key hash is unknown — wrong key, or it was deleted."],
  ["401", "revoked_api_key", "The key exists but its status is not active."],
  ["403", "insufficient_scope", "Read-only key used on upload/delete, or write key without read."],
  ["403", "project_disabled", "The storage project or the account is disabled."],
  ["404", "not_found / folder_not_found", "Resource outside the key's project, or a bad folder id."],
  ["413", "payload_too_large", "Part over 4 MB, or over the platform's max upload setting."],
  ["429", "rate_limited", "Per-key per-minute limit hit. Honour the retry-after header."],
  ["500", "db_error / query_failed", "The metadata store rejected the write or read."],
  ["502", "storage_error", "Telegram rejected the upload; the message explains why."],
  ["503", "storage_unavailable", "No healthy Telegram connection for this project."],
];

function Section({
  id,
  n,
  icon,
  title,
  children,
}: {
  id: string;
  n?: string;
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-24 space-y-3">
      <h2 className="flex items-center gap-3 text-xl font-semibold tracking-tight sm:text-2xl">
        {n ? (
          <span className="grid size-8 shrink-0 place-items-center rounded-full border border-primary/25 bg-primary/10 text-sm font-semibold text-primary">
            {n}
          </span>
        ) : (
          <span className="grid size-8 shrink-0 place-items-center rounded-full border border-primary/25 bg-primary/10 text-primary">
            {icon}
          </span>
        )}
        {title}
      </h2>
      <div className="space-y-3 text-sm leading-relaxed text-muted-foreground">{children}</div>
    </section>
  );
}

function Sub({ children }: { children: React.ReactNode }) {
  return <h3 className="pt-1 font-semibold text-foreground">{children}</h3>;
}

export default function TestPage() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="container py-10">
        <div className="grid gap-10 lg:grid-cols-[240px_minmax(0,1fr)]">
          <aside className="hidden lg:block">
            <div className="sticky top-24 space-y-1">
              <p className="label-caps mb-3">On this page</p>
              {TOC.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  className="block rounded-lg px-2.5 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  {item.label}
                </a>
              ))}
              <div className="mt-4 space-y-2 border-t border-border pt-4">
                <Button asChild size="sm" className="w-full">
                  <Link href="/api-management">
                    <KeyRound className="size-4" /> API keys
                  </Link>
                </Button>
                <Button asChild size="sm" variant="outline" className="w-full">
                  <Link href="/api-docs">
                    <ListChecks className="size-4" /> Reference
                  </Link>
                </Button>
              </div>
            </div>
          </aside>

          <div className="max-w-4xl space-y-12">
            <header>
              <Badge variant="outline" className="border-primary/25 bg-primary/5 text-primary">
                <Beaker className="mr-1 size-3.5" /> Test console
              </Badge>
              <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">
                Try the REST API with a key, then wire it into your app
              </h1>
              <p className="mt-3 max-w-2xl text-muted-foreground">
                Everything below runs against your live project. Paste a key, call the real endpoints, watch the raw
                JSON, and copy the equivalent cURL. The guide after the console covers the same API end to end.
              </p>
              <div className="mt-5 flex flex-wrap gap-2 text-xs text-muted-foreground">
                {["REST v1", "Bearer keys", "4 MB per upload", "Presence of real channel messages"].map((item) => (
                  <span key={item} className="rounded-full border border-border bg-card px-3 py-1">
                    {item}
                  </span>
                ))}
              </div>
            </header>

            <section id="console" className="scroll-mt-24 space-y-4">
              <ApiTester />
              <div className="flex items-start gap-2 rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
                <CircleAlert className="mt-0.5 size-4 shrink-0 text-primary" />
                <span>
                  The console calls <span className="font-mono">/api/v1/*</span> from your browser, so the key must
                  allow this origin. Nothing is proxied through a third party and no key is stored on the server.
                </span>
              </div>
            </section>

            <Section id="key" n="1" icon={<KeyRound className="size-4" />} title="Create an API key">
              <ol className="list-decimal space-y-2 pl-5">
                <li>
                  Sign in and open{" "}
                  <Link href="/api-management" className="text-primary underline-offset-4 hover:underline">
                    API management
                  </Link>
                  .
                </li>
                <li>
                  Press <strong className="text-foreground">New key</strong>, choose the project, then the scopes:{" "}
                  <span className="font-mono text-xs">files:read</span> for listing and downloading metadata,{" "}
                  <span className="font-mono text-xs">files:write</span> for upload and delete.
                </li>
                <li>
                  Copy the <span className="font-mono text-xs">tsk_live_…</span> value. It is shown exactly once; the
                  server keeps only its SHA-256 hash.
                </li>
                <li>Note the per-minute rate limit you picked. It is enforced per key, not per IP.</li>
              </ol>
              <p>
                A key is bound to one storage project and cannot read another project — even one that belongs to the
                same person. Create one key per integration so rotation never breaks two clients at once.
              </p>
            </Section>

            <Section id="auth" n="2" icon={<Lock className="size-4" />} title="Authentication">
              <p>
                Every request carries a Bearer token. There are no cookies, no sessions and no CSRF tokens; the key
                <em> is</em> the credential.
              </p>
              <CodeBlock
                title="Request header"
                code={`Authorization: Bearer tsk_live_9PBJuDSxxxxxxxxxxxxxxxxxx
Accept: application/json`}
              />
              <Sub>What the server checks, in order</Sub>
              <ol className="list-decimal space-y-1.5 pl-5">
                <li>Header exists and starts with <span className="font-mono text-xs">Bearer</span>.</li>
                <li>Its SHA-256 hash matches a row in the secret store.</li>
                <li>The key is active, its project is active and the owner's account is active.</li>
                <li>The key holds the scope the endpoint requires.</li>
                <li>The key is under its per-minute budget.</li>
              </ol>
              <p>
                A failed check returns JSON, never HTML, so a client can switch on{" "}
                <span className="font-mono text-xs">error.code</span> instead of parsing a stack trace.
              </p>
            </Section>

            <Section id="quickstart" n="3" icon={<Terminal className="size-4" />} title="Quickstart in 60 seconds">
              <CodeBlock
                title="terminal"
                code={`export APP_URL="https://telestore-cloud.vercel.app"
export TELESTORE_KEY="tsk_live_..."

# 1. health check — connection, counters, quota
curl -s "$APP_URL/api/v1/storage/status" \\
  -H "Authorization: Bearer $TELESTORE_KEY"

# 2. list the newest files
curl -s "$APP_URL/api/v1/files?limit=10" \\
  -H "Authorization: Bearer $TELESTORE_KEY"

# 3. upload a small file (<= 4 MB)
curl -s -X POST "$APP_URL/api/v1/files/upload" \\
  -H "Authorization: Bearer $TELESTORE_KEY" \\
  -F "file=@report.pdf"

# 4. read one file back
curl -s "$APP_URL/api/v1/files/<file-id>" \\
  -H "Authorization: Bearer $TELESTORE_KEY"

# 5. delete it (removes the Telegram message too)
curl -s -X DELETE "$APP_URL/api/v1/files/<file-id>" \\
  -H "Authorization: Bearer $TELESTORE_KEY"`}
              />
              <p>
                Prefer clicking? Use the console at the top of this page: it runs the same five calls and shows the
                status code, latency and body for each one.
              </p>
            </Section>

            <Section id="endpoints" n="4" icon={<Cloud className="size-4" />} title="Endpoint reference">
              <p>
                Base path <span className="font-mono text-xs">/api/v1</span>. All responses are JSON and include{" "}
                <span className="font-mono text-xs">content-type: application/json; charset=utf-8</span>.
              </p>
              <div className="space-y-4">
                {ENDPOINTS.map((endpoint) => (
                  <div key={`${endpoint.method}-${endpoint.path}`} className="surface overflow-hidden">
                    <div className="flex flex-wrap items-center gap-2 border-b border-border bg-muted/40 px-4 py-3">
                      <Badge
                        variant={
                          endpoint.method === "DELETE"
                            ? "destructive"
                            : endpoint.method === "POST"
                              ? "default"
                              : "secondary"
                        }
                        className="font-mono"
                      >
                        {endpoint.method}
                      </Badge>
                      <code className="text-sm font-semibold">{endpoint.path}</code>
                      <Badge variant="outline" className="ml-auto font-mono text-[10px]">
                        {endpoint.scope}
                      </Badge>
                    </div>
                    <div className="space-y-3 p-4">
                      <p className="text-sm text-muted-foreground">{endpoint.summary}</p>
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                          <thead className="text-left uppercase tracking-wide text-muted-foreground">
                            <tr>
                              <th className="pb-1.5 pr-4 font-medium">Field</th>
                              <th className="pb-1.5 font-medium">Notes</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border text-muted-foreground">
                            {endpoint.params.map(([field, notes]) => (
                              <tr key={field}>
                                <td className="py-1.5 pr-4 font-mono text-foreground">{field}</td>
                                <td className="py-1.5">{notes}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <CodeBlock title="response" language="json" code={endpoint.response} />
                    </div>
                  </div>
                ))}
              </div>
            </Section>

            <Section id="usage" n="5" icon={<Gauge className="size-4" />} title="Uploading more than 4 MB">
              <p>
                One HTTP request may carry at most 4 MB, because every serverless function has a hard request-body
                ceiling (4.5 MB on Vercel). This is a property of the API, not of Telegram.
              </p>
              <Sub>Two honest options</Sub>
              <ul className="list-disc space-y-2 pl-5">
                <li>
                  <strong className="text-foreground">Small files:</strong> send them through{" "}
                  <span className="font-mono text-xs">POST /api/v1/files/upload</span> one request at a time. Anything up
                  to 4 MB works, including images, PDFs, ZIPs and APKs.
                </li>
                <li>
                  <strong className="text-foreground">Large files:</strong> use the dashboard uploader at{" "}
                  <Link href="/files" className="text-primary underline-offset-4 hover:underline">
                    My files
                  </Link>
                  , which splits the file into 4 MB parts, uploads them sequentially, and records each part so playback
                  and download can stream them back in order. The parts API is not exposed under{" "}
                  <span className="font-mono text-xs">/api/v1</span> yet.
                </li>
              </ul>
              <p>
                Splitting a 1 GB file yourself and calling the upload endpoint once per part creates separate files, not
                one file — do not do that. Upload parts belong to one file record and are only created by the
                dashboard uploader.
              </p>
              <Sub>Quota and per-file ceilings</Sub>
              <CodeBlock
                title="GET /api/v1/storage/usage"
                language="json"
                code={`{
  "usage": {
    "files": 128,
    "bytes": 4810362,
    "quota_bytes": 5368709120
  }
}`}
              />
              <p>
                <span className="font-mono text-xs">bytes</span> is the sum of stored file sizes for this project;{" "}
                <span className="font-mono text-xs">quota_bytes</span> is the account-wide allowance. Uploads are
                rejected once the quota or the platform&apos;s per-file limit is exceeded.
              </p>
            </Section>

            <Section id="snippets" n="6" icon={<Code2 className="size-4" />} title="Code samples">
              <Sub>JavaScript / TypeScript (browser or edge)</Sub>
              <CodeBlock
                language="ts"
                title="telestore.ts"
                code={`const APP_URL = "https://telestore-cloud.vercel.app";
const KEY = process.env.TELESTORE_KEY; // server side only in the browser never inline a key

async function api(path, init = {}) {
  const res = await fetch(APP_URL + path, {
    ...init,
    headers: { Authorization: \`Bearer \${KEY}\`, ...(init.headers ?? {}) },
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const error = new Error(body?.error?.message ?? res.statusText);
    error.status = res.status;
    error.code = body?.error?.code;
    throw error;
  }
  return body;
}

export async function uploadBlob(blob, filename) {
  if (blob.size > 4 * 1024 * 1024) throw new Error("API v1 accepts 4 MB per upload");
  const form = new FormData();
  form.append("file", blob, filename);
  return api("/api/v1/files/upload", { method: "POST", body: form });
}`}
              />
              <Sub>Node.js</Sub>
              <CodeBlock
                language="js"
                title="upload.mjs"
                code={`import { readFile } from "node:fs/promises";

const APP_URL = "https://telestore-cloud.vercel.app";
const KEY = process.env.TELESTORE_KEY;

const bytes = await readFile("report.pdf");
if (bytes.byteLength > 4 * 1024 * 1024) throw new Error("Too big for one request");

const form = new FormData();
form.append("file", new Blob([bytes]), "report.pdf");

const res = await fetch(\`\${APP_URL}/api/v1/files/upload\`, {
  method: "POST",
  headers: { Authorization: \`Bearer \${KEY}\` },
  body: form,
});

console.log(res.status, await res.json());`}
              />
              <Sub>Python</Sub>
              <CodeBlock
                language="python"
                title="upload.py"
                code={`import os
import requests

APP_URL = "https://telestore-cloud.vercel.app"
KEY = os.environ["TELESTORE_KEY"]
HEADERS = {"Authorization": f"Bearer {KEY}"}

def list_files(limit=20):
    res = requests.get(f"{APP_URL}/api/v1/files", headers=HEADERS, params={"limit": limit}, timeout=30)
    res.raise_for_status()
    return res.json()["data"]

def upload(path, name=None, mime="application/octet-stream"):
    with open(path, "rb") as fh:
        res = requests.post(
            f"{APP_URL}/api/v1/files/upload",
            headers=HEADERS,
            files={"file": (name or path.split("/")[-1], fh, mime)},
            timeout=120,
        )
    if res.status_code >= 400:
        raise RuntimeError(res.json()["error"]["message"])
    return res.json()`}
              />
              <Sub>PHP</Sub>
              <CodeBlock
                language="php"
                title="upload.php"
                code={`<?php
$app = "https://telestore-cloud.vercel.app";
$key = getenv("TELESTORE_KEY");

$ch = curl_init("$app/api/v1/files/upload");
curl_setopt_array($ch, [
    CURLOPT_POST => true,
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_HTTPHEADER => ["Authorization: Bearer $key"],
    CURLOPT_POSTFIELDS => [
        "file" => new CURLFile("report.pdf", "application/pdf", "report.pdf"),
    ],
]);

$raw = curl_exec($ch);
$status = curl_getinfo($ch, CURLINFO_HTTP_CODE);
curl_close($ch);

$data = json_decode($raw, true);
if ($status >= 400) {
    throw new RuntimeException($data["error"]["message"] ?? "Upload failed");
}
echo $data["id"], PHP_EOL;`}
              />
              <Sub>Retry with backoff (429 and 5xx)</Sub>
              <CodeBlock
                language="ts"
                title="retry.ts"
                code={`async function withRetry(send, attempts = 4) {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const res = await send();
    if (res.status !== 429 && res.status < 500) return res;
    const retryAfter = Number(res.headers.get("retry-after") ?? 0);
    const wait = (retryAfter || 2 ** attempt) * 1000;
    await new Promise((resolve) => setTimeout(resolve, wait));
  }
  throw new Error("API retries exhausted");
}`}
              />
            </Section>

            <Section id="limits" n="7" icon={<UploadCloud className="size-4" />} title="Limits and quotas">
              <div className="overflow-x-auto rounded-xl border border-border bg-card">
                <table className="w-full text-sm">
                  <thead className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">Limit</th>
                      <th className="px-4 py-2.5 font-medium">Value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border text-muted-foreground">
                    {[
                      ["Body per API upload request", "4 MB"],
                      ["Files per list page", "1–200 (default 50)"],
                      ["Rate limit", "Per key, set when the key is created"],
                      ["Per-file ceiling", "2 GB (platform setting)"],
                      ["Telegram document upload", "50 MB per bot API request"],
                      ["Telegram download via bot API", "20 MB per file"],
                      ["Part size used by the dashboard", "4 MB"],
                    ].map(([label, value]) => (
                      <tr key={label}>
                        <td className="px-4 py-2.5">{label}</td>
                        <td className="px-4 py-2.5 font-mono text-xs text-foreground">{value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p>
                Channel storage itself is not capped by Telegram — the practical ceiling is message count and your
                quota. Deleting a file frees the bytes in the next usage call.
              </p>
            </Section>

            <Section id="errors" n="8" icon={<LifeBuoy className="size-4" />} title="Error handling">
              <CodeBlock
                title="error envelope"
                language="json"
                code={`{
  "error": {
    "code": "insufficient_scope",
    "message": "This key is missing the \\"files:write\\" scope."
  }
}`}
              />
              <div className="overflow-x-auto rounded-xl border border-border bg-card">
                <table className="w-full text-sm">
                  <thead className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">Status</th>
                      <th className="px-4 py-2.5 font-medium">Code</th>
                      <th className="px-4 py-2.5 font-medium">Meaning</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border text-muted-foreground">
                    {ERRORS.map(([status, code, meaning]) => (
                      <tr key={`${status}-${code}`}>
                        <td className="px-4 py-2.5 font-mono text-xs text-foreground">{status}</td>
                        <td className="px-4 py-2.5 font-mono text-xs">{code}</td>
                        <td className="px-4 py-2.5">{meaning}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p>
                Branch on <span className="font-mono text-xs">error.code</span>, not on the prose in{" "}
                <span className="font-mono text-xs">message</span> — messages get clarified, codes do not.
              </p>
            </Section>

            <Section id="security" n="9" icon={<ShieldCheck className="size-4" />} title="Security notes">
              <ul className="list-disc space-y-2 pl-5">
                <li>
                  Never ship a key in a browser bundle, a mobile binary or a public repo. Call the API from your server,
                  or mint a short-lived key per device with its own scope and limit.
                </li>
                <li>
                  A read-only key cannot upload or delete — use it for dashboards and previews. Rotate by creating the
                  replacement first, switching traffic, then revoking the old key.
                </li>
                <li>
                  The API is HTTPS only. Trailers and proxies that log full request headers will capture the key, so put
                  it in an env var, not a <span className="font-mono text-xs">?key=</span> query string.
                </li>
                <li>
                  Every call is written to{" "}
                  <Link href="/logs" className="text-primary underline-offset-4 hover:underline">
                    API logs
                  </Link>{" "}
                  with method, path, status, duration and IP — watch it during a rollout.
                </li>
                <li>Keys cannot cross projects; there is no endpoint that widens a key&apos;s project after creation.</li>
              </ul>
            </Section>

            <Section id="checklist" n="10" icon={<CheckCircle2 className="size-4" />} title="Go-live checklist">
              <ol className="list-decimal space-y-2 pl-5">
                <li>One key per environment (staging and production), both with the narrowest scopes that work.</li>
                <li>
                  Health probe every few minutes with{" "}
                  <span className="font-mono text-xs">/api/v1/storage/status</span>; alert when{" "}
                  <span className="font-mono text-xs">connection.ok</span> is false.
                </li>
                <li>Upload once with a real file newer than 1 MB and confirm <span className="font-mono text-xs">status: ready</span>.</li>
                <li>Delete that file and confirm the index row and the Telegram message are gone.</li>
                <li>Send a deliberate bad key and confirm your code shows a readable message, not a crash.</li>
                <li>Handle 429 with retry-after, and 5xx with a bounded retry.</li>
                <li>Log request ids from your side so support can match them in the API logs.</li>
              </ol>
            </Section>

            <Section id="faq" icon={<CircleAlert className="size-4" />} title="FAQ">
              <Sub>Why does upload return 413 for a 5 MB file?</Sub>
              <p>Because one request can carry 4 MB. Use the dashboard uploader for anything bigger.</p>
              <Sub>Why 403 instead of 404 for another project&apos;s file?</Sub>
              <p>
                Keys are scoped to a project. Both a missing file and a foreign file answer 404 with{" "}
                <span className="font-mono text-xs">not_found</span>; a missing scope answers 403 before any lookup.
              </p>
              <Sub>Can I download a file over the API?</Sub>
              <p>
                Not yet. Download and share links are handled in the dashboard; a share link works without a key until
                the file is deleted.
              </p>
              <Sub>Do uploads really land in Telegram?</Sub>
              <p>
                Yes. Each upload is one Telegram document in the channel behind the project, and the metadata row keeps
                its file id and message id so the app can rebuild the download.
              </p>
              <Sub>Nothing works and the console shows a network error</Sub>
              <p>
                Check the base URL — it must be the deployed origin without a trailing slash — and confirm the key
                belongs to the project you expect.
              </p>
            </Section>

            <div className="surface flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center">
              <div>
                <p className="flex items-center gap-2 font-semibold">
                  <CheckCircle2 className="size-4 text-primary" /> Ready to integrate?
                </p>
                <p className="text-sm text-muted-foreground">
                  Create a key, test it above, then copy a snippet into your app.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button asChild variant="outline">
                  <Link href="/api-docs">Reference</Link>
                </Button>
                <Button asChild>
                  <Link href="/api-management">
                    <KeyRound className="size-4" /> Create a key
                    <ArrowRight className="size-4" />
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
