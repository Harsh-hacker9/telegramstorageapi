"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { deleteFileAsAdmin } from "@/actions/admin";
import { formatBytes, relativeTime } from "@/lib/utils";

type Row = {
  id: string;
  name: string;
  size_bytes: number;
  status: string;
  created_at: string;
  project_id: string;
};

export function FailedFiles({ files }: { files: Row[] }) {
  const router = useRouter();
  const [busyId, setBusyId] = React.useState<string | null>(null);

  async function remove(id: string) {
    setBusyId(id);
    try {
      const result = await deleteFileAsAdmin(id);
      if (!result.ok) throw new Error(result.error);
      toast.success("File removed");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Delete failed");
    } finally {
      setBusyId(null);
    }
  }

  if (files.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
        No failed uploads — storage is healthy.
      </p>
    );
  }

  return (
    <div className="divide-y divide-border/70 overflow-hidden rounded-xl border border-border">
      {files.map((file) => (
        <div key={file.id} className="flex items-center gap-3 px-4 py-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{file.name}</p>
            <p className="text-xs text-muted-foreground">
              {formatBytes(file.size_bytes)} · {relativeTime(file.created_at)}
            </p>
          </div>
          <Badge variant="destructive">failed</Badge>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Delete failed file"
            disabled={busyId === file.id}
            onClick={() => remove(file.id)}
          >
            {busyId === file.id ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4 text-destructive" />}
          </Button>
        </div>
      ))}
    </div>
  );
}
