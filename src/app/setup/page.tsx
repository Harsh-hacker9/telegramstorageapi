import Link from "next/link";
import { ArrowRight, Database, Lock, Terminal } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const ENV = [
  ["NEXT_PUBLIC_FIREBASE_API_KEY", "Firebase console → Project settings → Your apps → Web app"],
  ["NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN", "Same web app config (telestore-cloud.firebaseapp.com)"],
  ["NEXT_PUBLIC_FIREBASE_PROJECT_ID", "Same web app config"],
  ["NEXT_PUBLIC_FIREBASE_APP_ID", "Same web app config"],
  ["FIREBASE_SERVICE_ACCOUNT", "Project settings → Service accounts → Generate new private key (server only)"],
  ["TELEGRAM_ENCRYPTION_KEY", "32+ random characters: openssl rand -base64 48"],
  ["NEXT_PUBLIC_APP_URL", "http://localhost:3000 or your Vercel domain"],
];

export default function SetupPage() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="container max-w-3xl py-16">
        <span className="grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary">
          <Database className="size-6" />
        </span>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight">Finish connecting this deployment</h1>
        <p className="mt-2 text-muted-foreground">
          TeleStore Cloud stores accounts, profiles, files and API keys in Firebase. Nothing is mocked — the app
          refuses to serve authenticated routes until the service account is in place.
        </p>

        <div className="mt-8 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>1. Enable sign-in methods</CardTitle>
              <CardDescription>
                Firebase console → Authentication → Sign-in method: enable <strong>Email/Password</strong> and{" "}
                <strong>Google</strong>. Add your deployed domain under Settings → Authorized domains.
              </CardDescription>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>2. Add environment variables</CardTitle>
              <CardDescription>Locally in `.env.local`, on Vercel in Project Settings → Environment Variables.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {ENV.map(([key, hint]) => (
                <div key={key} className="rounded-lg border border-border px-3 py-2">
                  <p className="font-mono text-xs">{key}</p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">{hint}</p>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Terminal className="size-4 text-primary" /> 3. Restart and sign up
              </CardTitle>
              <CardDescription>
                The first verified account automatically becomes the Super Admin. Then connect a Telegram bot.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              <Button asChild><Link href="/register">Go to sign up <ArrowRight className="size-4" /></Link></Button>
              <Button asChild variant="outline"><Link href="/docs">Read the docs</Link></Button>
            </CardContent>
          </Card>

          <div className="flex items-start gap-2 rounded-xl border border-border bg-muted/40 p-4 text-xs text-muted-foreground">
            <Lock className="mt-0.5 size-4 shrink-0 text-emerald-500" />
            Keep the service-account JSON and the encryption key out of client code, git history and screenshots.
            Changing the encryption key later invalidates stored Telegram tokens.
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
