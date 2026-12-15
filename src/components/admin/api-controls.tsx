"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Ban, Loader2, Power } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { revokeApiKey, setProjectActive } from "@/actions/admin";
import { formatNumber, relativeTime } from "@/lib/utils";

type KeyRow = {
  id: string;
  name: string;
  key_prefix: string;
  scopes: string[];
  status: string;
  request_count: number;
  last_used_at: string | null;
  created_at: string;
  project_id: string;
  owner: string;
};

type ProjectRow = {
  id: string;
  name: string;
  is_active: boolean;
  owner: string;
  keys: number;
};

export function ApiControls({ keys, projects }: { keys: KeyRow[]; projects: ProjectRow[] }) {
  const router = useRouter();
  const [busyId, setBusyId] = React.useState<string | null>(null);

  async function revoke(id: string) {
    setBusyId(id);
    try {
      const result = await revokeApiKey(id);
      if (!result.ok) throw new Error(result.error);
      toast.success("Key revoked");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Revoke failed");
    } finally {
      setBusyId(null);
    }
  }

  async function toggle(id: string, active: boolean) {
    setBusyId(id);
    try {
      const result = await setProjectActive(id, !active);
      if (!result.ok) throw new Error(result.error);
      toast.success(active ? "Project disabled" : "Project enabled");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Update failed");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="border-b border-border bg-muted/40 px-4 py-2.5">
          <p className="text-sm font-semibold">API keys</p>
        </div>
        <div className="divide-y divide-border/70">
          {keys.length === 0 ? (
            <p className="px-4 py-6 text-sm text-muted-foreground">No keys issued yet.</p>
          ) : (
            keys.map((key) => (
              <div key={key.id} className="flex items-start gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="truncate text-sm font-medium">{key.name}</p>
                    <Badge variant={key.status === "active" ? "success" : "secondary"}>{key.status}</Badge>
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                    {key.owner} · <span className="font-mono">{key.key_prefix}…</span> ·{" "}
                    {formatNumber(key.request_count)} calls
                    {key.last_used_at ? ` · ${relativeTime(key.last_used_at)}` : ""}
                  </p>
                </div>
                {key.status === "active" ? (
                  <Button variant="outline" size="sm" disabled={busyId === key.id} onClick={() => revoke(key.id)}>
                    {busyId === key.id ? <Loader2 className="size-3.5 animate-spin" /> : <Ban className="size-3.5" />}
                    Revoke
                  </Button>
                ) : null}
              </div>
            ))
          )}
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="border-b border-border bg-muted/40 px-4 py-2.5">
          <p className="text-sm font-semibold">Storage projects</p>
        </div>
        <div className="divide-y divide-border/70">
          {projects.length === 0 ? (
            <p className="px-4 py-6 text-sm text-muted-foreground">No projects yet.</p>
          ) : (
            projects.map((project) => (
              <div key={project.id} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{project.name}</p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    {project.owner} · {project.keys} keys
                  </p>
                </div>
                <Badge variant={project.is_active ? "success" : "warning"}>
                  {project.is_active ? "active" : "disabled"}
                </Badge>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Toggle project"
                  disabled={busyId === project.id}
                  onClick={() => toggle(project.id, project.is_active)}
                >
                  {busyId === project.id ? <Loader2 className="size-4 animate-spin" /> : <Power className="size-4" />}
                </Button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
