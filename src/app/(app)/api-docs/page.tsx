import Link from "next/link";
import { BookOpen, KeyRound, ShieldCheck } from "lucide-react";
import { CodeBlock } from "@/components/code-block";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = { title: "API reference" };

const ENDPOINTS = [
  {
    method: "GET",
    path: "/api/v1/files",
    scope: "files:read",
    summary: "List files in the key's project. Supports limit (1–200), search and folder.",
    response: `{
  "data": [
    {
      "id": "0f3c…",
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
  "meta": { "count": 1, "limit": 50, "project_id": "prj_…" }
}`,
  },
  {
    method: "POST",
    path: "/api/v1/files/upload",
    scope: "files:write",
    summary: "Upload one part (≤ 4 MB) as multipart/form-data. Optional folder field.",
    response: `{
  "id": "b18a…",
  "name": "report.pdf",
  "mime_type": "application/pdf",
  "size_bytes": 482113,
  "status": "ready",
  "project_id": "prj_…",
  "folder_id": null
}`,
  },
  {
    method: "GET",
    path: "/api/v1/files/:id",
    scope: "files:read",
    summary: "Fetch a single file with its stored part references.",
    response: `{
  "id": "0f3c…",
  "name": "report.pdf",
  "parts": [{ "part_index": 0, "size_bytes": 262144 }]
}`,
  },
  {
    method: "DELETE",
    path: "/api/v1/files/:id",
    scope: "files:write",
    summary: "Delete a file, its Telegram messages and its metadata.",
    response: `{ "deleted": true, "id": "0f3c…" }`,
  },
  {
    method: "GET",
    path: "/api/v1/storage/usage",
    scope: "files:read",
    summary: "Bytes and file counts for the project, plus the account quota.",
    response: `{
  "project": { "id": "…", "name": "Personal archive", "slug": "personal-archive", "active": true },
  "usage": { "files": 128, "bytes": 4810362, "quota_bytes": 5368709120 }
}`,
  },
  {
    method: "GET",
    path: "/api/v1/storage/status",
    scope: "files:read",
    summary: "Telegram connection health, key limits and file state counts.",
    response: `{
  "project_id": "…",
  "connection": { "ok": true, "detail": "My private vault" },
  "files": { "ready": 128, "uploading": 0, "failed": 1 },
  "server_time": "2026-05-02T08:20:00.000Z"
}`,
  },
];

export default function ApiDocsPage() {
  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
            <BookOpen className="size-5 text-primary" /> Storage API reference
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            REST v1 · Bearer authentication · JSON responses · per-key rate limits
          </p>
        </div>
        <Button asChild size="sm">
          <Link href="/api-management"><KeyRound className="size-4" /> Manage keys</Link>
        </Button>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>Authentication</CardTitle>
          <CardDescription>Every request needs a key bound to a storage project.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <CodeBlock
            title="Authorization header"
            code={`Authorization: Bearer tsk_live_xxxxxxxxxxxxxxxxxxxxx`}
          />
          <CodeBlock
            title="quickstart.sh"
            code={`# list files
curl "$APP_URL/api/v1/files?limit=20" \\
  -H "Authorization: Bearer $TELESTORE_KEY"

# upload a small file (<= 4 MB per request)
curl -X POST "$APP_URL/api/v1/files/upload" \\
  -H "Authorization: Bearer $TELESTORE_KEY" \\
  -F "file=@report.pdf"

# usage & status
curl "$APP_URL/api/v1/storage/usage" -H "Authorization: Bearer $TELESTORE_KEY"
curl "$APP_URL/api/v1/storage/status" -H "Authorization: Bearer $TELESTORE_KEY"`}
          />
          <div className="flex items-start gap-2 rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-500" />
            Keys are validated by SHA-256 hash lookup, scoped to files:read / files:write, and limited per minute.
            Cross-project access is rejected on every endpoint.
          </div>
        </CardContent>
      </Card>

      <div className="space-y-4">
        {ENDPOINTS.map((endpoint) => (
          <Card key={endpoint.path + endpoint.method}>
            <CardHeader>
              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  variant={endpoint.method === "DELETE" ? "destructive" : endpoint.method === "POST" ? "default" : "secondary"}
                  className="font-mono"
                >
                  {endpoint.method}
                </Badge>
                <code className="text-sm font-semibold">{endpoint.path}</code>
                <Badge variant="outline" className="ml-auto font-mono text-[10px]">{endpoint.scope}</Badge>
              </div>
              <CardDescription>{endpoint.summary}</CardDescription>
            </CardHeader>
            <CardContent>
              <CodeBlock title="200 response" language="json" code={endpoint.response} />
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Errors</CardTitle>
          <CardDescription>Consistent error envelope with a machine-readable code.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <CodeBlock
            title="error.json"
            language="json"
            code={`{
  "error": {
    "code": "rate_limited",
    "message": "Rate limit exceeded. Try again shortly."
  }
}`}
          />
          <div className="grid gap-2 text-sm sm:grid-cols-2">
            {[
              ["401 missing_api_key / invalid_api_key", "No or unknown Bearer token"],
              ["403 prohibited", "Suspended account or disabled project"],
              ["404 not_found", "Resource outside the key's project"],
              ["413 payload_too_large", "Part exceeds 4 MB or platform limit"],
              ["429 rate_limited", "Per-minute key limit reached"],
              ["502 storage_error", "Telegram rejected the operation"],
            ].map(([code, meaning]) => (
              <div key={code} className="flex flex-col rounded-lg border border-border p-3">
                <span className="font-mono text-xs">{code}</span>
                <span className="mt-1 text-xs text-muted-foreground">{meaning}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
