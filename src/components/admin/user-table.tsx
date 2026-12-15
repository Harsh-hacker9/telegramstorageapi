"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Ban, Loader2, MoreHorizontal, ShieldCheck, Trash2, UserCheck, Gauge } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input, Label } from "@/components/ui/input";
import { deleteUser, setUserQuota, setUserRole, setUserStatus } from "@/actions/admin";
import { formatBytes, formatDate, initials } from "@/lib/utils";
import type { Profile } from "@/lib/types";

type Row = Profile & { files: number; keys: number };

export function UserTable({ users, currentUserId }: { users: Row[]; currentUserId: string }) {
  const router = useRouter();
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [quotaUser, setQuotaUser] = React.useState<Row | null>(null);
  const [quotaMb, setQuotaMb] = React.useState("5120");
  const [deleteTarget, setDeleteTarget] = React.useState<Row | null>(null);
  const [confirmText, setConfirmText] = React.useState("");

  async function run(id: string, action: () => Promise<{ ok: boolean; error?: string }>, success: string) {
    setBusyId(id);
    try {
      const result = await action();
      if (!result.ok) throw new Error(result.error || "Action failed");
      toast.success(success);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Action failed");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/40 text-left text-[11px] uppercase tracking-wider text-muted-foreground">
              <th className="px-4 py-2.5 font-semibold">User</th>
              <th className="px-4 py-2.5 font-semibold">Role</th>
              <th className="px-4 py-2.5 font-semibold">Status</th>
              <th className="px-4 py-2.5 font-semibold">Storage</th>
              <th className="hidden px-4 py-2.5 font-semibold lg:table-cell">Joined</th>
              <th className="px-4 py-2.5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {users.map((user) => (
              <tr key={user.id} className="hover:bg-muted/30">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <Avatar className="size-8">
                      {user.avatar_url ? <AvatarImage src={user.avatar_url} alt="" /> : null}
                      <AvatarFallback>{initials(user.full_name || user.email)}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <p className="truncate font-medium">
                        {user.full_name || "Unnamed"}
                        {user.id === currentUserId ? <span className="ml-1.5 text-[10px] text-muted-foreground">(you)</span> : null}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <Badge variant={user.role === "admin" ? "default" : "secondary"}>{user.role}</Badge>
                </td>
                <td className="px-4 py-3">
                  <Badge variant={user.status === "active" ? "success" : "destructive"}>{user.status}</Badge>
                </td>
                <td className="px-4 py-3 text-xs text-muted-foreground">
                  {user.files} files · {user.keys} keys
                  <br />
                  {formatBytes(user.storage_quota_bytes ?? 0)} quota
                </td>
                <td className="hidden px-4 py-3 text-xs text-muted-foreground lg:table-cell">
                  {formatDate(user.created_at)}
                </td>
                <td className="px-4 py-3 text-right">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" aria-label="User actions" disabled={busyId === user.id}>
                        {busyId === user.id ? <Loader2 className="size-4 animate-spin" /> : <MoreHorizontal className="size-4" />}
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      {user.status === "active" ? (
                        <DropdownMenuItem
                          destructive
                          disabled={user.id === currentUserId}
                          onSelect={() =>
                            run(user.id, () => setUserStatus(user.id, "suspended"), "User suspended")
                          }
                        >
                          <Ban className="size-4" /> Block user
                        </DropdownMenuItem>
                      ) : (
                        <DropdownMenuItem
                          onSelect={() => run(user.id, () => setUserStatus(user.id, "active"), "User reactivated")}
                        >
                          <UserCheck className="size-4" /> Unblock user
                        </DropdownMenuItem>
                      )}

                      <DropdownMenuItem
                        disabled={user.id === currentUserId}
                        onSelect={() =>
                          run(
                            user.id,
                            () => setUserRole(user.id, user.role === "admin" ? "user" : "admin"),
                            "Role updated",
                          )
                        }
                      >
                        <ShieldCheck className="size-4" />
                        {user.role === "admin" ? "Remove admin" : "Make admin"}
                      </DropdownMenuItem>

                      <DropdownMenuItem
                        onSelect={() => {
                          setQuotaUser(user);
                          setQuotaMb(String(Math.round(Number(user.storage_quota_bytes ?? 0) / 1024 / 1024)));
                        }}
                      >
                        <Gauge className="size-4" /> Set quota
                      </DropdownMenuItem>

                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        destructive
                        disabled={user.id === currentUserId}
                        onSelect={() => {
                          setDeleteTarget(user);
                          setConfirmText("");
                        }}
                      >
                        <Trash2 className="size-4" /> Delete user
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Dialog open={!!quotaUser} onOpenChange={(open) => !open && setQuotaUser(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Storage quota</DialogTitle>
            <DialogDescription>{quotaUser?.email} · enter a quota in megabytes.</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="quota">Quota (MB)</Label>
            <Input
              id="quota"
              type="number"
              min={0}
              value={quotaMb}
              onChange={(event) => setQuotaMb(event.target.value)}
            />
            <p className="text-xs text-muted-foreground">0 means no quota (platform limits still apply).</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setQuotaUser(null)}>Cancel</Button>
            <Button
              disabled={busyId === quotaUser?.id}
              onClick={() => {
                if (!quotaUser) return;
                const value = Number(quotaMb);
                run(quotaUser.id, () => setUserQuota(quotaUser.id, value), "Quota updated").then(() =>
                  setQuotaUser(null),
                );
              }}
            >
              Save quota
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this user?</DialogTitle>
            <DialogDescription>
              The account, profile, projects, keys and file metadata are removed. Files in their Telegram channel
              are not deleted automatically.
            </DialogDescription>
          </DialogHeader>
          <p className="rounded-lg bg-muted/50 px-3 py-2 text-sm">{deleteTarget?.email}</p>
          <Input
            value={confirmText}
            onChange={(event) => setConfirmText(event.target.value)}
            placeholder='Type "DELETE" to confirm'
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button
              variant="destructive"
              disabled={confirmText.toUpperCase() !== "DELETE" || busyId === deleteTarget?.id}
              onClick={() => {
                if (!deleteTarget) return;
                run(deleteTarget.id, () => deleteUser(deleteTarget.id), "User deleted").then(() =>
                  setDeleteTarget(null),
                );
              }}
            >
              Delete permanently
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
