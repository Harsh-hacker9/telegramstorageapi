import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  Boxes,
  FolderOpen,
  HardDrive,
  KeyRound,
  Link2,
  Send,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { ActivityChart, TypeDonut } from "@/components/dashboard/charts";
import { Uploader } from "@/components/files/uploader";
import { FileTypeIcon } from "@/components/file-icon";
import { StatCard } from "@/components/stat-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  getDashboard,
  getPlatformSettings,
  getUserConnections,
  getUserProjects,
  requireUser,
} from "@/lib/data";
import { formatBytes, formatNumber, percent, relativeTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const { user, profile } = await requireUser();
  const [data, projects, connections, settings] = await Promise.all([
    getDashboard(user.id),
    getUserProjects(user.id),
    getUserConnections(user.id),
    getPlatformSettings(),
  ]);

  const quota = Number(profile.storage_quota_bytes ?? settings.default_storage_quota_bytes);
  const used = Number(data.stats.total_bytes ?? 0);
  const usedPercent = percent(used, quota);
  const remaining = Math.max(quota - used, 0);
  const firstName = (profile.full_name || profile.email || "there").split(" ")[0];
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="flex items-center gap-1.5 text-xs font-medium text-primary">
            <Sparkles className="size-3.5" /> {greeting}
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">{firstName}, here is your cloud</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {formatNumber(data.stats.total_files)} files · {formatBytes(used)} stored · {projects.length} project
            {projects.length === 1 ? "" : "s"}
          </p>
        </div>

        <div className="flex gap-2">
          <Button asChild>
            <Link href="/files">
              <FolderOpen className="size-4" /> Open file manager
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/api-management">
              <KeyRound className="size-4" /> API keys
            </Link>
          </Button>
        </div>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total files" value={formatNumber(data.stats.total_files)} hint="Ready to download" icon={FolderOpen} />
        <StatCard label="Storage used" value={formatBytes(used)} hint={`${usedPercent}% of ${formatBytes(quota)}`} icon={HardDrive} tone="violet" />
        <StatCard label="API requests" value={formatNumber(data.stats.api_requests_30d)} hint={`${formatNumber(data.stats.api_requests_24h)} in last 24h`} icon={Activity} tone="cyan" />
        <StatCard label="Active API keys" value={formatNumber(data.stats.active_keys)} hint={`${formatNumber(data.stats.shared_links)} share links`} icon={KeyRound} tone="emerald" />
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <div>
                <CardTitle>Storage activity</CardTitle>
                <CardDescription>Uploads over the last 14 days</CardDescription>
              </div>
              <Badge variant="secondary">{formatBytes(used)} total</Badge>
            </div>
          </CardHeader>
          <CardContent>
            <ActivityChart data={data.series} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Storage quota</CardTitle>
            <CardDescription>{formatBytes(remaining)} remaining</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div>
              <div className="flex items-baseline justify-between">
                <p className="text-2xl font-semibold tracking-tight">{formatBytes(used)}</p>
                <p className="text-xs text-muted-foreground">of {formatBytes(quota)}</p>
              </div>
              <Progress value={usedPercent} className="mt-3" />
              <p className="mt-2 text-xs text-muted-foreground">{usedPercent}% used</p>
            </div>

            <div className="space-y-2.5 border-t border-border pt-4 text-sm">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-muted-foreground"><Boxes className="size-4" /> Projects</span>
                <span className="font-medium">{projects.length}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-muted-foreground"><Link2 className="size-4" /> Share links</span>
                <span className="font-medium">{formatNumber(data.stats.shared_links)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-muted-foreground"><ShieldCheck className="size-4" /> Quota tier</span>
                <span className="font-medium">{profile.role === "admin" ? "Admin" : "Member"}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>File types</CardTitle>
            <CardDescription>Distribution by size</CardDescription>
          </CardHeader>
          <CardContent>
            <TypeDonut data={data.byType} />
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Quick upload</CardTitle>
                <CardDescription>Files go straight to your Telegram channel</CardDescription>
              </div>
              <Button asChild variant="ghost" size="sm">
                <Link href="/files">All files <ArrowUpRight className="size-3.5" /></Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <Uploader
              projects={projects.map((project) => ({ id: project.id, name: project.name }))}
              defaultProjectId={projects[0]?.id}
              maxFileMb={Math.round(Number(settings.max_upload_bytes) / 1024 / 1024)}
              compact
            />
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Recent uploads</CardTitle>
            <CardDescription>Latest files added to your storage</CardDescription>
          </CardHeader>
          <CardContent className="p-0 sm:p-0">
            {data.recent.length === 0 ? (
              <p className="px-5 pb-6 text-sm text-muted-foreground">
                Nothing uploaded yet. Use quick upload to add your first file.
              </p>
            ) : (
              <div className="divide-y divide-border/70">
                {data.recent.map((file) => (
                  <div key={file.id} className="flex items-center gap-3 px-5 py-3">
                    <FileTypeIcon mime={file.mime_type} name={file.name} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{file.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatBytes(Number(file.size_bytes))} · {relativeTime(file.created_at)}
                      </p>
                    </div>
                    <Badge variant={file.status === "ready" ? "success" : file.status === "failed" ? "destructive" : "warning"}>
                      {file.status}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Telegram status</CardTitle>
            <CardDescription>Connected storage backends</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {connections.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border p-4 text-center">
                <p className="text-sm font-medium">Not connected</p>
                <p className="mt-1 text-xs text-muted-foreground">Add a bot and channel to start storing files.</p>
                <Button asChild size="sm" className="mt-3">
                  <Link href="/telegram"><Send className="size-3.5" /> Connect</Link>
                </Button>
              </div>
            ) : (
              connections.slice(0, 4).map((connection) => (
                <div key={connection.id} className="flex items-start gap-2.5 rounded-lg border border-border p-3">
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                    <Send className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{connection.label}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      @{connection.bot_username ?? "bot"} · {connection.channel_title ?? connection.channel_id}
                    </p>
                  </div>
                  <Badge variant={connection.status === "active" ? "success" : "destructive"}>{connection.status}</Badge>
                </div>
              ))
            )}
            {connections.length > 0 ? (
              <Button asChild variant="outline" size="sm" className="w-full">
                <Link href="/telegram">Manage connections</Link>
              </Button>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
