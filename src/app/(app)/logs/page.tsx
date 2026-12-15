import { ScrollText } from "lucide-react";
import { LogTable } from "@/components/api/log-table";
import { getApiLogs, requireUser } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function LogsPage() {
  const { user } = await requireUser();
  const logs = await getApiLogs(user.id, 200);

  const errors = logs.filter((log) => log.status_code >= 400).length;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
          <ScrollText className="size-5 text-primary" /> API logs
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Last {logs.length} requests · {errors} error{errors === 1 ? "" : "s"} · latency measured server-side
        </p>
      </header>

      <LogTable logs={logs} />
    </div>
  );
}
