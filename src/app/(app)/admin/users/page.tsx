import { Search, Users } from "lucide-react";
import { UserTable } from "@/components/admin/user-table";
import { Input } from "@/components/ui/input";
import { requireAdmin, getAdminUsers } from "@/lib/data";
import { createClient } from "@/lib/db/server";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage({ searchParams }: { searchParams: { q?: string } }) {
  const { profile } = await requireAdmin();
  const search = searchParams.q?.trim();
  const users = await getAdminUsers(search);

  const supabase = createClient();
  const [{ data: files }, { data: keys }] = await Promise.all([
    supabase.from("files").select("user_id").limit(2000),
    supabase.from("api_keys").select("user_id").limit(2000),
  ]);

  const fileRows = (files ?? []) as any[];
  const keyRows = (keys ?? []) as any[];

  const fileCounts: Record<string, number> = {};
  for (const row of fileRows) fileCounts[row.user_id] = (fileCounts[row.user_id] ?? 0) + 1;

  const keyCounts: Record<string, number> = {};
  for (const row of keyRows) keyCounts[row.user_id] = (keyCounts[row.user_id] ?? 0) + 1;

  const rows = users.map((user) => ({
    ...user,
    files: fileCounts[user.id] ?? 0,
    keys: keyCounts[user.id] ?? 0,
  }));

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <Users className="size-4 text-primary" /> Users
          </h2>
          <p className="text-sm text-muted-foreground">
            {rows.length} account{rows.length === 1 ? "" : "s"} shown · blocking revokes active sessions
          </p>
        </div>

        <form className="relative w-full sm:w-72" action="/admin/users" method="get">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input name="q" defaultValue={search ?? ""} placeholder="Search email or name…" className="pl-9" />
        </form>
      </div>

      <UserTable users={rows} currentUserId={profile.id} />
    </div>
  );
}
