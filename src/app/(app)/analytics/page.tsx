import { Activity, BarChart3, Clock, HardDrive, TrendingUp } from "lucide-react";
import { ActivityChart, TypeDonut } from "@/components/dashboard/charts";
import { StatCard } from "@/components/stat-card";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/misc";
import { getDashboard, getApiLogs, getUserFiles, getUserProjects, requireUser } from "@/lib/data";
import { formatBytes, formatNumber, relativeTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AnalyticsPage() {
  const { user } = await requireUser();
  const [dashboard, projects, files, logs] = await Promise.all([
    getDashboard(user.id),
    getUserProjects(user.id),
    getUserFiles({ userId: user.id, limit: 2000 }),
    getApiLogs(user.id, 200),
  ]);

  const uploads14d = dashboard.series.reduce((sum, point) => sum + Number(point.uploads), 0);
  const bytes14d = dashboard.series.reduce((sum, point) => sum + Number(point.bytes), 0);
  const api14d = dashboard.series.reduce((sum, point) => sum + Number(point.api_calls), 0);
  const successRate = logs.length
    ? Math.round((logs.filter((log) => log.status_code < 400).length / logs.length) * 100)
    : 100;

  const perProject = projects.map((project) => {
    const projectFiles = files.filter((file) => file.project_id === project.id && file.status === "ready");
    return {
      id: project.id,
      name: project.name,
      files: projectFiles.length,
      bytes: projectFiles.reduce((sum, file) => sum + Number(file.size_bytes), 0),
    };
  });

  return (
    <div className="space-y-6">
      <header>
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
          <BarChart3 className="size-5 text-primary" /> Analytics
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Upload volume, storage mix and API traffic for your account.
        </p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Uploads (14d)" value={formatNumber(uploads14d)} hint={formatBytes(bytes14d)} icon={TrendingUp} />
        <StatCard label="API calls (14d)" value={formatNumber(api14d)} hint={`${successRate}% success`} icon={Activity} tone="cyan" />
        <StatCard label="Total stored" value={formatBytes(Number(dashboard.stats.total_bytes))} hint={`${formatNumber(dashboard.stats.total_files)} files`} icon={HardDrive} tone="violet" />
        <StatCard label="Avg latency" value={`${logs.length ? Math.round(logs.reduce((sum, log) => sum + log.duration_ms, 0) / logs.length) : 0} ms`} hint="Last 200 API calls" icon={Clock} tone="amber" />
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Uploads per day</CardTitle>
            <CardDescription>File count from the last 14 days</CardDescription>
          </CardHeader>
          <CardContent>
            <ActivityChart data={dashboard.series} height={220} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Storage mix</CardTitle>
            <CardDescription>By MIME group</CardDescription>
          </CardHeader>
          <CardContent>
            <TypeDonut data={dashboard.byType} />
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Per-project usage</CardTitle>
            <CardDescription>Where your bytes live</CardDescription>
          </CardHeader>
          <CardContent className="p-0 sm:p-0">
            {perProject.length === 0 ? (
              <p className="px-5 pb-6 text-sm text-muted-foreground">No projects yet.</p>
            ) : (
              <div className="divide-y divide-border/70">
                {perProject.map((project) => (
                  <div key={project.id} className="flex items-center justify-between px-5 py-3 text-sm">
                    <div>
                      <p className="font-medium">{project.name}</p>
                      <p className="text-xs text-muted-foreground">{project.files} files</p>
                    </div>
                    <span className="font-medium">{formatBytes(project.bytes)}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent API calls</CardTitle>
            <CardDescription>Latest authenticated requests</CardDescription>
          </CardHeader>
          <CardContent className="p-0 sm:p-0">
            {logs.length === 0 ? (
              <div className="px-5 pb-6">
                <EmptyState title="No API traffic yet" description="Create a key and call the API to see requests here." />
              </div>
            ) : (
              <div className="divide-y divide-border/70">
                {logs.slice(0, 8).map((log) => (
                  <div key={log.id} className="flex items-center gap-3 px-5 py-2.5 text-xs">
                    <Badge variant={log.status_code < 400 ? "success" : "destructive"}>{log.status_code}</Badge>
                    <span className="font-mono">{log.method} {log.path}</span>
                    <span className="ml-auto whitespace-nowrap text-muted-foreground">{relativeTime(log.created_at)}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
