"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { savePlatformSettings } from "@/actions/admin";
import type { PlatformSettings } from "@/lib/types";

export function PlatformSettingsForm({ settings }: { settings: PlatformSettings }) {
  const router = useRouter();
  const [form, setForm] = React.useState({
    siteName: settings.site_name,
    logoUrl: settings.logo_url ?? "",
    supportEmail: settings.support_email ?? "",
    registrationEnabled: settings.registration_enabled,
    maintenanceMode: settings.maintenance_mode,
    maxUploadMb: Math.round(Number(settings.max_upload_bytes) / 1024 / 1024),
    maxParts: Number(settings.max_parts_per_file),
    apiRateLimit: Number(settings.api_rate_limit_per_minute),
    defaultQuotaGb: Math.round(Number(settings.default_storage_quota_bytes) / 1024 / 1024 / 1024),
  });
  const [saving, setSaving] = React.useState(false);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      const result = await savePlatformSettings(form);
      if (!result.ok) throw new Error(result.error);
      toast.success("Platform settings saved");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} className="grid gap-5 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Branding</CardTitle>
          <CardDescription>Shown across the marketing site and dashboard.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="site-name">Website name</Label>
            <Input
              id="site-name"
              value={form.siteName}
              onChange={(event) => setForm({ ...form, siteName: event.target.value })}
              maxLength={80}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="logo-url">Logo URL</Label>
            <Input
              id="logo-url"
              value={form.logoUrl}
              onChange={(event) => setForm({ ...form, logoUrl: event.target.value })}
              placeholder="https://…"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="support-email">Support email</Label>
            <Input
              id="support-email"
              type="email"
              value={form.supportEmail}
              onChange={(event) => setForm({ ...form, supportEmail: event.target.value })}
              placeholder="support@example.com"
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Access</CardTitle>
          <CardDescription>Registration and maintenance switches.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between rounded-lg border border-border p-3">
            <div>
              <p className="text-sm font-medium">Registration open</p>
              <p className="text-xs text-muted-foreground">Allow new sign-ups from the register page.</p>
            </div>
            <Switch
              checked={form.registrationEnabled}
              onCheckedChange={(checked) => setForm({ ...form, registrationEnabled: checked })}
            />
          </div>
          <div className="flex items-center justify-between rounded-lg border border-border p-3">
            <div>
              <p className="text-sm font-medium">Maintenance mode</p>
              <p className="text-xs text-muted-foreground">Only admins can use the dashboard.</p>
            </div>
            <Switch
              checked={form.maintenanceMode}
              onCheckedChange={(checked) => setForm({ ...form, maintenanceMode: checked })}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Limits</CardTitle>
          <CardDescription>Applied to every upload and API key.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="upload">Max file size (MB)</Label>
            <Input
              id="upload"
              type="number"
              min={1}
              max={2000}
              value={form.maxUploadMb}
              onChange={(event) => setForm({ ...form, maxUploadMb: Number(event.target.value) })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="parts">Max parts per file</Label>
            <Input
              id="parts"
              type="number"
              min={1}
              max={2000}
              value={form.maxParts}
              onChange={(event) => setForm({ ...form, maxParts: Number(event.target.value) })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rate">API rate limit / minute</Label>
            <Input
              id="rate"
              type="number"
              min={1}
              max={100000}
              value={form.apiRateLimit}
              onChange={(event) => setForm({ ...form, apiRateLimit: Number(event.target.value) })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="quota">Default quota (GB)</Label>
            <Input
              id="quota"
              type="number"
              min={0}
              max={10000}
              value={form.defaultQuotaGb}
              onChange={(event) => setForm({ ...form, defaultQuotaGb: Number(event.target.value) })}
            />
          </div>
          <p className="text-xs text-muted-foreground sm:col-span-2">
            Default quota applies to new accounts. Existing users keep their assigned quota.
          </p>
        </CardContent>
      </Card>

      <Card className="flex flex-col justify-between">
        <CardHeader>
          <CardTitle>Save</CardTitle>
          <CardDescription>Changes are logged in the admin audit trail.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button type="submit" disabled={saving} className="w-full sm:w-auto">
            {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
            Save platform settings
          </Button>
        </CardContent>
      </Card>
    </form>
  );
}
