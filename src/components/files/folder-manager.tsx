"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { FolderPlus, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState } from "@/components/ui/misc";
import { formatDate } from "@/lib/utils";
import type { FolderRow } from "@/lib/types";

export function FolderManager({
  folders,
  projects,
  counts,
}: {
  folders: FolderRow[];
  projects: { id: string; name: string }[];
  counts: Record<string, number>;
}) {
  const router = useRouter();
  const [name, setName] = React.useState("");
  const [projectId, setProjectId] = React.useState(projects[0]?.id ?? "");
  const [parentId, setParentId] = React.useState("none");
  const [busy, setBusy] = React.useState(false);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);

  const projectFolders = folders.filter((folder) => folder.project_id === projectId);

  async function createFolder(event: React.FormEvent) {
    event.preventDefault();
    if (!projectId) return toast.error("Create a storage project first.");
    if (!name.trim()) return toast.error("Folder name is required.");

    setBusy(true);
    try {
      const response = await fetch("/api/folders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          projectId,
          parentId: parentId === "none" ? null : parentId,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Could not create folder");
      toast.success("Folder created");
      setName("");
      setParentId("none");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create folder");
    } finally {
      setBusy(false);
    }
  }

  async function deleteFolder(folder: FolderRow) {
    setDeletingId(folder.id);
    try {
      const response = await fetch(`/api/folders/${folder.id}`, { method: "DELETE" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Could not delete folder");
      toast.success("Folder deleted");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not delete folder");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
      <form onSubmit={createFolder} className="surface h-fit space-y-4 p-5">
        <div>
          <p className="font-semibold">New folder</p>
          <p className="text-sm text-muted-foreground">Folders live inside one storage project.</p>
        </div>

        <div className="space-y-1.5">
          <Label>Project</Label>
          <Select value={projectId} onValueChange={(value) => { setProjectId(value); setParentId("none"); }}>
            <SelectTrigger>
              <SelectValue placeholder="Choose project" />
            </SelectTrigger>
            <SelectContent>
              {projects.map((project) => (
                <SelectItem key={project.id} value={project.id}>
                  {project.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label>Parent folder</Label>
          <Select value={parentId} onValueChange={setParentId}>
            <SelectTrigger>
              <SelectValue placeholder="Root" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Root</SelectItem>
              {projectFolders.map((folder) => (
                <SelectItem key={folder.id} value={folder.id}>
                  {folder.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="folder-name">Folder name</Label>
          <Input
            id="folder-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Invoices 2026"
            maxLength={120}
          />
        </div>

        <Button type="submit" className="w-full" disabled={busy || !projects.length}>
          {busy ? <Loader2 className="size-4 animate-spin" /> : <FolderPlus className="size-4" />}
          Create folder
        </Button>
      </form>

      <div>
        {folders.length === 0 ? (
          <EmptyState
            icon={<FolderPlus className="size-5" />}
            title="No folders yet"
            description="Create a folder to keep related files together."
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {folders.map((folder) => (
              <div key={folder.id} className="surface flex items-start justify-between gap-3 p-4">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{folder.name}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {counts[folder.id] ?? 0} file{(counts[folder.id] ?? 0) === 1 ? "" : "s"} ·{" "}
                    {projects.find((project) => project.id === folder.project_id)?.name ?? "Project"}
                  </p>
                  <p className="mt-1 text-[11px] text-muted-foreground">Created {formatDate(folder.created_at)}</p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Delete folder"
                  disabled={deletingId === folder.id}
                  onClick={() => deleteFolder(folder)}
                >
                  {deletingId === folder.id ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Trash2 className="size-4 text-destructive" />
                  )}
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
