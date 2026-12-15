import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Ban,
  HardDrive,
  KeyRound,
  Send,
  ShieldCheck,
  Users,
  UserCheck,
} from "lucide-react";
import { ActivityChart } from "@/components/dashboard/charts";
import { StatCard } from "@/components/stat-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getAdminStats, requireAdmin } from "@/lib/data";
import { formatBytes, formatNumber, relativeTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  await requireAdmin();
  const { stats, series, logs } = await getAdminStats();

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total users" value={formatNumber(stats.users)} hint={`${formatNumber(stats.admins)} admins`} icon={Users} />
        <StatCard label="Active users" value={formatNumber(stats.active_users)} hint={`${formatNumber(stats.suspended_users)} suspended`} icon={UserCheck} tone="emerald" />
        <StatCard label="Files indexed" value={formatNumber(stats.files)} hint={formatBytes(stats.bytes)} icon={HardDrive} tone="violet" />
        <StatCard label="API requests (30d)" value={formatNumber(stats.api_requests_30d)} hint={`${formatNumber(stats.api_requests_24h)} last 24h`} icon={Activity} tone="cyan" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Telegram connections" value={formatNumber(stats.connections)} hint="Across all accounts" icon={Send} />
        <StatCard label="Active API keys" value={formatNumber(stats.api_keys)} hint="Revoke from the API tab" icon={KeyRound} tone="amber" />
        <StatCard label="Failed uploads" value={formatNumber(stats.failed_files)} hint="Inspect under Storage" icon={Ban} tone="amber" />
        <StatCard label="Platform admins" value={formatNumber(stats.admins)} hint="Role-based access" icon={ShieldCheck} tone="violet" />
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Platform activity</CardTitle>
            <CardDescription>Uploads across all accounts, last 14 days</CardDescription>
          </CardHeader>
          <CardContent>
            <ActivityChart data={(series ?? []).map((point) => ({ ...point, bytes: 0 }))} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent admin actions</CardTitle>
            <CardDescription>Audit trail</CardDescription>
          </CardHeader>
          <CardContent className="p-0 sm:p-0">
            {logs.length === 0 ? (
              <p className="px-5 pb-5 text-sm text-muted-foreground">No admin actions recorded yet.</p>
            ) : (
              <div className="divide-y divide-border/70">
                {logs.slice(0, 6).map((log: any) => (
                  <div key={log.id} className="px-5 py-2.5">
                    <p className="font-mono text-xs">{log.action}</p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {log.actor_email ?? "system"} · {relativeTime(log.created_at)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Operations</CardTitle>
              <CardDescription>Jump into the areas that need attention</CardDescription>
            </div>
            <Badge variant={stats.failed_files > 0 ? "warning" : "success"}>
              {stats.failed_files > 0 ? `${stats.failed_files} failed uploads` : "All clear"}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { href: "/admin/users", title: "Manage users", body: "Suspend, promote, delete, set quotas" },
            { href: "/admin/storage", title: "Storage health", body: "Connections and failed uploads" },
            { href: "/admin/api", title: "API control", body: "Keys, projects, revocations" },
            { href: "/admin/settings", title: "Platform settings", body: "Limits, registration, maintenance" },
          ].map((item) => (
            <Link key={item.href} href={item.href} className="group rounded-xl border border-border p-4 transition-colors hover:bg-muted/40">
              <p className="text-sm font-medium">{item.title}</p>
              <p className="mt-1 text-xs text-muted-foreground">{item.body}</p>
              <ArrowRight className="mt-3 size-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            </Link>
          ))}
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button asChild variant="ghost" size="sm">
          <Link href="/admin/security">Open security & audit logs <ArrowRight className="size-3.5" /></Link>
        </Button>
      </div>
    </div>
  );
}
