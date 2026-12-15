"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Check, Copy, KeyRound, Loader2, Plus, RotateCcw, Trash2 } from "lucide-react";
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
import { Input, Label } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState } from "@/components/ui/misc";
import { formatDate, formatNumber, relativeTime } from "@/lib/utils";
import type { ApiKeyRow } from "@/lib/types";

export function KeyManager({
  keys,
  projects,
}: {
  keys: ApiKeyRow[];
  projects: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [form, setForm] = React.useState({
    name: "",
    projectId: projects[0]?.id ?? "",
    scopes: ["files:read", "files:write"] as string[],
    rateLimit: "",
  });
  const [saving, setSaving] = React.useState(false);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [revealed, setRevealed] = React.useState<{ name: string; secret: string } | null>(null);
  const [copied, setCopied] = React.useState(false);

  function toggleScope(scope: string) {
    setForm((current) => ({
      ...current,
      scopes: current.scopes.includes(scope)
        ? current.scopes.filter((value) => value !== scope)
        : [...current.scopes, scope],
    }));
  }

  async function createKey(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      const response = await fetch("/api/keys", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          projectId: form.projectId,
          scopes: form.scopes,
          rateLimit: form.rateLimit ? Number(form.rateLimit) : null,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Could not create key");
      setOpen(false);
      setRevealed({ name: form.name, secret: payload.secret });
      setForm({ name: "", projectId: projects[0]?.id ?? "", scopes: ["files:read", "files:write"], rateLimit: "" });
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create key");
    } finally {
      setSaving(false);
    }
  }

  async function revoke(key: ApiKeyRow) {
    setBusyId(key.id);
    try {
      const response = await fetch(`/api/keys/${key.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ revoke: true }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Could not revoke key");
      toast.success("Key revoked");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not revoke key");
    } finally {
      setBusyId(null);
    }
  }

  async function remove(key: ApiKeyRow) {
    setBusyId(key.id);
    try {
      const response = await fetch(`/api/keys/${key.id}`, { method: "DELETE" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Could not delete key");
      toast.success("Key deleted");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not delete key");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {keys.filter((key) => key.status === "active").length} active key
          {keys.filter((key) => key.status === "active").length === 1 ? "" : "s"} · hashed with SHA-256
        </p>
        <Button onClick={() => setOpen(true)} disabled={!projects.length}>
          <Plus className="size-4" /> Create key
        </Button>
      </div>

      {projects.length === 0 ? (
        <EmptyState
          icon={<KeyRound className="size-5" />}
          title="Create a storage project first"
          description="API keys are scoped to one project, so the project must exist before you can issue a key."
        />
      ) : keys.length === 0 ? (
        <EmptyState
          icon={<KeyRound className="size-5" />}
          title="No API keys yet"
          description="Create a key to upload and manage files from scripts or your own apps."
          action={<Button size="sm" onClick={() => setOpen(true)}><Plus className="size-4" /> Create key</Button>}
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="divide-y divide-border/70">
            {keys.map((key) => (
              <div key={key.id} className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-sm font-medium">{key.name}</p>
                    <Badge variant={key.status === "active" ? "success" : "secondary"}>{key.status}</Badge>
                    {key.scopes.map((scope) => (
                      <Badge key={scope} variant="outline" className="font-mono text-[10px]">{scope}</Badge>
                    ))}
                  </div>
                  <p className="mt-1 truncate text-xs text-muted-foreground">
                    <span className="font-mono">{key.key_prefix}…</span> ·{" "}
                    {projects.find((project) => project.id === key.project_id)?.name ?? "Project"} ·{" "}
                    {formatNumber(key.request_count)} requests ·{" "}
                    {key.last_used_at ? `used ${relativeTime(key.last_used_at)}` : `created ${formatDate(key.created_at)}`}
                  </p>
                </div>

                <div className="flex items-center gap-1">
                  {key.status === "active" ? (
                    <Button variant="outline" size="sm" onClick={() => revoke(key)} disabled={busyId === key.id}>
                      {busyId === key.id ? <Loader2 className="size-3.5 animate-spin" /> : <RotateCcw className="size-3.5" />}
                      Revoke
                    </Button>
                  ) : null}
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Delete key"
                    onClick={() => remove(key)}
                    disabled={busyId === key.id}
                  >
                    <Trash2 className="size-4 text-destructive" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create API key</DialogTitle>
            <DialogDescription>The key is shown once. Store it in your secret manager.</DialogDescription>
          </DialogHeader>
          <form onSubmit={createKey} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="key-name">Key name</Label>
              <Input
                id="key-name"
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
                placeholder="Backup worker"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label>Storage project</Label>
              <Select value={form.projectId} onValueChange={(value) => setForm({ ...form, projectId: value })}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose project" />
                </SelectTrigger>
                <SelectContent>
                  {projects.map((project) => (
                    <SelectItem key={project.id} value={project.id}>{project.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Scopes</Label>
              <div className="flex gap-2">
                {["files:read", "files:write"].map((scope) => (
                  <button
                    key={scope}
                    type="button"
                    onClick={() => toggleScope(scope)}
                    className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                      form.scopes.includes(scope)
                        ? "border-primary bg-primary/5 text-primary"
                        : "border-border text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    {form.scopes.includes(scope) ? <Check className="size-3" /> : null}
                    {scope}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rate-limit">Rate limit / minute (optional)</Label>
              <Input
                id="rate-limit"
                type="number"
                min={1}
                max={1000}
                value={form.rateLimit}
                onChange={(event) => setForm({ ...form, rateLimit: event.target.value })}
                placeholder="Platform default"
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saving || !form.scopes.length}>
                {saving ? <Loader2 className="size-4 animate-spin" /> : <KeyRound className="size-4" />}
                Generate key
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!revealed} onOpenChange={(value) => !value && setRevealed(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Copy your API key now</DialogTitle>
            <DialogDescription>
              This is the only time the full key is visible. We store only its hash.
            </DialogDescription>
          </DialogHeader>

          <div className="flex items-start gap-2 rounded-lg border border-amber-500/25 bg-amber-500/5 p-3 text-xs text-amber-700 dark:text-amber-400">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            If you lose it, revoke this key and create a new one — it cannot be recovered.
          </div>

          <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/40 p-2">
            <code className="min-w-0 flex-1 break-all px-1 font-mono text-xs">{revealed?.secret}</code>
            <Button
              size="icon"
              variant="ghost"
              aria-label="Copy key"
              onClick={async () => {
                if (!revealed) return;
                await navigator.clipboard.writeText(revealed.secret);
                setCopied(true);
                toast.success("API key copied");
                setTimeout(() => setCopied(false), 1800);
              }}
            >
              {copied ? <Check className="size-4 text-emerald-500" /> : <Copy className="size-4" />}
            </Button>
          </div>

          <DialogFooter>
            <Button onClick={() => setRevealed(null)}>I saved it</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
