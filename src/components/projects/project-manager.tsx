"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Boxes, Copy, KeyRound, Loader2, Plus, Power, Trash2, UploadCloud } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState } from "@/components/ui/misc";
import { formatBytes, formatDate } from "@/lib/utils";
import type { StorageProject } from "@/lib/types";

export function ProjectManager({
  projects,
  connections,
  usage,
  fileCounts,
}: {
  projects: StorageProject[];
  connections: { id: string; label: string; status: string }[];
  usage: Record<string, number>;
  fileCounts: Record<string, number>;
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [form, setForm] = React.useState({ name: "", description: "", connectionId: connections[0]?.id ?? "" });
  const [saving, setSaving] = React.useState(false);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [deleting, setDeleting] = React.useState<StorageProject | null>(null);

  async function createProject(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      const response = await fetch("/api/projects", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(form),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Could not create project");
      toast.success("Storage project created");
      setOpen(false);
      setForm({ name: "", description: "", connectionId: connections[0]?.id ?? "" });
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create project");
    } finally {
      setSaving(false);
    }
  }

  async function toggle(project: StorageProject) {
    setBusyId(project.id);
    try {
      const response = await fetch(`/api/projects/${project.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ is_active: !project.is_active }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Update failed");
      toast.success(project.is_active ? "Project disabled" : "Project enabled");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Update failed");
    } finally {
      setBusyId(null);
    }
  }

  async function remove() {
    if (!deleting) return;
    setBusyId(deleting.id);
    try {
      const response = await fetch(`/api/projects/${deleting.id}`, { method: "DELETE" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Delete failed");
      toast.success("Project deleted");
      setDeleting(null);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Delete failed");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Projects bind a Telegram connection to a file namespace and API keys.
        </p>
        <Button onClick={() => setOpen(true)} disabled={!connections.length}>
          <Plus className="size-4" /> New project
        </Button>
      </div>

      {!connections.length ? (
        <EmptyState
          icon={<Boxes className="size-5" />}
          title="Connect Telegram first"
          description="A storage project needs a verified bot and channel before it can store files."
          action={<Button asChild size="sm"><Link href="/telegram">Connect Telegram</Link></Button>}
        />
      ) : projects.length === 0 ? (
        <EmptyState
          icon={<Boxes className="size-5" />}
          title="No storage projects"
          description="Create your first project to start uploading and issuing API keys."
          action={<Button size="sm" onClick={() => setOpen(true)}><Plus className="size-4" /> New project</Button>}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {projects.map((project) => {
            const connection = connections.find((item) => item.id === project.connection_id);
            return (
              <div key={project.id} className="surface p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate font-semibold">{project.name}</p>
                      <Badge variant={project.is_active ? "success" : "warning"}>
                        {project.is_active ? "Active" : "Disabled"}
                      </Badge>
                    </div>
                    <p className="mt-1 truncate text-sm text-muted-foreground">
                      {project.description || "No description"}
                    </p>
                  </div>

                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Toggle project"
                      onClick={() => toggle(project)}
                      disabled={busyId === project.id}
                    >
                      {busyId === project.id ? <Loader2 className="size-4 animate-spin" /> : <Power className="size-4" />}
                    </Button>
                    <Button variant="ghost" size="icon" aria-label="Delete project" onClick={() => setDeleting(project)}>
                      <Trash2 className="size-4 text-destructive" />
                    </Button>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-lg bg-muted/50 p-2.5">
                    <p className="text-muted-foreground">Files</p>
                    <p className="mt-0.5 text-sm font-semibold">{fileCounts[project.id] ?? 0}</p>
                  </div>
                  <div className="rounded-lg bg-muted/50 p-2.5">
                    <p className="text-muted-foreground">Stored</p>
                    <p className="mt-0.5 text-sm font-semibold">{formatBytes(usage[project.id] ?? 0)}</p>
                  </div>
                </div>

                <p className="mt-3 text-[11px] text-muted-foreground">
                  {connection ? `Connection: ${connection.label}` : "No connection"} · slug {project.slug} ·{" "}
                  {formatDate(project.created_at)}
                </p>

                <div className="mt-4 flex flex-wrap gap-2">
                  <Button asChild size="sm" variant="outline">
                    <Link href="/files"><UploadCloud className="size-3.5" /> Upload</Link>
                  </Button>
                  <Button asChild size="sm" variant="ghost">
                    <Link href="/api-management"><KeyRound className="size-3.5" /> API keys</Link>
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      navigator.clipboard.writeText(project.id);
                      toast.success("Project ID copied");
                    }}
                  >
                    <Copy className="size-3.5" /> Copy ID
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New storage project</DialogTitle>
            <DialogDescription>Each project is an isolated namespace with its own API keys.</DialogDescription>
          </DialogHeader>
          <form onSubmit={createProject} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="project-name">Name</Label>
              <Input
                id="project-name"
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
                placeholder="Personal archive"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="project-description">Description</Label>
              <Textarea
                id="project-description"
                value={form.description}
                onChange={(event) => setForm({ ...form, description: event.target.value })}
                placeholder="What will you store here?"
              />
            </div>

            <div className="space-y-1.5">
              <Label>Telegram connection</Label>
              <Select
                value={form.connectionId}
                onValueChange={(value) => setForm({ ...form, connectionId: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Choose connection" />
                </SelectTrigger>
                <SelectContent>
                  {connections.map((connection) => (
                    <SelectItem key={connection.id} value={connection.id}>
                      {connection.label} ({connection.status})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saving}>
                {saving ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
                Create project
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleting} onOpenChange={(value) => !value && setDeleting(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete “{deleting?.name}”?</DialogTitle>
            <DialogDescription>
              Only empty projects can be deleted. Files must be removed first so no Telegram messages are orphaned.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleting(null)}>Cancel</Button>
            <Button variant="destructive" onClick={remove} disabled={busyId === deleting?.id}>
              {busyId === deleting?.id ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
              Delete project
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
