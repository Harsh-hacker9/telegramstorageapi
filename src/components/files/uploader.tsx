"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, CloudUpload, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn, formatBytes } from "@/lib/utils";
import { uploadFileChunked } from "@/lib/upload-client";

type Project = { id: string; name: string };
type Folder = { id: string; name: string; project_id: string };

type QueueItem = {
  key: string;
  name: string;
  size: number;
  percent: number;
  status: "queued" | "uploading" | "done" | "error";
  error?: string;
};

export function Uploader({
  projects,
  folders = [],
  defaultProjectId,
  folderId = null,
  compact = false,
  maxFileMb,
}: {
  projects: Project[];
  folders?: Folder[];
  defaultProjectId?: string;
  folderId?: string | null;
  compact?: boolean;
  maxFileMb?: number;
}) {
  const router = useRouter();
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [projectId, setProjectId] = React.useState(defaultProjectId || projects[0]?.id || "");
  const [targetFolder, setTargetFolder] = React.useState(folderId || "none");
  const [queue, setQueue] = React.useState<QueueItem[]>([]);
  const [dragging, setDragging] = React.useState(false);
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    if (!projectId && projects[0]) setProjectId(projects[0].id);
  }, [projects, projectId]);

  const projectFolders = folders.filter((folder) => folder.project_id === projectId);

  function updateItem(key: string, patch: Partial<QueueItem>) {
    setQueue((current) => current.map((item) => (item.key === key ? { ...item, ...patch } : item)));
  }

  async function handleFiles(fileList: FileList | null) {
    if (!fileList?.length) return;
    if (!projectId) {
      toast.error("Create a storage project first.");
      return;
    }

    const files = Array.from(fileList);
    const rejected: string[] = [];
    const accepted = files.filter((file) => {
      if (maxFileMb && file.size > maxFileMb * 1024 * 1024) {
        rejected.push(`${file.name} (${formatBytes(file.size)})`);
        return false;
      }
      if (!file.size) {
        rejected.push(`${file.name} (empty)`);
        return false;
      }
      return true;
    });

    if (rejected.length) {
      toast.error(`Skipped: ${rejected.join(", ")}`);
    }
    if (!accepted.length) return;

    const items: QueueItem[] = accepted.map((file) => ({
      key: `${file.name}-${file.size}-${Math.random().toString(36).slice(2, 8)}`,
      name: file.name,
      size: file.size,
      percent: 0,
      status: "queued",
    }));

    setQueue((current) => [...items, ...current].slice(0, 12));
    setBusy(true);

    for (let index = 0; index < accepted.length; index += 1) {
      const file = accepted[index];
      const item = items[index];
      updateItem(item.key, { status: "uploading" });
      try {
        await uploadFileChunked({
          file,
          projectId,
          folderId: targetFolder === "none" ? null : targetFolder,
          onProgress: (percent) => updateItem(item.key, { percent }),
        });
        updateItem(item.key, { status: "done", percent: 100 });
      } catch (error) {
        updateItem(item.key, {
          status: "error",
          error: error instanceof Error ? error.message : "Upload failed",
        });
        toast.error(`${file.name}: ${error instanceof Error ? error.message : "Upload failed"}`);
      }
    }

    setBusy(false);
    router.refresh();
    if (inputRef.current) inputRef.current.value = "";
  }

  if (!projects.length) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-muted/20 p-6 text-center">
        <CloudUpload className="mx-auto size-6 text-muted-foreground" />
        <p className="mt-2 text-sm font-medium">No storage project yet</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Connect a Telegram bot and channel, then create a project to start uploading.
        </p>
        <Button asChild size="sm" className="mt-4">
          <Link href="/projects">Create a project</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          handleFiles(event.dataTransfer.files);
        }}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") inputRef.current?.click();
        }}
        className={cn(
          "cursor-pointer rounded-xl border-2 border-dashed p-5 text-center transition-colors sm:p-7",
          dragging ? "border-primary bg-primary/5" : "border-border bg-muted/20 hover:border-primary/40 hover:bg-primary/[0.03]",
        )}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          className="hidden"
          onChange={(event) => handleFiles(event.target.files)}
        />
        <span className="mx-auto grid size-11 place-items-center rounded-xl bg-primary/10 text-primary">
          {busy ? <Loader2 className="size-5 animate-spin" /> : <CloudUpload className="size-5" />}
        </span>
        <p className="mt-3 text-sm font-medium">
          {busy ? "Uploading…" : "Drop files here or click to browse"}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          Multiple files supported · 4 MB chunks · up to {maxFileMb ? `${maxFileMb} MB` : "2 GB"} per file
        </p>
      </div>

      {!compact ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">Storage project</label>
            <Select value={projectId} onValueChange={setProjectId}>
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
            <label className="text-xs font-medium text-muted-foreground">Folder</label>
            <Select value={targetFolder} onValueChange={setTargetFolder}>
              <SelectTrigger>
                <SelectValue placeholder="No folder" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No folder (root)</SelectItem>
                {projectFolders.map((folder) => (
                  <SelectItem key={folder.id} value={folder.id}>
                    {folder.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      ) : null}

      {queue.length ? (
        <div className="space-y-2">
          {queue.map((item) => (
            <div key={item.key} className="rounded-lg border border-border bg-card px-3 py-2.5">
              <div className="flex items-center gap-2 text-sm">
                {item.status === "done" ? (
                  <CheckCircle2 className="size-4 shrink-0 text-emerald-500" />
                ) : item.status === "error" ? (
                  <AlertCircle className="size-4 shrink-0 text-destructive" />
                ) : (
                  <Loader2 className="size-4 shrink-0 animate-spin text-primary" />
                )}
                <span className="min-w-0 flex-1 truncate">{item.name}</span>
                <span className="shrink-0 text-xs text-muted-foreground">{formatBytes(item.size)}</span>
                <button
                  type="button"
                  className="shrink-0 rounded p-1 text-muted-foreground hover:bg-muted"
                  onClick={() => setQueue((current) => current.filter((entry) => entry.key !== item.key))}
                  aria-label="Dismiss"
                >
                  <X className="size-3.5" />
                </button>
              </div>
              {item.status === "uploading" ? <Progress value={item.percent} className="mt-2 h-1.5" /> : null}
              {item.error ? <p className="mt-1 text-xs text-destructive">{item.error}</p> : null}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
