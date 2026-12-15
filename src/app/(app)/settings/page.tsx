import { Settings } from "lucide-react";
import { PreferencesCard, SecurityCard } from "@/components/settings/settings-form";
import { getUserProjects, requireUser } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const { supabase, user } = await requireUser();
  const [projects, settingsQuery] = await Promise.all([
    getUserProjects(user.id),
    supabase.from("user_settings").select("*").eq("user_id", user.id).maybeSingle(),
  ]);

  const settings = settingsQuery.data;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
          <Settings className="size-5 text-primary" /> Settings
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">Control appearance, defaults and account security.</p>
      </header>

      <div className="grid gap-5 lg:grid-cols-2">
        <PreferencesCard
          initial={{
            theme: (settings?.theme as "light" | "dark" | "system") ?? "light",
            defaultProjectId: settings?.default_project_id ?? null,
            emailNotifications: settings?.email_notifications ?? true,
          }}
          projects={projects.map((project) => ({ id: project.id, name: project.name }))}
        />
        <SecurityCard email={user.email ?? ""} />
      </div>
    </div>
  );
}
