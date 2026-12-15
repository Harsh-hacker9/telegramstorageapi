import { Boxes } from "lucide-react";
import { ProjectManager } from "@/components/projects/project-manager";
import { getUserConnections, getUserFiles, getUserProjects, requireUser } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function ProjectsPage() {
  const { user } = await requireUser();
  const [projects, connections, files] = await Promise.all([
    getUserProjects(user.id),
    getUserConnections(user.id),
    getUserFiles({ userId: user.id, limit: 2000 }),
  ]);

  const usage: Record<string, number> = {};
  const fileCounts: Record<string, number> = {};
  for (const file of files) {
    if (file.status !== "ready") continue;
    usage[file.project_id] = (usage[file.project_id] ?? 0) + Number(file.size_bytes);
    fileCounts[file.project_id] = (fileCounts[file.project_id] ?? 0) + 1;
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
          <Boxes className="size-5 text-primary" /> Storage projects
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {projects.length} project{projects.length === 1 ? "" : "s"} across {connections.length} Telegram
          connection{connections.length === 1 ? "" : "s"}.
        </p>
      </header>

      <ProjectManager
        projects={projects}
        connections={connections.map((connection) => ({
          id: connection.id,
          label: `${connection.label} · @${connection.bot_username ?? "bot"}`,
          status: connection.status,
        }))}
        usage={usage}
        fileCounts={fileCounts}
      />
    </div>
  );
}
