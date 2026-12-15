import type { Firestore } from "firebase-admin/firestore";
import { getDb } from "@/lib/firebase/admin";

export type RpcResult = { data: any; error: { message: string } | null };

/** Upper bound for the in-memory aggregations below. */
const MAX_ROWS = 5000;

function ms(value: any): number {
  if (!value) return 0;
  if (typeof value === "string") return Date.parse(value) || 0;
  if (value instanceof Date) return value.getTime();
  if (typeof value?.toDate === "function") return value.toDate().getTime();
  if (typeof value?.seconds === "number") return value.seconds * 1000;
  return 0;
}

function dayKey(value: any): string {
  const time = ms(value);
  if (!time) return "";
  return new Date(time).toISOString().slice(0, 10);
}

async function rowsWhere(db: Firestore, collection: string, field: string, value: string) {
  const snapshot = await db.collection(collection).where(field, "==", value).limit(MAX_ROWS).get();
  return snapshot.docs.map((doc) => doc.data() as Record<string, any>);
}

async function rowsAll(db: Firestore, collection: string) {
  const snapshot = await db.collection(collection).limit(MAX_ROWS).get();
  return snapshot.docs.map((doc) => doc.data() as Record<string, any>);
}

function series(days: number) {
  const span = Math.max(1, Number.isFinite(days) ? Math.trunc(days) : 14);
  const today = new Date();
  const days_list: string[] = [];
  for (let index = span - 1; index >= 0; index -= 1) {
    const date = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
    date.setUTCDate(date.getUTCDate() - index);
    days_list.push(date.toISOString().slice(0, 10));
  }
  return days_list;
}

async function dashboardStats(userId: string) {
  const db = getDb();
  const [files, logs, projects, connections, keys, links, profileSnap, settingsSnap] = await Promise.all([
    rowsWhere(db, "files", "user_id", userId),
    rowsWhere(db, "api_logs", "user_id", userId),
    rowsWhere(db, "storage_projects", "user_id", userId),
    rowsWhere(db, "telegram_connections", "user_id", userId),
    rowsWhere(db, "api_keys", "user_id", userId),
    rowsWhere(db, "shared_links", "user_id", userId),
    db.collection("profiles").doc(userId).get(),
    db.collection("platform_settings").doc("global").get(),
  ]);

  const ready = files.filter((file) => file.status === "ready");
  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;
  const profile = (profileSnap.data() ?? {}) as Record<string, any>;
  const settings = (settingsSnap.data() ?? {}) as Record<string, any>;

  return {
    total_files: ready.length,
    total_bytes: ready.reduce((total, file) => total + Number(file.size_bytes ?? 0), 0),
    api_requests_30d: logs.filter((row) => ms(row.created_at) > now - 30 * day).length,
    api_requests_24h: logs.filter((row) => ms(row.created_at) > now - day).length,
    projects: projects.length,
    connections: connections.filter((row) => row.status === "active").length,
    active_keys: keys.filter((row) => row.status === "active").length,
    shared_links: links.length,
    quota_bytes: Number(profile.storage_quota_bytes ?? settings.default_storage_quota_bytes ?? 5368709120),
  };
}

async function userActivitySeries(userId: string, days: number) {
  const db = getDb();
  const [files, logs] = await Promise.all([
    rowsWhere(db, "files", "user_id", userId),
    rowsWhere(db, "api_logs", "user_id", userId),
  ]);
  const uploads = new Map<string, { count: number; bytes: number }>();
  for (const file of files) {
    const key = dayKey(file.created_at);
    if (!key) continue;
    const current = uploads.get(key) ?? { count: 0, bytes: 0 };
    current.count += 1;
    current.bytes += Number(file.size_bytes ?? 0);
    uploads.set(key, current);
  }
  const calls = new Map<string, number>();
  for (const log of logs) {
    const key = dayKey(log.created_at);
    if (!key) continue;
    calls.set(key, (calls.get(key) ?? 0) + 1);
  }

  return series(days).map((day) => ({
    day,
    uploads: uploads.get(day)?.count ?? 0,
    bytes: uploads.get(day)?.bytes ?? 0,
    api_calls: calls.get(day) ?? 0,
  }));
}

async function adminStats(userId: string) {
  const db = getDb();
  const [profiles, files, connections, keys, logs] = await Promise.all([
    rowsAll(db, "profiles"),
    rowsAll(db, "files"),
    rowsAll(db, "telegram_connections"),
    rowsAll(db, "api_keys"),
    rowsAll(db, "api_logs"),
  ]);

  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;

  return {
    users: profiles.length,
    active_users: profiles.filter((row) => row.status === "active").length,
    suspended_users: profiles.filter((row) => row.status === "suspended").length,
    admins: profiles.filter((row) => row.role === "admin").length,
    files: files.filter((row) => row.status === "ready").length,
    bytes: files
      .filter((row) => row.status === "ready")
      .reduce((total, row) => total + Number(row.size_bytes ?? 0), 0),
    connections: connections.length,
    failed_files: files.filter((row) => row.status === "failed").length,
    api_keys: keys.filter((row) => row.status === "active").length,
    api_requests_30d: logs.filter((row) => ms(row.created_at) > now - 30 * day).length,
    api_requests_24h: logs.filter((row) => ms(row.created_at) > now - day).length,
    checked_by: userId,
  };
}

async function adminActivitySeries(days: number) {
  const db = getDb();
  const [files, logs] = await Promise.all([rowsAll(db, "files"), rowsAll(db, "api_logs")]);
  const uploads = new Map<string, number>();
  const calls = new Map<string, number>();
  for (const file of files) {
    const key = dayKey(file.created_at);
    if (key) uploads.set(key, (uploads.get(key) ?? 0) + 1);
  }
  for (const log of logs) {
    const key = dayKey(log.created_at);
    if (key) calls.set(key, (calls.get(key) ?? 0) + 1);
  }
  return series(days).map((day) => ({
    day,
    uploads: uploads.get(day) ?? 0,
    api_calls: calls.get(day) ?? 0,
  }));
}

/**
 * Replaces the Postgres RPCs used by the app. Aggregations run in the server
 * process, which keeps Firestore free of composite-index requirements.
 */
export async function runRpc(
  name: string,
  args: Record<string, any> = {},
  context: { userId?: string; isAdmin?: boolean } = {},
): Promise<RpcResult> {
  const userId = context.userId;
  // bump_api_rate runs from API-key authentication, where there is no browser
  // session; every other function is scoped to a signed-in user.
  if (!userId && name !== "bump_api_rate") {
    return { data: null, error: { message: "Not signed in." } };
  }

  try {
    switch (name) {
      case "dashboard_stats":
        return { data: await dashboardStats(userId), error: null };
      case "user_activity_series":
        return { data: await userActivitySeries(userId, Number(args.days ?? 14)), error: null };
      case "admin_stats":
        if (!context.isAdmin) return { data: null, error: { message: "Admin access required." } };
        return { data: await adminStats(userId), error: null };
      case "admin_activity_series":
        if (!context.isAdmin) return { data: null, error: { message: "Admin access required." } };
        return { data: await adminActivitySeries(Number(args.days ?? 14)), error: null };
      case "bump_api_rate": {
        const db = getDb();
        const keyId = String(args.p_key ?? "");
        if (!keyId) return { data: false, error: { message: "Missing API key id." } };
        const limit = Math.max(Number(args.p_limit ?? 60), 1);
        const ref = db.collection("api_rate_buckets").doc(keyId);
        const bucket = new Date().toISOString().slice(0, 16);
        const allowed = await db.runTransaction(async (transaction) => {
          const snapshot = await transaction.get(ref);
          const current = (snapshot.data() ?? {}) as Record<string, any>;
          const count = current.bucket === bucket ? Number(current.count ?? 0) + 1 : 1;
          transaction.set(
            ref,
            { api_key_id: keyId, bucket, count, updated_at: new Date().toISOString() },
            { merge: true },
          );
          return count <= limit;
        });
        return { data: allowed, error: null };
      }
      default:
        return { data: null, error: { message: `Unknown database function: ${name}` } };
    }
  } catch (error) {
    return { data: null, error: { message: error instanceof Error ? error.message : "Database error" } };
  }
}
