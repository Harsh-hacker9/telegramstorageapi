import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { AdminNav } from "@/components/admin/admin-nav";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { requireAdmin } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await requireAdmin();

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary">
            <ShieldCheck className="size-3.5" /> Super admin
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">Platform administration</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Signed in as {profile.email}. Every action is written to the audit log.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="default">{profile.role}</Badge>
          <Button asChild variant="outline" size="sm">
            <Link href="/dashboard">Back to dashboard</Link>
          </Button>
        </div>
      </div>

      <AdminNav />
      {children}
    </div>
  );
}
