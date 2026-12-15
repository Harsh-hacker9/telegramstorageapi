import { redirect } from "next/navigation";
import { Database } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { getPlatformSettings, requireUser } from "@/lib/data";
import { isConfigured } from "@/lib/env";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  if (!isConfigured()) {
    return (
      <div className="grid min-h-screen place-items-center px-6">
        <div className="max-w-lg">
          <span className="grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary">
            <Database className="size-6" />
          </span>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight">Connect Firebase to continue</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            This deployment has no server credentials yet. Add these variables in Vercel (or `.env.local`) and
            redeploy. Accounts, profiles and files live in Firestore.
          </p>
          <pre className="mt-4 overflow-x-auto rounded-xl border border-border bg-muted/40 p-4 text-xs leading-relaxed">
{`NEXT_PUBLIC_FIREBASE_API_KEY
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN
NEXT_PUBLIC_FIREBASE_PROJECT_ID
NEXT_PUBLIC_FIREBASE_APP_ID
FIREBASE_SERVICE_ACCOUNT
TELEGRAM_ENCRYPTION_KEY
NEXT_PUBLIC_APP_URL`}
          </pre>
          <p className="mt-3 text-xs text-muted-foreground">
            Full instructions are in the project README.
          </p>
        </div>
      </div>
    );
  }

  const { profile } = await requireUser();
  const settings = await getPlatformSettings();

  if (settings.maintenance_mode && profile.role !== "admin") {
    redirect("/maintenance");
  }

  const siteName = (settings.site_name || "TeleStore").replace(/\s*Cloud$/i, "");

  return (
    <AppShell profile={profile} siteName={siteName}>
      {children}
    </AppShell>
  );
}
