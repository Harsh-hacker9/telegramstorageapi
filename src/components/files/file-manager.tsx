"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Copy,
  Download,
  Eye,
  FolderInput,
  KeyRound,
  Loader2,
  MoreHorizontal,
  Pencil,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input, Label } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState } from "@/components/ui/misc";
import { FileTypeIcon } from "@/components/file-icon";
import { downloadFileViaApi, saveBlob } from "@/lib/upload-client";
import { fileKind, formatBytes, relativeTime } from "@/lib/utils";
import type { FileWithProject, FolderRow } from "@/lib/types";

export function FileManager({
  files,
  folders,
  projects,
}: {
  files: FileWithProject[];
  folders: FolderRow[];
  projects: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [query, setQuery] = React.useState("");
  const [projectFilter, setProjectFilter] = React.useState("all");
  const [folderFilter, setFolderFilter] = React.useState("all");
  const [busyId, setBusyId] = React.useState<string | null>(null);

  const [preview, setPreview] = React.useState<FileWithProject | null>(null);
  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = React.useState(false);

  const [renaming, setRenaming] = React.useState<FileWithProject | null>(null);
  const [renameValue, setRenameValue] = React.useState("");
  const [moving, setMoving] = React.useState<FileWithProject | null>(null);
  const [moveFolder, setMoveFolder] = React.useState("none");
  const [sharing, setSharing] = React.useState<FileWithProject | null>(null);
  const [shareDays, setShareDays] = React.useState("7");
  const [shareUrl, setShareUrl] = React.useState<string | null>(null);
  const [deleting, setDeleting] = React.useState<FileWithProject | null>(null);

  const filtered = React.useMemo(() => {
    return files.filter((file) => {
      if (projectFilter !== "all" && file.project_id !== projectFilter) return false;
      if (folderFilter === "none" && file.folder_id) return false;
      if (folderFilter !== "all" && folderFilter !== "none" && file.folder_id !== folderFilter) return false;
      if (query && !file.name.toLowerCase().includes(query.toLowerCase())) return false;
      return true;
    });
  }, [files, projectFilter, folderFilter, query]);

  React.useEffect(() => {
    if (!preview) {
      setPreviewUrl((current) => {
        if (current) URL.revokeObjectURL(current);
        return null;
      });
      return;
    }
    const kind = fileKind(preview.mime_type, preview.name);
    if (kind !== "image" && kind !== "video") return;

    let objectUrl: string | null = null;
    let cancelled = false;
    setPreviewLoading(true);
    downloadFileViaApi(preview, true)
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setPreviewUrl(objectUrl);
      })
      .catch((error) => toast.error(error.message))
      .finally(() => setPreviewLoading(false));

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [preview]);

  async function handleDownload(file: FileWithProject) {
    setBusyId(file.id);
    try {
      const blob = await downloadFileViaApi(file);
      saveBlob(blob, file.name);
      toast.success("Download started");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Download failed");
    } finally {
      setBusyId(null);
    }
  }

  async function handleRename() {
    if (!renaming) return;
    const value = renameValue.trim();
    if (!value) return toast.error("Enter a file name.");
    setBusyId(renaming.id);
    try {
      const response = await fetch(`/api/files/${renaming.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: value }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Rename failed");
      toast.success("File renamed");
      setRenaming(null);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Rename failed");
    } finally {
      setBusyId(null);
    }
  }

  async function handleMove() {
    if (!moving) return;
    setBusyId(moving.id);
    try {
      const response = await fetch(`/api/files/${moving.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ folderId: moveFolder === "none" ? null : moveFolder }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Move failed");
      toast.success("File moved");
      setMoving(null);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Move failed");
    } finally {
      setBusyId(null);
    }
  }

  async function handleShare() {
    if (!sharing) return;
    setBusyId(sharing.id);
    setShareUrl(null);
    try {
      const response = await fetch(`/api/files/${sharing.id}/share`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ expiresInDays: shareDays === "never" ? "never" : Number(shareDays) }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Could not create link");
      setShareUrl(payload.link.url);
      toast.success("Share link created");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create link");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    setBusyId(deleting.id);
    try {
      const response = await fetch(`/api/files/${deleting.id}`, { method: "DELETE" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Delete failed");
      toast.success("File deleted");
      setDeleting(null);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Delete failed");
    } finally {
      setBusyId(null);
    }
  }

  const projectFolders = moving
    ? folders.filter((folder) => folder.project_id === moving.project_id)
    : [];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search files by name…"
            className="pl-9"
          />
        </div>
        <div className="flex gap-2">
          <Select value={projectFilter} onValueChange={setProjectFilter}>
            <SelectTrigger className="w-[150px]">
              <SelectValue placeholder="All projects" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All projects</SelectItem>
              {projects.map((project) => (
                <SelectItem key={project.id} value={project.id}>
                  {project.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={folderFilter} onValueChange={setFolderFilter}>
            <SelectTrigger className="w-[140px]">
              <SelectValue placeholder="All folders" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All folders</SelectItem>
              <SelectItem value="none">Root only</SelectItem>
              {folders.map((folder) => (
                <SelectItem key={folder.id} value={folder.id}>
                  {folder.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title={files.length ? "No files match this filter" : "No files yet"}
          description={
            files.length
              ? "Try a different search term or clear the filters."
              : "Drop a file above — it will be uploaded to your Telegram channel in 4 MB parts."
          }
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="divide-y divide-border/70">
            {filtered.map((file) => {
              const kind = fileKind(file.mime_type, file.name);
              return (
                <div key={file.id} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/40">
                  <FileTypeIcon mime={file.mime_type} name={file.name} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{file.name}</p>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      {formatBytes(file.size_bytes)} · {file.storage_projects?.name ?? "Project"} ·{" "}
                      {relativeTime(file.created_at)} · {file.parts_count} part{file.parts_count === 1 ? "" : "s"}
                    </p>
                  </div>

                  {file.status === "ready" ? (
                    <Badge variant="success" className="hidden sm:inline-flex">Ready</Badge>
                  ) : file.status === "failed" ? (
                    <Badge variant="destructive" className="hidden sm:inline-flex">Failed</Badge>
                  ) : (
                    <Badge variant="warning" className="hidden sm:inline-flex">Uploading</Badge>
                  )}

                  <div className="flex items-center gap-1">
                    {kind === "image" || kind === "video" ? (
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Preview"
                        onClick={() => {
                          setPreview(file);
                          setPreviewUrl(null);
                        }}
                      >
                        <Eye className="size-4" />
                      </Button>
                    ) : null}
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Download"
                      disabled={file.status !== "ready" || busyId === file.id}
                      onClick={() => handleDownload(file)}
                    >
                      {busyId === file.id ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
                    </Button>

                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" aria-label="More actions">
                          <MoreHorizontal className="size-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          onSelect={() => {
                            setRenaming(file);
                            setRenameValue(file.name);
                          }}
                        >
                          <Pencil className="size-4" /> Rename
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onSelect={() => {
                            setMoving(file);
                            setMoveFolder(file.folder_id ?? "none");
                          }}
                        >
                          <FolderInput className="size-4" /> Move to folder
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onSelect={() => {
                            setSharing(file);
                            setShareUrl(null);
                          }}
                        >
                          <KeyRound className="size-4" /> Create share link
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem destructive onSelect={() => setDeleting(file)}>
                          <Trash2 className="size-4" /> Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Preview */}
      <Dialog open={!!preview} onOpenChange={(open) => !open && setPreview(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle className="truncate pr-6">{preview?.name}</DialogTitle>
            <DialogDescription>
              {preview ? `${formatBytes(preview.size_bytes)} · ${preview.mime_type}` : null}
            </DialogDescription>
          </DialogHeader>
          <div className="grid min-h-[200px] place-items-center overflow-hidden rounded-xl border border-border bg-muted/30">
            {previewLoading ? (
              <Loader2 className="size-6 animate-spin text-muted-foreground" />
            ) : previewUrl && preview && fileKind(preview.mime_type, preview.name) === "image" ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={previewUrl} alt={preview.name} className="max-h-[60vh] w-auto" />
            ) : previewUrl && preview ? (
              <video src={previewUrl} controls className="max-h-[60vh] w-full" />
            ) : (
              <p className="p-6 text-sm text-muted-foreground">Preview is unavailable for this file.</p>
            )}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => preview && handleDownload(preview)}
              disabled={!preview || busyId === preview.id}
            >
              <Download className="size-4" /> Download
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Rename */}
      <Dialog open={!!renaming} onOpenChange={(open) => !open && setRenaming(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rename file</DialogTitle>
            <DialogDescription>Metadata only — the Telegram document keeps its original name.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="rename">New name</Label>
            <Input id="rename" value={renameValue} onChange={(event) => setRenameValue(event.target.value)} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRenaming(null)}>Cancel</Button>
            <Button onClick={handleRename} disabled={busyId === renaming?.id}>
              {busyId === renaming?.id ? <Loader2 className="size-4 animate-spin" /> : null}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Move */}
      <Dialog open={!!moving} onOpenChange={(open) => !open && setMoving(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Move file</DialogTitle>
            <DialogDescription>Choose a folder in the same storage project.</DialogDescription>
          </DialogHeader>
          <Select value={moveFolder} onValueChange={setMoveFolder}>
            <SelectTrigger>
              <SelectValue placeholder="Select folder" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Root (no folder)</SelectItem>
              {projectFolders.map((folder) => (
                <SelectItem key={folder.id} value={folder.id}>
                  {folder.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMoving(null)}>Cancel</Button>
            <Button onClick={handleMove} disabled={busyId === moving?.id}>
              {busyId === moving?.id ? <Loader2 className="size-4 animate-spin" /> : null}
              Move
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Share */}
      <Dialog
        open={!!sharing}
        onOpenChange={(open) => {
          if (!open) {
            setSharing(null);
            setShareUrl(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create a share link</DialogTitle>
            <DialogDescription>
              Anyone with the link can download this file. Links set to Never do not expire.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Link expires in</Label>
              <Select value={shareDays} onValueChange={setShareDays}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">1 day</SelectItem>
                  <SelectItem value="7">7 days</SelectItem>
                  <SelectItem value="30">30 days</SelectItem>
                  <SelectItem value="90">90 days</SelectItem>
                  <SelectItem value="never">Never</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {shareUrl ? (
              <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/40 p-2">
                <Input readOnly value={shareUrl} className="border-0 bg-transparent shadow-none" />
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => {
                    navigator.clipboard.writeText(shareUrl);
                    toast.success("Link copied");
                  }}
                >
                  <Copy className="size-4" />
                </Button>
              </div>
            ) : null}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSharing(null)}>Close</Button>
            <Button onClick={handleShare} disabled={busyId === sharing?.id}>
              {busyId === sharing?.id ? <Loader2 className="size-4 animate-spin" /> : null}
              {shareUrl ? "Regenerate" : "Generate link"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete */}
      <Dialog open={!!deleting} onOpenChange={(open) => !open && setDeleting(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this file?</DialogTitle>
            <DialogDescription>
              The Telegram messages and all metadata will be removed. Share links stop working.
            </DialogDescription>
          </DialogHeader>
          <p className="truncate rounded-lg bg-muted/50 px-3 py-2 text-sm">{deleting?.name}</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleting(null)}>Cancel</Button>
            <Button variant="destructive" onClick={handleDelete} disabled={busyId === deleting?.id}>
              {busyId === deleting?.id ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
              Delete file
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
