import { Send } from "lucide-react";
import { ConnectionManager } from "@/components/telegram/connection-manager";
import { getUserConnections, getUserProjects, requireUser } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function TelegramPage() {
  const { user } = await requireUser();
  const [connections, projects] = await Promise.all([
    getUserConnections(user.id),
    getUserProjects(user.id),
  ]);

  const linked = projects.filter((project) => project.connection_id).length;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
          <Send className="size-5 text-primary" /> Telegram storage
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {connections.length} connection{connections.length === 1 ? "" : "s"} · {linked} project
          {linked === 1 ? "" : "s"} linked. Bot tokens are encrypted and never sent back to the browser.
        </p>
      </header>

      <ConnectionManager connections={connections} />
    </div>
  );
}
