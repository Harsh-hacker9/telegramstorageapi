import { AlertTriangle, HardDrive, Send } from "lucide-react";
import { FailedFiles } from "@/components/admin/failed-files";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getAdminFiles, getAdminUsers, getPlatformSettings, requireAdmin } from "@/lib/data";
import { createClient } from "@/lib/db/server";
import { formatBytes, formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminStoragePage() {
  await requireAdmin();
  const supabase = createClient();
  const [settings, files, users, connectionsQuery, projectsQuery] = await Promise.all([
    getPlatformSettings(),
    getAdminFiles(),
    getAdminUsers(),
    supabase.from("telegram_connections").select("*").order("created_at", { ascending: false }),
    supabase.from("storage_projects").select("id,name,user_id,connection_id,is_active").limit(500),
  ]);

  const connections = connectionsQuery.data ?? [];
  const projects = projectsQuery.data ?? [];
  const failed = files.filter((file) => file.status === "failed");
  const readyBytes = files
    .filter((file) => file.status === "ready")
    .reduce((sum, file) => sum + Number(file.size_bytes), 0);
  const ownerEmail = (id: string) => users.find((user) => user.id === id)?.email ?? id.slice(0, 8);

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Indexed storage</CardDescription>
            <CardTitle className="text-2xl">{formatBytes(readyBytes)}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Across {files.filter((f) => f.status === "ready").length} ready files
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Upload limit</CardDescription>
            <CardTitle className="text-2xl">{Math.round(Number(settings.max_upload_bytes) / 1024 / 1024)} MB</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">Change it in Platform settings</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Chunk limit</CardDescription>
            <CardTitle className="text-2xl">4 MB</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">Serverless-safe part size</CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Send className="size-4 text-primary" /> Telegram connections
          </CardTitle>
          <CardDescription>{connections.length} connection(s) across the platform</CardDescription>
        </CardHeader>
        <CardContent className="p-0 sm:p-0">
          {connections.length === 0 ? (
            <p className="px-5 pb-5 text-sm text-muted-foreground">No connections yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-y border-border bg-muted/40 text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                    <th className="px-4 py-2 font-semibold">Owner</th>
                    <th className="px-4 py-2 font-semibold">Bot / channel</th>
                    <th className="px-4 py-2 font-semibold">Projects</th>
                    <th className="px-4 py-2 font-semibold">Status</th>
                    <th className="px-4 py-2 font-semibold">Checked</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {connections.map((connection: any) => (
                    <tr key={connection.id}>
                      <td className="px-4 py-2.5 text-xs">{ownerEmail(connection.user_id)}</td>
                      <td className="px-4 py-2.5">
                        <p className="text-xs font-medium">@{connection.bot_username ?? "bot"}</p>
                        <p className="text-[11px] text-muted-foreground">{connection.channel_title ?? connection.channel_id}</p>
                      </td>
                      <td className="px-4 py-2.5 text-xs">{projects.filter((p) => p.connection_id === connection.id).length}</td>
                      <td className="px-4 py-2.5">
                        <Badge variant={connection.status === "active" ? "success" : "destructive"}>{connection.status}</Badge>
                        {connection.last_error ? (
                          <p className="mt-1 max-w-[220px] text-[11px] text-destructive">{connection.last_error}</p>
                        ) : null}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-muted-foreground">
                        {connection.last_checked_at ? formatDate(connection.last_checked_at) : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="size-4 text-amber-500" /> Failed uploads
          </CardTitle>
          <CardDescription>Leftovers from interrupted or rejected Telegram uploads</CardDescription>
        </CardHeader>
        <CardContent>
          <FailedFiles files={failed} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <HardDrive className="size-4 text-primary" /> Storage projects
          </CardTitle>
          <CardDescription>Namespaces that can hold files and API keys</CardDescription>
        </CardHeader>
        <CardContent className="p-0 sm:p-0">
          <div className="divide-y divide-border/70">
            {projects.map((project) => (
              <div key={project.id} className="flex items-center justify-between px-5 py-2.5 text-sm">
                <div>
                  <p className="font-medium">{project.name}</p>
                  <p className="text-xs text-muted-foreground">{ownerEmail(project.user_id)}</p>
                </div>
                <Badge variant={project.is_active ? "success" : "warning"}>
                  {project.is_active ? "active" : "disabled"}
                </Badge>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
