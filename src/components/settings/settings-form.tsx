"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Loader2, LogOut, MonitorSmartphone, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { createClient } from "@/lib/db/client";
import { useTheme } from "@/components/theme";

export function PreferencesCard({
  initial,
  projects,
}: {
  initial: { theme: "light" | "dark" | "system"; defaultProjectId: string | null; emailNotifications: boolean };
  projects: { id: string; name: string }[];
}) {
  const router = useRouter();
  const { theme, toggle } = useTheme();
  const [form, setForm] = React.useState({
    theme: initial.theme,
    defaultProjectId: initial.defaultProjectId ?? "none",
    emailNotifications: initial.emailNotifications,
  });
  const [saving, setSaving] = React.useState(false);

  async function save() {
    setSaving(true);
    try {
      const response = await fetch("/api/account", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          theme: form.theme,
          emailNotifications: form.emailNotifications,
          defaultProjectId: form.defaultProjectId === "none" ? null : form.defaultProjectId,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Save failed");

      if (form.theme !== theme && form.theme !== "system") toggle();
      toast.success("Preferences saved");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Preferences</CardTitle>
        <CardDescription>Appearance and default upload destination.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-1.5">
          <Label>Theme</Label>
          <Select
            value={form.theme}
            onValueChange={(value) => setForm({ ...form, theme: value as typeof form.theme })}
          >
            <SelectTrigger className="w-full sm:w-[220px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="light">Light</SelectItem>
              <SelectItem value="dark">Dark</SelectItem>
              <SelectItem value="system">Follow device</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label>Default storage project</Label>
          <Select
            value={form.defaultProjectId}
            onValueChange={(value) => setForm({ ...form, defaultProjectId: value })}
          >
            <SelectTrigger className="w-full sm:w-[280px]">
              <SelectValue placeholder="First project" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">First available</SelectItem>
              {projects.map((project) => (
                <SelectItem key={project.id} value={project.id}>{project.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center justify-between rounded-lg border border-border p-3">
          <div>
            <p className="text-sm font-medium">Email notifications</p>
            <p className="text-xs text-muted-foreground">Failed uploads and connection errors.</p>
          </div>
          <Switch
            checked={form.emailNotifications}
            onCheckedChange={(checked) => setForm({ ...form, emailNotifications: checked })}
          />
        </div>

        <Button onClick={save} disabled={saving}>
          {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
          Save preferences
        </Button>
      </CardContent>
    </Card>
  );
}

export function SecurityCard({ email }: { email: string }) {
  const [password, setPassword] = React.useState("");
  const [confirm, setConfirm] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [signingOut, setSigningOut] = React.useState(false);
  const router = useRouter();

  async function changePassword(event: React.FormEvent) {
    event.preventDefault();
    if (password.length < 8) return toast.error("Password must be at least 8 characters.");
    if (password !== confirm) return toast.error("Passwords do not match.");

    setSaving(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw new Error(error.message);
      toast.success("Password updated");
      setPassword("");
      setConfirm("");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update password");
    } finally {
      setSaving(false);
    }
  }

  async function signOutEverywhere() {
    setSigningOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut({ scope: "global" });
      router.push("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Security</CardTitle>
        <CardDescription>Password and active sessions for {email}.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <form onSubmit={changePassword} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="new-password">New password</Label>
              <Input
                id="new-password"
                type="password"
                minLength={8}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="At least 8 characters"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="confirm-password">Confirm</Label>
              <Input
                id="confirm-password"
                type="password"
                value={confirm}
                onChange={(event) => setConfirm(event.target.value)}
                placeholder="Repeat password"
              />
            </div>
          </div>
          <Button type="submit" variant="outline" disabled={saving || !password}>
            {saving ? <Loader2 className="size-4 animate-spin" /> : <KeyRound className="size-4" />}
            Update password
          </Button>
        </form>

        <div className="flex flex-col gap-3 rounded-lg border border-border p-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <MonitorSmartphone className="mt-0.5 size-4 text-muted-foreground" />
            <div>
              <p className="text-sm font-medium">Sign out everywhere</p>
              <p className="text-xs text-muted-foreground">Revokes every refresh token for this account.</p>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={signOutEverywhere} disabled={signingOut}>
            {signingOut ? <Loader2 className="size-3.5 animate-spin" /> : <LogOut className="size-3.5" />}
            Sign out all
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
