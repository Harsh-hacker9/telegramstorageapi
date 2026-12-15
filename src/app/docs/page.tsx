import Link from "next/link";
import { ArrowRight, BookOpen, Bot, Code2, KeyRound, Lock, Send, Upload } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const TOC = [
  { href: "#quickstart", label: "Quickstart" },
  { href: "#telegram", label: "Telegram setup" },
  { href: "#uploads", label: "Uploads & limits" },
  { href: "#api", label: "Storage API" },
  { href: "#security", label: "Security model" },
  { href: "#faq", label: "FAQ" },
];

function Code({ children }: { children: string }) {
  return (
    <pre className="mt-3 overflow-x-auto rounded-xl border border-border bg-slate-950 p-4 text-[12px] leading-relaxed text-slate-300">
      <code>{children}</code>
    </pre>
  );
}

export default function DocsPage() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="container grid gap-10 py-12 lg:grid-cols-[220px_1fr]">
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
          </div>
        </aside>

        <div className="max-w-3xl space-y-14">
          <header>
            <Badge variant="outline" className="border-primary/25 bg-primary/5 text-primary">
              <BookOpen className="mr-1 size-3.5" /> Documentation
            </Badge>
            <h1 className="mt-4 text-4xl font-semibold tracking-tight">Build your private cloud</h1>
            <p className="mt-3 text-muted-foreground">
              Everything you need to connect Telegram, upload files and automate storage with the API.
            </p>
          </header>

          <section id="quickstart" className="scroll-mt-24 space-y-4">
            <h2 className="text-2xl font-semibold tracking-tight">Quickstart</h2>
            <ol className="space-y-3 text-sm text-muted-foreground">
              <li><span className="font-medium text-foreground">1. Create an account.</span> The first account on a fresh deployment becomes the super admin.</li>
              <li><span className="font-medium text-foreground">2. Connect Telegram.</span> Add a bot token and private channel ID under Telegram.</li>
              <li><span className="font-medium text-foreground">3. Create a storage project.</span> Projects bind a channel to a file namespace and API keys.</li>
              <li><span className="font-medium text-foreground">4. Upload.</span> Use My files for drag-and-drop, or the API for automation.</li>
            </ol>
            <div className="flex flex-wrap gap-3">
              <Button asChild size="sm"><Link href="/register">Create your account <ArrowRight className="size-4" /></Link></Button>
              <Button asChild size="sm" variant="outline"><Link href="/guide">Step-by-step setup guide</Link></Button>
            </div>
          </section>

          <section id="telegram" className="scroll-mt-24 space-y-4">
            <h2 className="flex items-center gap-2 text-2xl font-semibold tracking-tight"><Bot className="size-5 text-primary" /> Telegram setup</h2>
            <div className="surface p-5 text-sm text-muted-foreground">
              <p className="font-medium text-foreground">1. Create a bot</p>
              <p className="mt-1">Open <span className="font-mono text-xs">@BotFather</span>, send <span className="font-mono text-xs">/newbot</span>, choose a name and username. Copy the HTTP API token.</p>
              <p className="mt-4 font-medium text-foreground">2. Create a private channel</p>
              <p className="mt-1">New channel → Private → create. Then add your bot as an administrator with “Post Messages” permission.</p>
              <p className="mt-4 font-medium text-foreground">3. Find the channel ID</p>
              <p className="mt-1">Press <span className="font-mono text-xs">Start</span> on <span className="font-mono text-xs">@GetYourIdBot</span> and forward any channel post to it — the reply contains the numeric ID. Channels start with <span className="font-mono text-xs">-100</span>. Public channels can use <span className="font-mono text-xs">@username</span> instead.</p>
              <p className="mt-4 font-medium text-foreground">4. Connect</p>
              <p className="mt-1">Paste both values in Telegram → Connect storage. We call <span className="font-mono text-xs">getMe</span> and <span className="font-mono text-xs">getChat</span>, then store the token encrypted.</p>
            </div>
            <p className="text-sm text-muted-foreground">
              If verification fails with “chat not found”, send <span className="font-mono text-xs">/start</span> to the bot or add it to the channel as admin, then retry.
            </p>
          </section>

          <section id="uploads" className="scroll-mt-24 space-y-4">
            <h2 className="flex items-center gap-2 text-2xl font-semibold tracking-tight"><Upload className="size-5 text-primary" /> Uploads & limits</h2>
            <p className="text-sm text-muted-foreground">
              Vercel functions cap request bodies at ~4.5 MB, so the client slices each file into 4 MB parts. Every part
              is a separate Telegram document; downloads stream the parts back in order. This gives large-file support
              without a background worker.
            </p>
            <ul className="list-disc space-y-2 pl-5 text-sm text-muted-foreground">
              <li>Part size: 4 MB · default max file: 2 GB (admin-configurable)</li>
              <li>Telegram cloud API: 50 MB per document upload, 20 MB per <span className="font-mono text-xs">getFile</span> download</li>
              <li>A self-hosted Bot API server lifts those to 2 GB — set <span className="font-mono text-xs">TELEGRAM_API_BASE</span></li>
              <li>Uploading uses one request per part to stay inside serverless limits</li>
            </ul>
            <Code>{`# Upload via CLI
curl -X POST "$APP_URL/api/files/upload" \\
  -H "Cookie: <session>" \\
  -F "projectId=..." -F "fileName=backup.zip" \\
  -F "sizeBytes=10485760" -F "totalParts=3" \\
  -F "partIndex=0" -F "file=@backup.zip.part0"`}</Code>
          </section>

          <section id="api" className="scroll-mt-24 space-y-4">
            <h2 className="flex items-center gap-2 text-2xl font-semibold tracking-tight"><Code2 className="size-5 text-primary" /> Storage API</h2>
            <p className="text-sm text-muted-foreground">
              Authenticate with <span className="font-mono text-xs">Authorization: Bearer tsk_live_…</span>. Keys are shown
              once, hashed with SHA-256 at rest, and limited by scope and rate limit.
            </p>
            <Code>{`GET  /api/v1/files?limit=50&search=report
GET  /api/v1/files/:id
POST /api/v1/files/upload      (multipart: project, file, folder?)
DELETE /api/v1/files/:id
GET  /api/v1/storage/usage
GET  /api/v1/storage/status

curl "$APP_URL/api/v1/files" \\
  -H "Authorization: Bearer $TELESTORE_KEY"`}</Code>
            <div className="flex flex-wrap gap-3">
              <Button asChild variant="outline" size="sm"><Link href="/api-docs"><KeyRound className="size-4" /> Full API reference</Link></Button>
              <Button asChild variant="ghost" size="sm"><Link href="/api-management">Create a key</Link></Button>
            </div>
          </section>

          <section id="security" className="scroll-mt-24 space-y-4">
            <h2 className="flex items-center gap-2 text-2xl font-semibold tracking-tight"><Lock className="size-5 text-primary" /> Security model</h2>
            <ul className="list-disc space-y-2 pl-5 text-sm text-muted-foreground">
              <li>Bot tokens: AES-256-GCM, decrypted only inside server routes.</li>
              <li>API keys: SHA-256 hash in a service-role-only table; prefixes only in the UI.</li>
              <li>Firestore is reachable only through the server-side Admin SDK; every query is scoped to the signed-in account.</li>
              <li>Every API route checks the session or key and re-derives ownership server-side (no IDOR).</li>
              <li>Uploads validate size, part count and MIME type before contacting Telegram.</li>
              <li>Admin actions are written to <span className="font-mono text-xs">admin_logs</span>.</li>
            </ul>
          </section>

          <section id="faq" className="scroll-mt-24 space-y-4">
            <h2 className="text-2xl font-semibold tracking-tight">FAQ</h2>
            <div className="divide-y divide-border rounded-2xl border border-border bg-card">
              {[
                ["Can I use the same bot for two accounts?", "No. A bot's channel is bound to one connection to avoid cross-account writes. Create a second bot instead."],
                ["What happens if Telegram is rate limiting?", "Uploads surface the error and the connection is marked with a last_error. The platform never retries blindly — retry from the UI."],
                ["Do you store file contents?", "No. Only message/file references, sizes, MIME types and timestamps."],
                ["How do I increase my quota?", "Ask the platform administrator. Quotas are enforced by the app and can be changed per user in the admin panel."],
                ["Is there a CLI?", "Not bundled. Use the REST API with curl or any HTTP client — see the API reference."],
              ].map(([question, answer]) => (
                <details key={question} className="group p-5 [&_summary::-webkit-details-marker]:hidden">
                  <summary className="flex cursor-pointer items-center justify-between gap-4 text-sm font-medium">
                    {question}
                    <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90" />
                  </summary>
                  <p className="mt-3 text-sm text-muted-foreground">{answer}</p>
                </details>
              ))}
            </div>
          </section>

          <section className="surface flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center">
            <div>
              <p className="font-semibold">Ready to connect?</p>
              <p className="text-sm text-muted-foreground">Create a free account and link your first channel.</p>
            </div>
            <Button asChild><Link href="/register"><Send className="size-4" /> Get started</Link></Button>
          </section>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
