import Link from "next/link";
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  FolderPlus,
  Hash,
  KeyRound,
  LifeBuoy,
  Link2,
  Rocket,
  Send,
  ShieldCheck,
  UploadCloud,
} from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const TOC = [
  { href: "#prepare", label: "1. What you need" },
  { href: "#account", label: "2. Create account" },
  { href: "#bot", label: "3. Create the bot" },
  { href: "#channel", label: "4. Create the channel" },
  { href: "#channel-id", label: "5. Get the channel ID" },
  { href: "#connect", label: "6. Connect in the app" },
  { href: "#project", label: "7. Storage project" },
  { href: "#upload", label: "8. Upload & share" },
  { href: "#api", label: "9. Use the API" },
  { href: "#troubleshooting", label: "Fixes & errors" },
  { href: "#limits", label: "Limits" },
];

function Code({ children }: { children: string }) {
  return (
    <pre className="mt-3 overflow-x-auto rounded-xl border border-border bg-slate-950 p-4 text-[12px] leading-relaxed text-slate-300">
      <code>{children}</code>
    </pre>
  );
}

function Step({
  n,
  title,
  children,
}: {
  n: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="scroll-mt-24 space-y-3">
      <h2 className="flex items-center gap-3 text-2xl font-semibold tracking-tight">
        <span className="grid size-8 shrink-0 place-items-center rounded-full border border-primary/25 bg-primary/10 text-sm font-semibold text-primary">
          {n}
        </span>
        {title}
      </h2>
      <div className="space-y-3 text-sm leading-relaxed text-muted-foreground">{children}</div>
    </section>
  );
}

export default function GuidePage() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="container grid gap-10 py-12 lg:grid-cols-[240px_1fr]">
        <aside className="hidden lg:block">
          <div className="sticky top-24 space-y-1">
            <p className="label-caps mb-3">Setup steps</p>
            {TOC.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="block rounded-lg px-2.5 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                {item.label}
              </a>
            ))}
            <div className="mt-4 border-t border-border pt-4">
              <Button asChild size="sm" className="w-full">
                <Link href="/register">
                  Start now <ArrowRight className="size-4" />
                </Link>
              </Button>
            </div>
          </div>
        </aside>

        <div className="max-w-3xl space-y-12">
          <header>
            <Badge variant="outline" className="border-primary/25 bg-primary/5 text-primary">
              <Rocket className="mr-1 size-3.5" /> Integration guide
            </Badge>
            <h1 className="mt-4 text-4xl font-semibold tracking-tight">
              Set up your own Telegram cloud in 10 minutes
            </h1>
            <p className="mt-3 text-muted-foreground">
              Follow these steps in order. Nothing here needs a credit card, a server or a domain — the files live in
              your own Telegram channel and the app only keeps the index and an encrypted bot token.
            </p>
            <div className="mt-5 flex flex-wrap gap-2 text-xs text-muted-foreground">
              {["1 bot", "1 private channel", "1 storage project", "1 API key (optional)"].map((item) => (
                <span key={item} className="rounded-full border border-border bg-card px-3 py-1">
                  {item}
                </span>
              ))}
            </div>
          </header>

          <Step n="1" title="What you need">
            <ul className="list-disc space-y-2 pl-5">
              <li>A Telegram account on your phone (the app or desktop also works).</li>
              <li>A bot token from <span className="font-mono text-xs">@BotFather</span> — this is the only secret to keep.</li>
              <li>A private channel that the bot is an administrator of.</li>
              <li>That channel's ID (step 5 — one bot gives it to you in one message).</li>
            </ul>
            <p>
              Already logged in with a bot and a channel? Jump to{" "}
              <a href="#connect" className="text-primary underline-offset-4 hover:underline">
                step 6
              </a>
              .
            </p>
          </Step>

          <Step n="2" title="Create your account">
            <p>
              Open{" "}
              <Link href="/register" className="text-primary underline-offset-4 hover:underline">
                /register
              </Link>{" "}
              — email, password, done. The first account on a fresh deployment automatically becomes the super admin, so
              create yours before inviting anyone.
            </p>
            <p>
              Verify your email from the message Firebase sends. Sessions use an httpOnly cookie, so signing out on one
              device does not leak a token anywhere.
            </p>
          </Step>

          <Step n="3" title="Create the bot">
            <ol className="list-decimal space-y-2 pl-5">
              <li>
                Open <span className="font-mono text-xs">@BotFather</span> in Telegram and send{" "}
                <span className="font-mono text-xs">/newbot</span>.
              </li>
              <li>Give it a display name (for example <em>My Files Bot</em>) and a username ending in <span className="font-mono text-xs">bot</span>.</li>
              <li>
                BotFather replies with an HTTP API token like{" "}
                <span className="font-mono text-xs">123456789:AAH4d…</span>. Copy it — it is shown only by BotFather, and
                the app stores it encrypted with AES-256-GCM and never sends it back to the browser.
              </li>
            </ol>
            <p className="rounded-lg border border-amber-500/25 bg-amber-500/5 p-3 text-xs">
              Treat the token like a password. Anyone with it can post in your channel. If it leaks, use{" "}
              <span className="font-mono">/revoke</span> in BotFather and reconnect.
            </p>
          </Step>

          <Step n="4" title="Create the channel and add the bot">
            <ol className="list-decimal space-y-2 pl-5">
              <li>New Channel → name it → choose <strong className="text-foreground">Private</strong> → create.</li>
              <li>Channel → Administrators → Add Administrator → search your bot's username.</li>
              <li>
                Enable at least <strong className="text-foreground">Post Messages</strong>. Keep "Delete Messages" on too
                if you want file deletion to clean up Telegram as well.
              </li>
              <li>
                Post one small message in the channel (for example <span className="font-mono text-xs">test</span>). You
                will need it for the next step.
              </li>
            </ol>
            <p>
              A public channel also works: in that case the bot username in step 6 can simply be{" "}
              <span className="font-mono text-xs">@your_channel</span> instead of a numeric ID.
            </p>
          </Step>

          <Step n="5" title="Get the channel ID">
            <p>
              The fastest way is the helper bot{" "}
              <a
                href="https://t.me/GetYourIdBot"
                target="_blank"
                rel="noreferrer"
                className="text-primary underline-offset-4 hover:underline"
              >
                @GetYourIdBot
              </a>
              . It needs no admin rights in your channel and works for private channels too.
            </p>
            <div className="surface space-y-2 p-5">
              <p className="flex items-center gap-2 text-sm font-medium text-foreground">
                <Hash className="size-4 text-primary" /> Channel ID in 3 taps
              </p>
              <ol className="list-decimal space-y-1.5 pl-5 text-sm">
                <li>
                  Open <span className="font-mono text-xs">@GetYourIdBot</span> and press <strong className="text-foreground">Start</strong>.
                </li>
                <li>Forward any message from your channel to that chat (channel post → Forward → the bot).</li>
                <li>
                  The bot replies with the channel title and its ID — a number starting with{" "}
                  <span className="font-mono text-xs">-100</span>, for example{" "}
                  <span className="font-mono text-xs">-1001234567890</span>. Copy that number.
                </li>
              </ol>
            </div>
            <p className="font-medium text-foreground">Two backup methods</p>
            <ul className="list-disc space-y-2 pl-5">
              <li>
                <strong className="text-foreground">Copy message link (desktop/web):</strong> right-click a channel
                message → Copy Message Link → you get{" "}
                <span className="font-mono text-xs">https://t.me/c/1234567890/7</span>. The channel ID is{" "}
                <span className="font-mono text-xs">-100</span> followed by{" "}
                <span className="font-mono text-xs">1234567890</span>.
              </li>
              <li>
                <strong className="text-foreground">Public channel:</strong> just use{" "}
                <span className="font-mono text-xs">@username</span> (or{" "}
                <span className="font-mono text-xs">https://t.me/username</span>) instead of a numeric ID.
              </li>
            </ul>
            <p className="rounded-lg border border-border bg-muted/40 p-3 text-xs">
              Channel IDs are negative and always start with <span className="font-mono">-100</span>. If you got a
              positive number, that is a user or bot ID, not the channel — forward a channel post again instead of a
              private message.
            </p>
          </Step>

          <Step n="6" title="Connect it in the app">
            <ol className="list-decimal space-y-2 pl-5">
              <li>
                Open{" "}
                <Link href="/telegram" className="text-primary underline-offset-4 hover:underline">
                  Telegram
                </Link>{" "}
                → Connect storage.
              </li>
              <li>Give the connection a name, paste the bot token and the channel ID (or <span className="font-mono text-xs">@username</span>).</li>
              <li>
                Press <strong className="text-foreground">Verify &amp; connect</strong>. The app calls{" "}
                <span className="font-mono text-xs">getMe</span>, <span className="font-mono text-xs">getChat</span> and{" "}
                <span className="font-mono text-xs">getChatMember</span> before saving anything, so a wrong token, a
                missing admin right or a wrong ID is rejected immediately with a readable message.
              </li>
            </ol>
            <p>
              One bot belongs to one connection. For a second channel, create a second bot — this keeps every account's
              writes isolated.
            </p>
          </Step>

          <Step n="7" title="Create a storage project">
            <p>
              A project binds a connection to a file namespace, an optional folder tree, its quota and its API keys. Open{" "}
              <Link href="/projects" className="text-primary underline-offset-4 hover:underline">
                Storage projects
              </Link>{" "}
              → New project → pick the connection → save. Everything you upload afterwards lands in that channel.
            </p>
            <p>
              Folders live inside a project, so the same channel can hold several projects (personal, work, backups) with
              separate keys.
            </p>
          </Step>

          <Step n="8" title="Upload and share">
            <p>
              Go to{" "}
              <Link href="/files" className="text-primary underline-offset-4 hover:underline">
                My files
              </Link>
              , drop a file and watch the progress. Files are split into 4 MB parts, each part is one Telegram document,
              and the download streams the parts back in order.
            </p>
            <p>
              Every file row has actions: download, rename, move to a folder, create a share link, delete. A share link
              works without an account and dies when the file is deleted.
            </p>
          </Step>

          <Step n="9" title="Use the API (optional)">
            <p>
              Create a key in{" "}
              <Link href="/api-management" className="text-primary underline-offset-4 hover:underline">
                API management
              </Link>
              . The key (<span className="font-mono text-xs">tsk_live_…</span>) is shown once; only its SHA-256 hash is
              stored. Scopes: <span className="font-mono text-xs">files:read</span> and{" "}
              <span className="font-mono text-xs">files:write</span>, plus a per-key rate limit.
            </p>
            <Code>{`export APP_URL="https://your-app.vercel.app"
export TELESTORE_KEY="tsk_live_..."

# list, upload, usage, delete
curl "$APP_URL/api/v1/files?limit=20" -H "Authorization: Bearer $TELESTORE_KEY"

curl -X POST "$APP_URL/api/v1/files/upload" \\
  -H "Authorization: Bearer $TELESTORE_KEY" \\
  -F "file=@report.pdf"

curl "$APP_URL/api/v1/storage/usage"  -H "Authorization: Bearer $TELESTORE_KEY"
curl -X DELETE "$APP_URL/api/v1/files/<id>" -H "Authorization: Bearer $TELESTORE_KEY"`}</Code>
            <p>From JavaScript:</p>
            <Code>{`const res = await fetch(\`\${process.env.APP_URL}/api/v1/files/upload\`, {
  method: "POST",
  headers: { Authorization: \`Bearer \${process.env.TELESTORE_KEY}\` },
  body: (() => {
    const form = new FormData();
    form.append("file", blob, "backup.zip");
    form.append("project", "<project-id>"); // optional if only one project exists
    return form;
  })(),
});
if (!res.ok) throw new Error((await res.json()).error.message);`}</Code>
            <div className="flex flex-wrap gap-3">
              <Button asChild variant="outline" size="sm">
                <Link href="/api-docs">
                  <KeyRound className="size-4" /> Full API reference
                </Link>
              </Button>
              <Button asChild variant="ghost" size="sm">
                <Link href="/docs#security">
                  <ShieldCheck className="size-4" /> Security model
                </Link>
              </Button>
            </div>
          </Step>

          <section id="troubleshooting" className="scroll-mt-24 space-y-4">
            <h2 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
              <LifeBuoy className="size-5 text-primary" /> Fixes for common errors
            </h2>
            <div className="overflow-x-auto rounded-2xl border border-border bg-card">
              <table className="w-full text-sm">
                <thead className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-medium">What you see</th>
                    <th className="px-4 py-3 font-medium">What to do</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-muted-foreground">
                  {[
                    [
                      "Chat not found",
                      "Wrong channel ID, or the bot is not in the channel. Forward a channel post to @GetYourIdBot again and add the bot as administrator.",
                    ],
                    [
                      "Add this bot as an administrator",
                      "Channel → Administrators → add the bot and enable Post Messages.",
                    ],
                    [
                      "Bot token is invalid",
                      "The token was copied wrong or revoked. Copy the current token from @BotFather (/mybots → API token).",
                    ],
                    [
                      "That chat is not a channel or group",
                      "You pasted your own user ID (positive number) or a private chat. Use the channel's -100… ID.",
                    ],
                    [
                      "401 missing_api_key",
                      "The Authorization header is missing or does not start with Bearer tsk_live_….",
                    ],
                    [
                      "429 rate limited",
                      "The key hit its per-minute limit. Wait for Retry-After, or raise the limit in the admin panel.",
                    ],
                    [
                      "File too large",
                      "Telegram's cloud Bot API accepts 50 MB per document upload and returns 20 MB per download. Bigger files only work with a self-hosted Bot API server.",
                    ],
                  ].map(([problem, fix]) => (
                    <tr key={problem}>
                      <td className="px-4 py-3 font-medium text-foreground">{problem}</td>
                      <td className="px-4 py-3">{fix}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section id="limits" className="scroll-mt-24 space-y-4">
            <h2 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
              <UploadCloud className="size-5 text-primary" /> Honest limits
            </h2>
            <ul className="list-disc space-y-2 pl-5 text-sm text-muted-foreground">
              <li>Telegram cloud Bot API: 50 MB per uploaded document, 20 MB per downloaded file.</li>
              <li>The app uploads in 4 MB parts, so a file can be stored in several Telegram messages and streamed back in order.</li>
              <li>Telegram's own per-file ceiling is 2 GB — reachable only with a self-hosted Bot API server (<span className="font-mono text-xs">TELEGRAM_API_BASE</span>).</li>
              <li>Your quota and key rate limits are set by the platform admin and shown in the dashboard.</li>
              <li>Deleting a file removes its Telegram messages (best effort) and its index rows; share links stop working.</li>
            </ul>
          </section>

          <section className="surface flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center">
            <div>
              <p className="flex items-center gap-2 font-semibold">
                <CheckCircle2 className="size-4 text-primary" /> Everything connected?
              </p>
              <p className="text-sm text-muted-foreground">Upload your first file, or hand this guide to a teammate.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="outline">
                <Link href="/docs">
                  <Bot className="size-4" /> Docs
                </Link>
              </Button>
              <Button asChild>
                <Link href="/files">
                  <FolderPlus className="size-4" /> Open My files
                </Link>
              </Button>
            </div>
          </section>

          <p className="flex items-center gap-2 text-xs text-muted-foreground">
            <Link2 className="size-3.5" /> Self-hosting this app? The deployment steps live in the project README —
            Firestore, Firebase Auth, environment variables and Vercel.
            <Send className="size-3.5" />
          </p>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
