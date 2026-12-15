import { cookies } from "next/headers";
import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { firebaseWebConfig } from "@/lib/firebase/config";

export const SESSION_COOKIE = "ts_session";

export const DEFAULT_PLATFORM_SETTINGS = {
  id: "global",
  site_name: "TeleStore Cloud",
  logo_url: null,
  support_email: null,
  registration_enabled: true,
  maintenance_mode: false,
  max_upload_bytes: 2147483648,
  max_parts_per_file: 512,
  api_rate_limit_per_minute: 60,
  default_storage_quota_bytes: 5368709120,
};

type ServiceAccount = { projectId: string; clientEmail: string; privateKey: string };

function parseServiceAccount(): ServiceAccount | null {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT?.trim();
  if (raw) {
    try {
      const json = raw.startsWith("{") ? JSON.parse(raw) : JSON.parse(Buffer.from(raw, "base64").toString("utf8"));
      const account = {
        projectId: String(json.project_id || json.projectId || ""),
        clientEmail: String(json.client_email || json.clientEmail || ""),
        privateKey: String(json.private_key || json.privateKey || "").replace(/\\n/g, "\n"),
      };
      if (account.projectId && account.clientEmail && account.privateKey) return account;
    } catch {
      /* fall through to the split variables */
    }
  }

  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if (projectId && clientEmail && privateKey) return { projectId, clientEmail, privateKey };
  return null;
}

export function getAdminApp(): App {
  const existing = getApps().find((app) => app.name === "telestore-admin");
  if (existing) return existing;

  const account = parseServiceAccount();
  if (!account) {
    throw new Error(
      "Firebase Admin credentials are missing. Set FIREBASE_SERVICE_ACCOUNT (service account JSON) or FIREBASE_PROJECT_ID plus FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY.",
    );
  }

  return initializeApp(
    {
      credential: cert({
        projectId: account.projectId || firebaseWebConfig.projectId,
        clientEmail: account.clientEmail,
        privateKey: account.privateKey,
      }),
      projectId: account.projectId || firebaseWebConfig.projectId,
    },
    "telestore-admin",
  );
}

let firestore: Firestore | null = null;

export function getDb(): Firestore {
  if (!firestore) {
    firestore = getFirestore(getAdminApp());
    try {
      firestore.settings({ ignoreUndefinedProperties: true });
    } catch {
      /* settings can only be applied once per instance */
    }
  }
  return firestore;
}

export function getAdminAuth() {
  return getAuth(getAdminApp());
}

export type SessionUser = {
  id: string;
  email: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  user_metadata: Record<string, any>;
};

export async function getSessionUser(): Promise<SessionUser | null> {
  let token: string | undefined;
  try {
    token = cookies().get(SESSION_COOKIE)?.value;
  } catch {
    return null;
  }
  if (!token) return null;

  try {
    const decoded = await getAdminAuth().verifySessionCookie(token, true);
    return {
      id: decoded.uid,
      email: decoded.email ?? "",
      user_metadata: { full_name: decoded.name ?? null, avatar_url: decoded.picture ?? null },
    };
  } catch {
    return null;
  }
}

export async function clearSessionCookie() {
  try {
    cookies().delete(SESSION_COOKIE);
  } catch {
    /* not writable outside route handlers and server actions */
  }
}

/**
 * Creates the Firestore documents a new account needs. The first account on a
 * fresh platform becomes the super admin (there is no service-account bootstrap).
 */
export async function ensureProfile(decoded: {
  uid: string;
  email?: string;
  name?: string;
  picture?: string;
  user_metadata?: Record<string, unknown>;
}) {
  const db = getDb();
  const profileRef = db.collection("profiles").doc(decoded.uid);
  const profileSnap = await profileRef.get();
  if (profileSnap.exists) return;

  const settingsRef = db.collection("platform_settings").doc("global");
  const settingsSnap = await settingsRef.get();
  if (!settingsSnap.exists) {
    await settingsRef.set({ ...DEFAULT_PLATFORM_SETTINGS, created_at: new Date().toISOString() }, { merge: true });
  }
  const settings = { ...DEFAULT_PLATFORM_SETTINGS, ...(settingsSnap.data() ?? {}) };

  const existingUsers = await db.collection("profiles").limit(1).get();
  const now = new Date().toISOString();
  const meta = (decoded.user_metadata ?? {}) as Record<string, unknown>;
  const fullName =
    decoded.name ||
    (typeof meta.full_name === "string" ? meta.full_name : null) ||
    decoded.email?.split("@")[0] ||
    "User";

  await profileRef.set(
    {
      id: decoded.uid,
      email: decoded.email ?? "",
      full_name: fullName,
      avatar_url: decoded.picture ?? null,
      role: existingUsers.empty ? "admin" : "user",
      status: "active",
      storage_quota_bytes: Number(settings.default_storage_quota_bytes ?? 5368709120),
      created_at: now,
      updated_at: now,
    },
    { merge: true },
  );
}

async function deleteWhere(collection: string, field: string, value: unknown) {
  const db = getDb();
  let removed = 0;
  for (let pass = 0; pass < 20; pass += 1) {
    const snapshot = await db.collection(collection).where(field, "==", value).limit(400).get();
    if (snapshot.empty) break;
    const batch = db.batch();
    snapshot.docs.forEach((doc) => batch.delete(doc.ref));
    await batch.commit();
    removed += snapshot.size;
    if (snapshot.size < 400) break;
  }
  return removed;
}

/** Deletes every Firestore document owned by an account (cascade). */
export async function purgeUserData(uid: string) {
  const db = getDb();

  const files = await db.collection("files").where("user_id", "==", uid).limit(2000).get();
  for (const file of files.docs) {
    await deleteWhere("file_parts", "file_id", file.id);
    await deleteWhere("shared_links", "file_id", file.id);
  }

  const keys = await db.collection("api_keys").where("user_id", "==", uid).limit(2000).get();
  for (const key of keys.docs) {
    await deleteWhere("api_key_secrets", "api_key_id", key.id);
  }

  // Recruitment documents: delete the staged chunks, the record and the
  // Telestore file index (the file itself is owned by the storage project).
  const recruitmentDocs = await db.collection("recruitment_documents").where("applicant_id", "==", uid).limit(2000).get();
  for (const doc of recruitmentDocs.docs) {
    const fileId = String((doc.data() as Record<string, unknown>).file_id ?? "");
    if (!fileId) continue;
    await deleteWhere("file_parts", "file_id", fileId);
    await db.collection("files").doc(fileId).delete().catch(() => undefined);
  }
  await deleteWhere("recruitment_upload_chunks", "applicant_id", uid);
  await deleteWhere("recruitment_uploads", "applicant_id", uid);
  await deleteWhere("recruitment_documents", "applicant_id", uid);

  const connections = await db.collection("telegram_connections").where("user_id", "==", uid).limit(500).get();
  for (const connection of connections.docs) {
    await deleteWhere("telegram_secrets", "connection_id", connection.id);
  }

  for (const collection of [
    "files",
    "folders",
    "storage_projects",
    "telegram_connections",
    "api_keys",
    "api_logs",
    "shared_links",
  ]) {
    await deleteWhere(collection, "user_id", uid);
  }

  await db.collection("user_settings").doc(uid).delete().catch(() => undefined);
  await db.collection("profiles").doc(uid).delete().catch(() => undefined);
}
