import Link from "next/link";
import {
  ArrowRight,
  Bot,
  Check,
  Code2,
  Database,
  FolderLock,
  Gauge,
  KeyRound,
  LineChart,
  Lock,
  Send,
  Server,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const FEATURES = [
  {
    icon: Bot,
    title: "Bring your own bot",
    body: "Create a bot with @BotFather, connect your private channel, and every byte lands in storage you control.",
  },
  {
    icon: FolderLock,
    title: "Chunked uploads",
    body: "Files are split into 4 MB parts, uploaded within serverless limits, and streamed back seamlessly on download.",
  },
  {
    icon: KeyRound,
    title: "Storage APIs",
    body: "Issue scoped API keys per project. Keys are hashed at rest and shown exactly once.",
  },
  {
    icon: LineChart,
    title: "Usage analytics",
    body: "Track uploads, storage by file type, API traffic and rate limits from one dashboard.",
  },
  {
    icon: ShieldCheck,
    title: "Encrypted credentials",
    body: "Bot tokens are sealed with AES-256-GCM and never returned to the browser — not even masked to the owner.",
  },
  {
    icon: Gauge,
    title: "Operational control",
    body: "Admins manage users, quotas, API access, failed uploads and platform settings with a full audit trail.",
  },
];

const STEPS = [
  { title: "Create your bot", body: "Message @BotFather, run /newbot, and copy the token." },
  { title: "Make a private channel", body: "Add the bot as an administrator with posting rights." },
  { title: "Connect it here", body: "Paste the token and channel ID — we verify the pair before saving." },
  { title: "Upload & build", body: "Drag in files, share links, or call your own storage API." },
];

const FAQ = [
  {
    q: "Is the storage really unlimited?",
    a: "No — and no honest provider says so. Capacity is bounded by Telegram's own limits: 2 GB per file on the cloud Bot API (50 MB per upload chunk in our pipeline), plus your plan quota on this platform. We never overstate capacity.",
  },
  {
    q: "Who can read my files?",
    a: "Your channel is private and only your bot can post there. This platform stores file references and metadata, never file contents. Downloads are proxied with short-lived server calls.",
  },
  {
    q: "What happens to my bot token?",
    a: "It is encrypted with AES-256-GCM using a server-side key before it touches the database. It is decrypted only inside server routes that talk to Telegram, and is never sent to client JavaScript.",
  },
  {
    q: "Can I use my storage from another app?",
    a: "Yes. Every project can issue scoped API keys and you can upload, list, download and delete files over a documented REST API.",
  },
  {
    q: "What if my channel is deleted?",
    a: "File references become invalid. The dashboard marks failed downloads, and admins can inspect connection health to fix it quickly.",
  },
];

const SECURITY = [
  "AES-256-GCM encrypted bot tokens",
  "SHA-256 hashed API keys",
  "Row Level Security on every table",
  "Strict owner checks on every route",
  "Per-key rate limiting",
  "Full admin audit log",
];

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />

      <main>
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div className="pointer-events-none absolute inset-0 grid-bg opacity-60" />
          <div className="pointer-events-none absolute -top-24 left-1/2 h-72 w-[42rem] -translate-x-1/2 glow" />

          <div className="container relative pb-16 pt-16 sm:pt-24">
            <div className="mx-auto max-w-3xl text-center">
              <Badge variant="outline" className="animate-fade-up gap-2 border-primary/25 bg-primary/5 px-3 py-1 text-primary">
                <Sparkles className="size-3.5" />
                Private cloud, powered by your own Telegram channel
              </Badge>

              <h1 className="mt-6 animate-fade-up text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
                Your Personal Cloud.
                <br />
                <span className="gradient-text">Powered by Telegram.</span>
              </h1>

              <p className="mx-auto mt-6 max-w-2xl animate-fade-up text-base leading-relaxed text-muted-foreground sm:text-lg animate-delay-1">
                Connect your Telegram storage, manage your files, and create your own storage APIs — all from
                one powerful platform.
              </p>

              <div className="mt-8 flex animate-fade-up flex-col items-center justify-center gap-3 sm:flex-row animate-delay-2">
                <Button asChild size="lg" className="w-full sm:w-auto">
                  <Link href="/register">
                    Get started free
                    <ArrowRight className="size-4" />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline" className="w-full sm:w-auto">
                  <Link href="/login">Log in</Link>
                </Button>
              </div>

              <p className="mt-4 text-xs text-muted-foreground">
                No credit card · Works with any Telegram bot · Your channel, your data
              </p>
            </div>

            {/* Product mock */}
            <div className="relative mx-auto mt-14 max-w-5xl animate-fade-up animate-delay-3">
              <div className="absolute -inset-x-8 -top-6 bottom-10 -z-10 rounded-[2rem] bg-gradient-to-b from-primary/20 via-violet-500/10 to-transparent blur-2xl" />
              <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-lift">
                <div className="flex items-center gap-2 border-b border-border bg-muted/40 px-4 py-3">
                  <span className="size-2.5 rounded-full bg-rose-400/70" />
                  <span className="size-2.5 rounded-full bg-amber-400/70" />
                  <span className="size-2.5 rounded-full bg-emerald-400/70" />
                  <div className="ml-3 flex-1 truncate rounded-md bg-background/80 px-3 py-1 text-[11px] text-muted-foreground">
                    app.telestore.cloud/dashboard
                  </div>
                  <Badge variant="success" className="hidden sm:inline-flex">
                    Telegram connected
                  </Badge>
                </div>

                <div className="grid gap-0 md:grid-cols-[190px_1fr]">
                  <aside className="hidden border-r border-border bg-muted/20 p-4 md:block">
                    <div className="mb-4 flex items-center gap-2">
                      <span className="grid size-7 place-items-center rounded-lg bg-gradient-to-br from-primary to-violet-500 text-white">
                        <Send className="size-3.5" />
                      </span>
                      <span className="text-xs font-semibold">TeleStore</span>
                    </div>
                    {["Dashboard", "My files", "Folders", "Telegram", "API keys", "Logs"].map((item, index) => (
                      <div
                        key={item}
                        className={`mb-1 rounded-lg px-2.5 py-1.5 text-[11px] ${
                          index === 0 ? "bg-card font-medium shadow-sm" : "text-muted-foreground"
                        }`}
                      >
                        {item}
                      </div>
                    ))}
                  </aside>

                  <div className="space-y-4 p-4 sm:p-6">
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      {[
                        { label: "Files", value: "1,284" },
                        { label: "Stored", value: "46.2 GB" },
                        { label: "API calls", value: "18.9k" },
                        { label: "Projects", value: "3" },
                      ].map((tile) => (
                        <div key={tile.label} className="rounded-xl border border-border bg-background/60 p-3">
                          <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{tile.label}</p>
                          <p className="mt-1 text-sm font-semibold">{tile.value}</p>
                        </div>
                      ))}
                    </div>

                    <div className="rounded-xl border border-border bg-background/60 p-4">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-medium">Storage activity</p>
                        <span className="text-[10px] text-muted-foreground">Last 14 days</span>
                      </div>
                      <div className="mt-4 flex h-24 items-end gap-1.5">
                        {[38, 52, 41, 66, 58, 74, 62, 88, 71, 94, 82, 68, 90, 76].map((height, index) => (
                          <div
                            key={index}
                            className="flex-1 rounded-t-sm bg-gradient-to-t from-primary/25 to-primary"
                            style={{ height: `${height}%` }}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      {["vacation-2026.zip", "brand-assets.fig", "demo-final.mp4"].map((file, index) => (
                        <div key={file} className="flex items-center gap-2.5 rounded-lg border border-border bg-background/60 p-2.5">
                          <span className="grid size-7 place-items-center rounded-md bg-primary/10 text-primary">
                            <Database className="size-3.5" />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-[11px] font-medium">{file}</p>
                            <p className="text-[10px] text-muted-foreground">{[42, 18, 96][index]} MB · Telegram</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-12 grid grid-cols-2 gap-4 border-t border-border/70 pt-6 text-center sm:grid-cols-4">
              {[
                { icon: Lock, label: "Encrypted tokens" },
                { icon: Server, label: "Streamed downloads" },
                { icon: Code2, label: "REST API v1" },
                { icon: ShieldCheck, label: "RLS everywhere" },
              ].map((item) => (
                <div key={item.label} className="flex items-center justify-center gap-2 text-xs font-medium text-muted-foreground">
                  <item.icon className="size-4 text-primary" />
                  {item.label}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Features */}
        <section className="border-t border-border bg-card/40 py-20">
          <div className="container">
            <div className="mx-auto max-w-2xl text-center">
              <p className="label-caps text-primary">Everything included</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
                A complete storage platform, not a demo
              </h2>
              <p className="mt-3 text-muted-foreground">
                Real uploads, real downloads, real APIs — with the operational controls a multi-user platform needs.
              </p>
            </div>

            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((feature) => (
                <div key={feature.title} className="surface surface-hover p-6">
                  <span className="grid size-11 place-items-center rounded-xl bg-primary/10 text-primary">
                    <feature.icon className="size-5" />
                  </span>
                  <h3 className="mt-4 text-base font-semibold">{feature.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{feature.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* How it works */}
        <section className="py-20">
          <div className="container grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
            <div>
              <p className="label-caps text-primary">How it works</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
                Connected in four minutes
              </h2>
              <p className="mt-4 text-muted-foreground">
                No desktop agent, no CLI. Everything is verified through the official Telegram Bot API.
              </p>
              <div className="mt-6 space-y-3">
                {SECURITY.map((item) => (
                  <div key={item} className="flex items-center gap-2.5 text-sm">
                    <span className="grid size-5 place-items-center rounded-full bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                      <Check className="size-3" />
                    </span>
                    <span className="text-muted-foreground">{item}</span>
                  </div>
                ))}
              </div>
              <Button asChild className="mt-7">
                <Link href="/docs#telegram">
                  Read the setup guide
                  <ArrowRight className="size-4" />
                </Link>
              </Button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {STEPS.map((step, index) => (
                <div key={step.title} className="surface p-5">
                  <span className="grid size-8 place-items-center rounded-lg bg-foreground text-xs font-semibold text-background">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <h3 className="mt-4 text-sm font-semibold">{step.title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{step.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* API */}
        <section className="border-y border-border bg-card/40 py-20">
          <div className="container grid gap-12 lg:grid-cols-2 lg:items-center">
            <div>
              <p className="label-caps text-primary">Developer API</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
                Turn your storage into an API
              </h2>
              <p className="mt-4 text-muted-foreground">
                Each project issues scoped keys with per-key rate limits. Use them from scripts, workers or your
                own products — every request is logged.
              </p>
              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                {[
                  { icon: KeyRound, text: "One-time key reveal" },
                  { icon: Zap, text: "Per-key rate limits" },
                  { icon: Code2, text: "Files, usage & status" },
                  { icon: LineChart, text: "Request analytics" },
                ].map((item) => (
                  <div key={item.text} className="flex items-center gap-2 text-sm text-muted-foreground">
                    <item.icon className="size-4 text-primary" />
                    {item.text}
                  </div>
                ))}
              </div>
              <Button asChild variant="outline" className="mt-7">
                <Link href="/api-docs">
                  Explore the API
                  <ArrowRight className="size-4" />
                </Link>
              </Button>
            </div>

            <div className="overflow-hidden rounded-2xl border border-border bg-slate-950 shadow-lift">
              <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
                <div className="flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-rose-400/70" />
                  <span className="size-2 rounded-full bg-amber-400/70" />
                  <span className="size-2 rounded-full bg-emerald-400/70" />
                </div>
                <span className="font-mono text-[11px] text-slate-400">upload.sh</span>
              </div>
              <pre className="overflow-x-auto p-5 text-[12px] leading-relaxed text-slate-300">
                <code>{`curl -X POST "$APP_URL/api/v1/files/upload" \\
  -H "Authorization: Bearer tsk_live_••••" \\
  -F "project=prj_9f2c" \\
  -F "file=@report.pdf"

# → 201 Created
{
  "id": "f4b1…",
  "name": "report.pdf",
  "size_bytes": 482113,
  "status": "ready"
}`}</code>
              </pre>
            </div>
          </div>
        </section>

        {/* Security + FAQ */}
        <section className="py-20">
          <div className="container grid gap-12 lg:grid-cols-2">
            <div>
              <p className="label-caps text-primary">Security</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight">Built for multi-user isolation</h2>
              <div className="mt-6 space-y-3">
                {SECURITY.map((item) => (
                  <div key={item} className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-sm">
                    <ShieldCheck className="size-4 text-emerald-500" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>

            <div id="faq">
              <p className="label-caps text-primary">FAQ</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight">Honest answers</h2>
              <div className="mt-6 divide-y divide-border rounded-2xl border border-border bg-card">
                {FAQ.map((item) => (
                  <details key={item.q} className="group px-5 py-4 [&_summary::-webkit-details-marker]:hidden">
                    <summary className="flex cursor-pointer items-center justify-between gap-4 text-sm font-medium">
                      {item.q}
                      <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90" />
                    </summary>
                    <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{item.a}</p>
                  </details>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="pb-20">
          <div className="container">
            <div className="relative overflow-hidden rounded-3xl border border-border bg-gradient-to-br from-primary/10 via-violet-500/5 to-cyan-500/10 px-6 py-14 text-center">
              <div className="pointer-events-none absolute -top-24 left-1/2 h-64 w-[36rem] -translate-x-1/2 glow" />
              <h2 className="relative text-3xl font-semibold tracking-tight sm:text-4xl">
                Ready to own your cloud?
              </h2>
              <p className="relative mx-auto mt-3 max-w-xl text-muted-foreground">
                Create an account, connect a bot, and upload your first file in minutes.
              </p>
              <div className="relative mt-7 flex flex-col justify-center gap-3 sm:flex-row">
                <Button asChild size="lg">
                  <Link href="/register">Create free account</Link>
                </Button>
                <Button asChild size="lg" variant="outline">
                  <Link href="/pricing">View plans</Link>
                </Button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
