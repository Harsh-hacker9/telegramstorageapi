import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Bot,
  Boxes,
  Check,
  Code2,
  Download,
  FolderTree,
  KeyRound,
  Link2,
  Lock,
  Scissors,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const FILE_FEATURES = [
  { icon: Upload, title: "Chunked multi-file upload", body: "Drag in many files at once. Each file is sliced into 4 MB parts that fit serverless request limits." },
  { icon: Download, title: "Streamed downloads", body: "Parts are concatenated on the fly, so a 2 GB file never needs to fit in memory or on disk." },
  { icon: FolderTree, title: "Folders & moving", body: "Organise by project and nested folders, rename files, and move items without re-uploading." },
  { icon: Scissors, title: "Rename & manage", body: "Rename, inspect metadata, delete from Telegram and your index in a single action." },
  { icon: Link2, title: "Share links", body: "Create expiring, tokenised download links with optional download caps." },
  { icon: Trash2, title: "Safe deletion", body: "Deleting a file removes its Telegram messages and its metadata, with admin audit logging." },
];

const API_FEATURES = [
  { icon: KeyRound, title: "Multiple projects", body: "One storage project per channel or purpose, each with independent keys." },
  { icon: ShieldCheck, title: "Scoped keys", body: "files:read and files:write scopes keep integrations least-privileged." },
  { icon: BarChart3, title: "Logs & analytics", body: "Every call is recorded with method, path, status and latency." },
  { icon: Code2, title: "REST v1", body: "Upload, list, fetch, delete, usage and status endpoints with Bearer auth." },
];

export default function FeaturesPage() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main>
        <section className="border-b border-border bg-card/40">
          <div className="container py-16 sm:py-20">
            <Badge variant="outline" className="border-primary/25 bg-primary/5 text-primary">Features</Badge>
            <h1 className="mt-4 max-w-3xl text-4xl font-semibold tracking-tight sm:text-5xl">
              Storage infrastructure, not a file drop
            </h1>
            <p className="mt-4 max-w-2xl text-muted-foreground">
              Every part of TeleStore Cloud is built for isolation, observability and honest limits — from encrypted
              bot tokens to per-key rate limiting.
            </p>
            <div className="mt-7 flex gap-3">
              <Button asChild><Link href="/register">Start free <ArrowRight className="size-4" /></Link></Button>
              <Button asChild variant="outline"><Link href="/docs">Read docs</Link></Button>
            </div>
          </div>
        </section>

        <section className="container py-16">
          <h2 className="text-2xl font-semibold tracking-tight">File manager</h2>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FILE_FEATURES.map((item) => (
              <div key={item.title} className="surface p-6">
                <span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
                  <item.icon className="size-5" />
                </span>
                <h3 className="mt-4 font-semibold">{item.title}</h3>
                <p className="mt-1.5 text-sm text-muted-foreground">{item.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="border-y border-border bg-card/40 py-16">
          <div className="container grid gap-10 lg:grid-cols-2 lg:items-center">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">Telegram connection</h2>
              <p className="mt-3 text-muted-foreground">
                We validate the bot token and channel before saving anything, then encrypt the token with
                AES-256-GCM. It never reaches the browser again — not even masked.
              </p>
              <ul className="mt-6 space-y-2.5 text-sm">
                {["Bot identity verified via getMe", "Channel access verified via getChat", "Posting test validates admin rights", "Per-connection health checks and error states"].map((item) => (
                  <li key={item} className="flex items-center gap-2.5">
                    <span className="grid size-5 place-items-center rounded-full bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                      <Check className="size-3" />
                    </span>
                    <span className="text-muted-foreground">{item}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="surface p-6">
              <div className="flex items-center gap-3">
                <span className="grid size-11 place-items-center rounded-xl bg-primary/10 text-primary"><Bot className="size-5" /></span>
                <div>
                  <p className="font-semibold">@my_storage_bot</p>
                  <p className="text-xs text-muted-foreground">Connected · private channel</p>
                </div>
                <Badge variant="success" className="ml-auto">Active</Badge>
              </div>
              <dl className="mt-5 space-y-3 text-sm">
                {[["Channel", "My private vault"], ["Encryption", "AES-256-GCM"], ["Last checked", "2 minutes ago"], ["Token exposure", "Never returned to client"]].map(([key, value]) => (
                  <div key={key} className="flex items-center justify-between border-b border-border/60 pb-2.5 last:border-0">
                    <dt className="text-muted-foreground">{key}</dt>
                    <dd className="font-medium">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </section>

        <section className="container py-16">
          <h2 className="text-2xl font-semibold tracking-tight">Developer API</h2>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {API_FEATURES.map((item) => (
              <div key={item.title} className="surface p-5">
                <item.icon className="size-5 text-primary" />
                <h3 className="mt-3 text-sm font-semibold">{item.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{item.body}</p>
              </div>
            ))}
          </div>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild variant="outline"><Link href="/api-docs">API reference</Link></Button>
            <Button asChild variant="ghost"><Link href="/api-management"><Boxes className="size-4" /> Manage keys</Link></Button>
          </div>
        </section>

        <section className="border-t border-border bg-card/40 py-16">
          <div className="container max-w-3xl text-center">
            <Lock className="mx-auto size-6 text-primary" />
            <h2 className="mt-3 text-2xl font-semibold tracking-tight">Privacy by architecture</h2>
            <p className="mt-3 text-muted-foreground">
              File contents never touch our database. We keep references, sizes and timestamps so you get search,
              analytics and APIs — while the bytes live in storage you control.
            </p>
            <Button asChild className="mt-6"><Link href="/register">Create your account</Link></Button>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
