import { CalendarDays, HardDrive, UserRound } from "lucide-react";
import { ProfileForm } from "@/components/settings/profile-form";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { getPlatformSettings, requireUser } from "@/lib/data";
import { formatBytes, formatDate, percent } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const { supabase, user, profile } = await requireUser();
  const [settings, stats] = await Promise.all([
    getPlatformSettings(),
    supabase.rpc("dashboard_stats"),
  ]);

  const quota = Number(profile.storage_quota_bytes ?? settings.default_storage_quota_bytes);
  const used = Number(stats.data?.total_bytes ?? 0);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
          <UserRound className="size-5 text-primary" /> Profile
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">Account identity, role and storage allocation.</p>
      </header>

      <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
        <ProfileForm profile={profile} />

        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Account</CardTitle>
              <CardDescription>Read-only platform details</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Role</span>
                <Badge variant={profile.role === "admin" ? "default" : "secondary"}>{profile.role}</Badge>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Status</span>
                <Badge variant={profile.status === "active" ? "success" : "destructive"}>{profile.status}</Badge>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-muted-foreground">
                  <CalendarDays className="size-4" /> Joined
                </span>
                <span className="font-medium">{formatDate(profile.created_at)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">User ID</span>
                <span className="max-w-[140px] truncate font-mono text-[11px]">{profile.id}</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <HardDrive className="size-4 text-primary" /> Storage allocation
              </CardTitle>
              <CardDescription>{formatBytes(used)} of {formatBytes(quota)}</CardDescription>
            </CardHeader>
            <CardContent>
              <Progress value={percent(used, quota)} />
              <p className="mt-2 text-xs text-muted-foreground">
                Quotas are assigned by the platform administrator. Telegram limits still apply per file.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
