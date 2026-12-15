import Link from "next/link";
import { Activity, KeyRound, ScrollText } from "lucide-react";
import { KeyManager } from "@/components/api/key-manager";
import { StatCard } from "@/components/stat-card";
import { Button } from "@/components/ui/button";
import { getApiLogs, getUserProjects, requireUser } from "@/lib/data";
import { createClient } from "@/lib/db/server";
import { formatNumber } from "@/lib/utils";
import type { ApiKeyRow } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function ApiManagementPage() {
  const { user } = await requireUser();
  const supabase = createClient();
  const [projects, keysQuery, logs] = await Promise.all([
    getUserProjects(user.id),
    supabase.from("api_keys").select("*").eq("user_id", user.id).order("created_at", { ascending: false }),
    getApiLogs(user.id, 100),
  ]);

  const keys = (keysQuery.data as ApiKeyRow[]) ?? [];
  const requests = keys.reduce((sum, key) => sum + Number(key.request_count), 0);
  const last24h = logs.filter((log) => Date.now() - new Date(log.created_at).getTime() < 86400000).length;

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
            <KeyRound className="size-5 text-primary" /> API management
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Scoped keys, rate limits and request history for your storage APIs.
          </p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/api-docs">API reference</Link>
          </Button>
          <Button asChild variant="ghost" size="sm">
            <Link href="/logs"><ScrollText className="size-4" /> Logs</Link>
          </Button>
        </div>
      </header>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Active keys" value={keys.filter((key) => key.status === "active").length} icon={KeyRound} />
        <StatCard label="Total requests" value={formatNumber(requests)} hint="All time per key" icon={Activity} tone="cyan" />
        <StatCard label="Last 24 hours" value={formatNumber(last24h)} hint="From recent logs" icon={Activity} tone="emerald" />
      </div>

      <KeyManager
        keys={keys}
        projects={projects.map((project) => ({ id: project.id, name: project.name }))}
      />
    </div>
  );
}
