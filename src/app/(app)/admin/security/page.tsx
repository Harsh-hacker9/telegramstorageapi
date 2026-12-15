import { AlertTriangle, Lock, ShieldCheck, ScrollText } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAdmin } from "@/lib/data";
import { createClient } from "@/lib/db/server";
import { formatDate, relativeTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

const POSTURE = [
  "Telegram bot tokens are encrypted with AES-256-GCM before storage",
  "Raw API keys are never stored — only SHA-256 hashes",
  "Row Level Security is enabled on every table",
  "Every API route re-derives ownership server-side",
  "Admin actions are written to the audit log",
  "Suspending a user also revokes their auth sessions",
];

export default async function AdminSecurityPage() {
  const { profile } = await requireAdmin();
  const supabase = createClient();
  const [{ data: logs }, { data: suspended }, { data: failed }] = await Promise.all([
    supabase.from("admin_logs").select("*").order("created_at", { ascending: false }).limit(100),
    supabase.from("profiles").select("id,email,updated_at").eq("status", "suspended").limit(50),
    supabase.from("files").select("id,name,created_at").eq("status", "failed").limit(20),
  ]);

  return (
    <div className="space-y-5">
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="size-4 text-emerald-500" /> Security posture
            </CardTitle>
            <CardDescription>Controls currently enforced by the application and database</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {POSTURE.map((item) => (
              <div key={item} className="flex items-start gap-2 rounded-lg border border-border px-3 py-2 text-sm">
                <Lock className="mt-0.5 size-3.5 shrink-0 text-emerald-500" />
                <span className="text-muted-foreground">{item}</span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Alerts</CardTitle>
            <CardDescription>Accounts and uploads needing review</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="rounded-lg border border-border p-3">
              <p className="text-xs text-muted-foreground">Suspended accounts</p>
              <p className="mt-0.5 text-xl font-semibold">{suspended?.length ?? 0}</p>
            </div>
            <div className="rounded-lg border border-border p-3">
              <p className="text-xs text-muted-foreground">Failed uploads</p>
              <p className="mt-0.5 text-xl font-semibold">{failed?.length ?? 0}</p>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Signed in as {profile.email}. Audit entries below include your own actions.
            </p>
          </CardContent>
        </Card>
      </div>

      {(failed?.length ?? 0) > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
              <AlertTriangle className="size-4" /> Suspicious / failed activity
            </CardTitle>
            <CardDescription>Uploads that terminated before completion</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {(failed ?? []).map((file: any) => (
              <div key={file.id} className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-sm">
                <span className="truncate">{file.name}</span>
                <span className="text-xs text-muted-foreground">{relativeTime(file.created_at)}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ScrollText className="size-4 text-primary" /> Audit log
          </CardTitle>
          <CardDescription>Immutable record of privileged actions</CardDescription>
        </CardHeader>
        <CardContent className="p-0 sm:p-0">
          {(logs ?? []).length === 0 ? (
            <p className="px-5 py-4 text-sm text-muted-foreground">No admin actions recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-y border-border bg-muted/40 text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                    <th className="px-4 py-2 font-semibold">Action</th>
                    <th className="px-4 py-2 font-semibold">Actor</th>
                    <th className="px-4 py-2 font-semibold">Target</th>
                    <th className="px-4 py-2 font-semibold">When</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {(logs ?? []).map((log: any) => (
                    <tr key={log.id}>
                      <td className="px-4 py-2.5">
                        <Badge variant="secondary" className="font-mono text-[10px]">{log.action}</Badge>
                      </td>
                      <td className="px-4 py-2.5 text-xs">{log.actor_email ?? "system"}</td>
                      <td className="px-4 py-2.5 font-mono text-[11px] text-muted-foreground">
                        {log.target_type}:{String(log.target_id ?? "").slice(0, 8)}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-muted-foreground" title={formatDate(log.created_at)}>
                        {relativeTime(log.created_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
