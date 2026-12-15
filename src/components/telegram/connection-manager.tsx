"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, RefreshCw, Send, ShieldCheck, Trash2, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Separator } from "@/components/ui/misc";
import { formatDate } from "@/lib/utils";
import type { TelegramConnection } from "@/lib/types";

export function ConnectionManager({ connections }: { connections: TelegramConnection[] }) {
  const router = useRouter();
  const [form, setForm] = React.useState({ label: "", botToken: "", channelId: "" });
  const [saving, setSaving] = React.useState(false);
  const [busyId, setBusyId] = React.useState<string | null>(null);

  async function connect(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      const response = await fetch("/api/telegram/connect", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(form),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Could not connect");
      toast.success("Telegram storage connected");
      setForm({ label: "", botToken: "", channelId: "" });
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not connect");
    } finally {
      setSaving(false);
    }
  }

  async function verify(id: string) {
    setBusyId(id);
    try {
      const response = await fetch(`/api/telegram/connections/${id}`, { method: "POST" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Verification failed");
      toast.success(`Verified @${payload.bot} → ${payload.channel}`);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Verification failed");
    } finally {
      setBusyId(null);
    }
  }

  async function remove(id: string) {
    setBusyId(id);
    try {
      const response = await fetch(`/api/telegram/connections/${id}`, { method: "DELETE" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Could not delete");
      toast.success("Connection removed");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not delete");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="space-y-4">
        {connections.length === 0 ? (
          <div className="surface p-6">
            <span className="grid size-11 place-items-center rounded-xl bg-primary/10 text-primary">
              <Send className="size-5" />
            </span>
            <h3 className="mt-4 font-semibold">No Telegram storage connected</h3>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Create a bot with @BotFather, add it to a private channel as admin, then paste the token and channel
              ID in the form.
            </p>
          </div>
        ) : (
          connections.map((connection) => (
            <div key={connection.id} className="surface p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="truncate font-semibold">{connection.label}</p>
                    {connection.status === "active" ? (
                      <Badge variant="success"><CheckCircle2 className="size-3" /> Active</Badge>
                    ) : (
                      <Badge variant="destructive"><TriangleAlert className="size-3" /> {connection.status}</Badge>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    @{connection.bot_username ?? "bot"} · {connection.channel_title ?? connection.channel_id}
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-muted-foreground">channel: {connection.channel_id}</p>
                </div>

                <div className="flex items-center gap-1">
                  <Button variant="outline" size="sm" onClick={() => verify(connection.id)} disabled={busyId === connection.id}>
                    {busyId === connection.id ? <Loader2 className="size-3.5 animate-spin" /> : <RefreshCw className="size-3.5" />}
                    Verify
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Remove connection"
                    onClick={() => remove(connection.id)}
                    disabled={busyId === connection.id}
                  >
                    <Trash2 className="size-4 text-destructive" />
                  </Button>
                </div>
              </div>

              <Separator className="my-4" />
              <dl className="grid gap-3 text-xs sm:grid-cols-3">
                <div>
                  <dt className="text-muted-foreground">Created</dt>
                  <dd className="mt-0.5 font-medium">{formatDate(connection.created_at)}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Last checked</dt>
                  <dd className="mt-0.5 font-medium">{connection.last_checked_at ? formatDate(connection.last_checked_at) : "—"}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Token</dt>
                  <dd className="mt-0.5 font-medium">AES-256-GCM encrypted</dd>
                </div>
              </dl>

              {connection.last_error ? (
                <p className="mt-3 rounded-lg border border-destructive/20 bg-destructive/5 p-2.5 text-xs text-destructive">
                  {connection.last_error}
                </p>
              ) : null}
            </div>
          ))
        )}
      </div>

      <form onSubmit={connect} className="surface h-fit space-y-4 p-5">
        <div>
          <p className="font-semibold">Connect storage</p>
          <p className="text-sm text-muted-foreground">One bot per channel. Credentials are verified before saving.</p>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="label">Connection name</Label>
          <Input
            id="label"
            value={form.label}
            onChange={(event) => setForm({ ...form, label: event.target.value })}
            placeholder="Personal vault"
            required
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="token">Bot token</Label>
          <Input
            id="token"
            value={form.botToken}
            onChange={(event) => setForm({ ...form, botToken: event.target.value })}
            placeholder="123456789:AA…"
            autoComplete="off"
            spellCheck={false}
            required
          />
          <p className="text-[11px] text-muted-foreground">From @BotFather → /newbot. Encrypted at rest.</p>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="channel">Channel ID</Label>
          <Input
            id="channel"
            value={form.channelId}
            onChange={(event) => setForm({ ...form, channelId: event.target.value })}
            placeholder="-1001234567890 or @mychannel"
            required
          />
        </div>

        <Button type="submit" className="w-full" disabled={saving}>
          {saving ? <Loader2 className="size-4 animate-spin" /> : <ShieldCheck className="size-4" />}
          Verify & connect
        </Button>

        <ol className="space-y-1.5 rounded-lg bg-muted/50 p-3 text-[11px] leading-relaxed text-muted-foreground">
          <li>1. Create a bot with @BotFather and copy its token.</li>
          <li>2. Create a private channel and add the bot as administrator.</li>
          <li>3. Forward any channel post to @GetYourIdBot — it replies with the -100… channel ID.</li>
          <li>4. Paste both values here — we call getMe and getChat.</li>
        </ol>
        <p className="text-[11px] text-muted-foreground">
          Full walkthrough: <a href="/guide" className="text-primary underline-offset-4 hover:underline">/guide</a>
        </p>
      </form>
    </div>
  );
}
