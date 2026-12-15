import { Activity, KeyRound, Terminal } from "lucide-react";
import { ApiControls } from "@/components/admin/api-controls";
import { StatCard } from "@/components/stat-card";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getAdminStats, getAdminUsers, requireAdmin } from "@/lib/data";
import { createClient } from "@/lib/db/server";
import { formatNumber, relativeTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminApiPage() {
  await requireAdmin();
  const supabase = createClient();
  const [{ data: keys }, { data: projects }, { data: logs }, users, { stats }] = await Promise.all([
    supabase.from("api_keys").select("*").order("created_at", { ascending: false }).limit(300),
    supabase.from("storage_projects").select("id,name,user_id,is_active").limit(300),
    supabase.from("api_logs").select("*").order("created_at", { ascending: false }).limit(60),
    getAdminUsers(),
    getAdminStats(),
  ]);

  const ownerEmail = (id: string) => users.find((user) => user.id === id)?.email ?? id.slice(0, 8);
  const keyRows = (keys ?? []).map((key: any) => ({
    id: key.id,
    name: key.name,
    key_prefix: key.key_prefix,
    scopes: key.scopes ?? [],
    status: key.status,
    request_count: Number(key.request_count ?? 0),
    last_used_at: key.last_used_at,
    created_at: key.created_at,
    project_id: key.project_id,
    owner: ownerEmail(key.user_id),
  }));
  const projectRows = (projects ?? []).map((project: any) => ({
    id: project.id,
    name: project.name,
    is_active: project.is_active,
    owner: ownerEmail(project.user_id),
    keys: keyRows.filter((key) => key.project_id === project.id).length,
  }));

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Active keys" value={formatNumber(stats.api_keys)} hint="Platform wide" icon={KeyRound} />
        <StatCard label="Requests (30d)" value={formatNumber(stats.api_requests_30d)} hint={`${formatNumber(stats.api_requests_24h)} last 24h`} icon={Activity} tone="cyan" />
        <StatCard label="Default rate limit" value={`${formatNumber(60)}/min`} hint="Per key, configurable" icon={Terminal} tone="violet" />
      </div>

      <ApiControls keys={keyRows} projects={projectRows} />

      <Card>
        <CardHeader>
          <CardTitle>Live request log</CardTitle>
          <CardDescription>Most recent calls across every account</CardDescription>
        </CardHeader>
        <CardContent className="p-0 sm:p-0">
          <div className="divide-y divide-border/70">
            {(logs ?? []).length === 0 ? (
              <p className="px-5 py-4 text-sm text-muted-foreground">No API traffic yet.</p>
            ) : (
              (logs ?? []).map((log: any) => (
                <div key={log.id} className="flex items-center gap-3 px-5 py-2.5 text-xs">
                  <span className={`font-mono ${log.status_code >= 400 ? "text-destructive" : "text-emerald-600 dark:text-emerald-400"}`}>
                    {log.status_code}
                  </span>
                  <span className="font-mono text-muted-foreground">{log.method} {log.path}</span>
                  <span className="ml-auto whitespace-nowrap text-muted-foreground">{relativeTime(log.created_at)}</span>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
