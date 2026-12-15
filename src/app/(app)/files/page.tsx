import { HardDrive } from "lucide-react";
import { Uploader } from "@/components/files/uploader";
import { FileManager } from "@/components/files/file-manager";
import { getPlatformSettings, getUserFiles, getUserFolders, getUserProjects, requireUser } from "@/lib/data";
import { formatBytes } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function FilesPage() {
  const { user, profile } = await requireUser();
  const [files, projects, folders, settings] = await Promise.all([
    getUserFiles({ userId: user.id }),
    getUserProjects(user.id),
    getUserFolders(user.id),
    getPlatformSettings(),
  ]);

  const totalBytes = files.filter((file) => file.status === "ready").reduce((sum, file) => sum + Number(file.size_bytes), 0);
  const quota = Number(profile.storage_quota_bytes ?? settings.default_storage_quota_bytes);

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">My files</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {files.length} file{files.length === 1 ? "" : "s"} · {formatBytes(totalBytes)} stored
            {quota ? ` of ${formatBytes(quota)} quota` : ""}
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs text-muted-foreground">
          <HardDrive className="size-4 text-primary" />
          Chunked uploads · 4 MB parts
        </div>
      </header>

      <Uploader
        projects={projects.map((project) => ({ id: project.id, name: project.name }))}
        folders={folders.map((folder) => ({ id: folder.id, name: folder.name, project_id: folder.project_id }))}
        maxFileMb={Math.round(Number(settings.max_upload_bytes) / 1024 / 1024)}
      />

      <FileManager
        files={files}
        folders={folders}
        projects={projects.map((project) => ({ id: project.id, name: project.name }))}
      />
    </div>
  );
}
