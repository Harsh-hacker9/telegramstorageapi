import { PlatformSettingsForm } from "@/components/admin/platform-settings-form";
import { getPlatformSettings, requireAdmin } from "@/lib/data";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  await requireAdmin();
  const settings = await getPlatformSettings();

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold">Platform settings</h2>
        <p className="text-sm text-muted-foreground">
          Last updated {formatDate(settings.updated_at)}. These values drive upload limits, registration and
          maintenance mode.
        </p>
      </div>

      <PlatformSettingsForm settings={settings} />
    </div>
  );
}
