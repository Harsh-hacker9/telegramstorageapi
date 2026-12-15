import { FolderTree } from "lucide-react";
import { FolderManager } from "@/components/files/folder-manager";
import { getUserFiles, getUserFolders, getUserProjects, requireUser } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function FoldersPage() {
  const { user } = await requireUser();
  const [folders, projects, files] = await Promise.all([
    getUserFolders(user.id),
    getUserProjects(user.id),
    getUserFiles({ userId: user.id, limit: 500 }),
  ]);

  const counts = files.reduce<Record<string, number>>((acc, file) => {
    if (file.folder_id) acc[file.folder_id] = (acc[file.folder_id] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      <header>
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
          <FolderTree className="size-5 text-primary" /> Folders
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Organise files inside each storage project. Deleting a folder keeps its files at the project root.
        </p>
      </header>

      <FolderManager
        folders={folders}
        counts={counts}
        projects={projects.map((project) => ({ id: project.id, name: project.name }))}
      />
    </div>
  );
}
