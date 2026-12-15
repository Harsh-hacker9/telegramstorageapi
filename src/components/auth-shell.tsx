import Link from "next/link";
import { Check, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme";

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="flex flex-col px-6 py-8 sm:px-10">
        <div className="flex items-center justify-between">
          <Logo />
          <ThemeToggle />
        </div>

        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
            <p className="mt-2 text-sm text-muted-foreground">{subtitle}</p>
          </div>
          <div className="mt-7">{children}</div>
          {footer ? <div className="mt-6 text-center text-sm text-muted-foreground">{footer}</div> : null}
        </div>

        <p className="text-center text-xs text-muted-foreground">
          <Link href="/" className="hover:text-foreground">
            ← Back to home
          </Link>
        </p>
      </div>

      <div className="relative hidden overflow-hidden border-l border-border bg-slate-950 lg:block">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(99,102,241,0.35),transparent_55%),radial-gradient(circle_at_80%_70%,rgba(139,92,246,0.28),transparent_55%)]" />
        <div className="relative flex h-full flex-col justify-between p-12 text-slate-200">
          <div className="inline-flex w-fit items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs text-slate-300 backdrop-blur">
            <ShieldCheck className="size-3.5 text-emerald-400" />
            Encrypted credentials · Hashed API keys
          </div>

          <div>
            <h2 className="max-w-md text-3xl font-semibold leading-tight text-white">
              Your files live in a Telegram channel you own.
            </h2>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-400">
              TeleStore Cloud stores only metadata and an encrypted bot token. Contents never pass through our
              database, and every download is authorised by your account.
            </p>

            <ul className="mt-8 space-y-3 text-sm text-slate-300">
              {[
                "Private channel, your control",
                "Chunked uploads within serverless limits",
                "Scoped API keys with rate limits",
                "Row Level Security on every table",
              ].map((item) => (
                <li key={item} className="flex items-center gap-2.5">
                  <span className="grid size-5 place-items-center rounded-full bg-emerald-500/15 text-emerald-400">
                    <Check className="size-3" />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <p className="text-xs text-slate-500">TeleStore Cloud · a self-hosted storage control plane</p>
        </div>
      </div>
    </div>
  );
}
