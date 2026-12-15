import { randomUUID } from "node:crypto";
import type { Firestore } from "firebase-admin/firestore";

export type DbError = { message: string; code?: string } | null;
export type DbResult = { data: any; error: DbError; count?: number | null };

type Filter = { col: string; op: "eq" | "ilike" | "or"; value: any };
type Order = { col: string; ascending: boolean };
type Relation = { key: string; table: string; column: string; columns: string };

/** Collections whose document id is derived from a field instead of a random uuid. */
const PRIMARY_KEYS: Record<string, string[]> = {
  profiles: ["id"],
  user_settings: ["user_id"],
  // keyed by hash so API-key authentication is a single document read
  api_key_secrets: ["key_hash"],
  telegram_secrets: ["connection_id"],
  platform_settings: ["id"],
  file_parts: [],
};

const TIMESTAMPS: Record<string, { created: boolean; updated: boolean }> = {
  profiles: { created: true, updated: true },
  user_settings: { created: true, updated: true },
  telegram_connections: { created: true, updated: true },
  storage_projects: { created: true, updated: true },
  folders: { created: true, updated: true },
  files: { created: true, updated: true },
  file_parts: { created: false, updated: false },
  api_keys: { created: true, updated: false },
  api_key_secrets: { created: false, updated: false },
  telegram_secrets: { created: false, updated: false },
  api_logs: { created: true, updated: false },
  shared_links: { created: true, updated: false },
  admin_logs: { created: true, updated: false },
  platform_settings: { created: true, updated: true },
};

const DEFAULTS: Record<string, () => Record<string, any>> = {
  profiles: () => ({
    full_name: null,
    avatar_url: null,
    role: "user",
    status: "active",
    storage_quota_bytes: 5 * 1024 ** 3,
  }),
  telegram_connections: () => ({
    bot_username: null,
    bot_id: null,
    channel_title: null,
    status: "active",
    last_checked_at: null,
    last_error: null,
  }),
  storage_projects: () => ({ description: null, is_active: true, connection_id: null }),
  folders: () => ({ parent_id: null }),
  files: () => ({ folder_id: null, status: "ready", download_count: 0, parts_count: 1 }),
  api_keys: () => ({
    status: "active",
    scopes: [],
    rate_limit_per_minute: null,
    request_count: 0,
    last_used_at: null,
    revoked_at: null,
  }),
  shared_links: () => ({ max_downloads: null, download_count: 0 }),
  user_settings: () => ({ theme: "light", email_notifications: true, default_project_id: null }),
  platform_settings: () => ({}),
};

/** Safety valve: every query is bounded so a missing filter cannot stream a whole collection. */
const MAX_SCAN = 5000;

function clean(value: any): any {
  if (value === undefined) return null;
  if (Array.isArray(value)) return value.map(clean);
  if (value && typeof value === "object" && !(value instanceof Date)) {
    const out: Record<string, any> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (entry === undefined) continue;
      out[key] = clean(entry);
    }
    return out;
  }
  return value;
}

function withDefaults(table: string, payload: any) {
  const now = new Date().toISOString();
  const stamps = TIMESTAMPS[table] ?? { created: false, updated: false };
  const row: Record<string, any> = { ...(DEFAULTS[table]?.() ?? {}) };
  for (const [key, value] of Object.entries(payload ?? {})) {
    if (value !== undefined) row[key] = value;
  }
  if (stamps.created && !row.created_at) row.created_at = now;
  if (stamps.updated && !row.updated_at) row.updated_at = now;
  return clean(row);
}

function docIdFor(table: string, row: any): string {
  if (table === "file_parts" && row.file_id !== undefined && row.part_index !== undefined) {
    return `${row.file_id}_${row.part_index}`;
  }
  const primary = PRIMARY_KEYS[table];
  if (primary && primary.length === 1) {
    const value = row[primary[0]];
    if (value !== undefined && value !== null && value !== "") return String(value);
  }
  if (row.id !== undefined && row.id !== null && row.id !== "") return String(row.id);
  return randomUUID();
}

function matches(row: any, filter: Filter): boolean {
  if (filter.op === "or") {
    return (filter.value as Filter[]).some((entry) => matches(row, entry));
  }
  const current = row?.[filter.col];
  if (filter.op === "ilike") {
    const needle = String(filter.value).replace(/%/g, "").toLowerCase();
    return String(current ?? "").toLowerCase().includes(needle);
  }
  if (filter.value === null) return current === null || current === undefined;
  if (typeof current === "number") return current === Number(filter.value);
  return current === filter.value;
}

function parseRelations(columns: string): Relation[] {
  if (!columns.includes("!")) return [];
  const relations: Relation[] = [];
  const pattern = /([a-z_]+)![A-Za-z0-9_]*?([a-z_]+)_fkey\(([^)]*)\)/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(columns))) {
    relations.push({
      key: match[1],
      table: match[1],
      column: match[2],
      columns: match[3]?.trim() || "*",
    });
  }
  return relations;
}

function compareRows(a: any, b: any, orders: Order[]) {
  for (const order of orders) {
    const left = a?.[order.col];
    const right = b?.[order.col];
    if (left === right) continue;
    if (left === null || left === undefined) return 1;
    if (right === null || right === undefined) return -1;
    const result = left < right ? -1 : left > right ? 1 : 0;
    if (result !== 0) return order.ascending ? result : -result;
  }
  return 0;
}

/**
 * A small, Firestore-backed implementation of the query surface this app uses.
 * Filters and sorting beyond the chosen index-friendly seed filter run in
 * memory, which keeps the project free of composite index requirements.
 */
export class Query {
  private filters: Filter[] = [];
  private orders: Order[] = [];
  private max: number | null = null;
  private wantsCount = false;
  private head = false;
  private singleMode: "one" | "maybe" | null = null;
  private mode: "select" | "insert" | "update" | "upsert" | "delete" = "select";
  private payload: any = null;
  private selected = "*";

  constructor(private db: Firestore, private table: string) {}

  select(columns = "*", options?: { count?: "exact" | "planned" | "estimated"; head?: boolean }) {
    this.selected = columns;
    if (options?.count) this.wantsCount = true;
    if (options?.head) this.head = true;
    return this;
  }

  eq(column: string, value: any) {
    this.filters.push({ col: column, op: "eq", value });
    return this;
  }

  /** `is(col, null)` behaves like an equality check against null. */
  is(column: string, value: any) {
    this.filters.push({ col: column, op: "eq", value });
    return this;
  }

  ilike(column: string, pattern: string) {
    this.filters.push({ col: column, op: "ilike", value: pattern });
    return this;
  }

  match(criteria: Record<string, any>) {
    for (const [column, value] of Object.entries(criteria)) this.eq(column, value);
    return this;
  }

  /** Supports `col.ilike.%term%,other.ilike.%term%` (OR of the listed filters). */
  or(expression: string) {
    const parsed: Filter[] = [];
    for (const part of expression.split(",")) {
      const piece = part.trim();
      const match = piece.match(/^([\w.]+)\.(ilike|eq)\.(.*)$/);
      if (!match) continue;
      parsed.push({
        col: match[1],
        op: match[2] === "ilike" ? "ilike" : "eq",
        value: match[3],
      });
    }
    if (parsed.length) this.filters.push({ col: "__or__", op: "or", value: parsed });
    return this;
  }

  order(column: string, options?: { ascending?: boolean }) {
    this.orders.push({ col: column, ascending: options?.ascending !== false });
    return this;
  }

  limit(count: number) {
    this.max = count;
    return this;
  }

  insert(payload: any) {
    this.mode = "insert";
    this.payload = payload;
    return this;
  }

  update(payload: any) {
    this.mode = "update";
    this.payload = payload;
    return this;
  }

  upsert(payload: any, _options?: { onConflict?: string }) {
    this.mode = "upsert";
    this.payload = payload;
    return this;
  }

  delete() {
    this.mode = "delete";
    return this;
  }

  maybeSingle(): Promise<DbResult> {
    this.singleMode = "maybe";
    return this.execute();
  }

  single(): Promise<DbResult> {
    this.singleMode = "one";
    return this.execute();
  }

  then<TResult1 = DbResult, TResult2 = never>(
    onfulfilled?: ((value: DbResult) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | null,
  ): Promise<TResult1 | TResult2> {
    return this.execute().then(onfulfilled, onrejected);
  }

  async execute(): Promise<DbResult> {
    try {
      if (this.mode === "insert") return await this.runInsert();
      if (this.mode === "upsert") return await this.runUpsert();
      if (this.mode === "update") return await this.runUpdate();
      if (this.mode === "delete") return await this.runDelete();
      return await this.runSelect();
    } catch (error) {
      return {
        data: null,
        error: { message: error instanceof Error ? error.message : "Database error" },
      };
    }
  }

  private primaryFilter(): Filter | null {
    const primary = PRIMARY_KEYS[this.table];
    if (!primary || primary.length !== 1) return null;
    return this.filters.find((filter) => filter.op === "eq" && filter.col === primary[0]) ?? null;
  }

  private async fetchTargets(): Promise<{ rows: any[]; refs: any[] }> {
    const collection = this.db.collection(this.table);
    const equality = this.filters.filter((filter) => filter.op === "eq");
    const primary = this.primaryFilter();

    if (primary) {
      const ref = collection.doc(String(primary.value));
      const snapshot = await ref.get();
      if (!snapshot.exists) return { rows: [], refs: [] };
      const row = { id: snapshot.id, ...(snapshot.data() as any) };
      const keep = this.filters.every((filter) => matches(row, filter));
      return keep ? { rows: [row], refs: [ref] } : { rows: [], refs: [] };
    }

    // Rows are stored with the document id as their primary key, but older
    // documents may not carry an `id` field. A filter on `id` is therefore a
    // direct document read instead of a `where("id", "==", …)` scan.
    const idFilter = equality.find((filter) => filter.col === "id");
    if (idFilter && idFilter.value !== null && idFilter.value !== undefined) {
      const ref = collection.doc(String(idFilter.value));
      const snapshot = await ref.get();
      if (!snapshot.exists) return { rows: [], refs: [] };
      const row = { id: snapshot.id, ...(snapshot.data() as any) };
      const keep = this.filters.every((filter) => matches(row, filter));
      return keep ? { rows: [row], refs: [ref] } : { rows: [], refs: [] };
    }

    let ref: any = collection;
    const seed =
      equality.find((filter) => filter.col === "user_id") ??
      equality.find((filter) => filter.col === "file_id") ??
      equality.find((filter) => filter.col === "project_id") ??
      equality[0];

    if (seed) {
      ref = collection.where(seed.col, "==", seed.value);
    } else if (this.orders.length) {
      ref = collection.orderBy(this.orders[0].col, this.orders[0].ascending ? "asc" : "desc");
    }

    const snapshot = await ref.limit(MAX_SCAN).get();
    const pairs = snapshot.docs
      .map((doc: any) => ({ ref: doc.ref, row: { id: doc.id, ...(doc.data() as any) } }))
      .filter((pair: any) => this.filters.every((filter) => matches(pair.row, filter)));

    return { rows: pairs.map((pair: any) => pair.row), refs: pairs.map((pair: any) => pair.ref) };
  }

  private async attachRelations(rows: any[], relations: Relation[]): Promise<any[]> {
    if (!rows.length) return rows;
    const copies = rows.map((row) => ({ ...row }));

    for (const relation of relations) {
      const ids = Array.from(
        new Set(copies.map((row) => row[relation.column]).filter((value) => typeof value === "string")),
      );
      if (!ids.length) {
        copies.forEach((row) => {
          row[relation.key] = null;
        });
        continue;
      }

      const collection = this.db.collection(relation.table);
      const found = new Map<string, any>();
      for (const id of ids) {
        const snapshot = await collection.doc(String(id)).get();
        if (!snapshot.exists) continue;
        const source = { id: snapshot.id, ...(snapshot.data() as any) };
        if (relation.columns === "*") {
          found.set(String(id), source);
        } else {
          const projected: Record<string, any> = {};
          for (const column of relation.columns.split(",").map((entry) => entry.trim())) {
            projected[column] = source[column] ?? null;
          }
          found.set(String(id), projected);
        }
      }

      copies.forEach((row) => {
        row[relation.key] = found.get(String(row[relation.column])) ?? null;
      });
    }

    return copies;
  }

  private async runSelect(): Promise<DbResult> {
    const { rows } = await this.fetchTargets();
    let data = rows;

    if (this.orders.length) data = [...data].sort((a, b) => compareRows(a, b, this.orders));

    const total = data.length;
    if (this.max !== null) data = data.slice(0, this.max);

    if (this.wantsCount && this.head) return { data: null, count: total, error: null };

    const relations = parseRelations(this.selected);
    if (relations.length) data = await this.attachRelations(data, relations);

    if (this.singleMode === "maybe") {
      if (data.length > 1) {
        return { data: null, error: { message: "Multiple rows returned for a single-row query" } };
      }
      return { data: data[0] ?? null, error: null };
    }

    if (this.singleMode === "one") {
      if (data.length === 0) return { data: null, error: { message: "No rows found", code: "PGRST116" } };
      if (data.length > 1) {
        return { data: null, error: { message: "Multiple rows returned for a single-row query" } };
      }
      return { data: data[0], error: null };
    }

    return { data, error: null, ...(this.wantsCount ? { count: total } : {}) };
  }

  private async findDuplicateFolder(rows: any[]): Promise<boolean> {
    const collection = this.db.collection("folders");
    for (const row of rows) {
      const snapshot = await collection.where("user_id", "==", row.user_id).limit(MAX_SCAN).get();
      const duplicate = snapshot.docs.some((doc) => {
        const current = doc.data() as any;
        return (
          current.name === row.name &&
          (current.project_id ?? null) === (row.project_id ?? null) &&
          (current.parent_id ?? null) === (row.parent_id ?? null)
        );
      });
      if (duplicate) return true;
    }
    return false;
  }

  private async runInsert(): Promise<DbResult> {
    const source = Array.isArray(this.payload) ? this.payload : [this.payload];
    const rows = source.map((entry) => withDefaults(this.table, entry));
    const collection = this.db.collection(this.table);

    if (this.table === "folders" && (await this.findDuplicateFolder(rows))) {
      return {
        data: null,
        error: {
          message: 'duplicate key value violates unique constraint "folders_unique_name"',
          code: "23505",
        },
      };
    }

    const written: any[] = [];
    for (const row of rows) {
      const id = docIdFor(this.table, row);
      const stored = { ...row, id: row.id ?? id };
      await collection.doc(id).set(stored);
      written.push(stored);
    }

    const data = Array.isArray(this.payload) ? written : written[0];
    return { data, error: null };
  }

  private async runUpsert(): Promise<DbResult> {
    const source = Array.isArray(this.payload) ? this.payload : [this.payload];
    const collection = this.db.collection(this.table);
    const stamps = TIMESTAMPS[this.table] ?? { created: false, updated: false };
    const written: any[] = [];

    for (const entry of source) {
      const row = withDefaults(this.table, entry);
      const id = docIdFor(this.table, row);
      const existing = await collection.doc(id).get();
      const previous = existing.exists ? (existing.data() as any) : {};
      const data = clean({
        ...row,
        ...(stamps.updated && existing.exists ? { updated_at: new Date().toISOString() } : {}),
      });
      await collection.doc(id).set(data, { merge: true });
      written.push({ ...previous, ...data, id: previous.id ?? id });
    }

    return { data: Array.isArray(this.payload) ? written : written[0], error: null };
  }

  private async runUpdate(): Promise<DbResult> {
    const { rows, refs } = await this.fetchTargets();
    const stamps = TIMESTAMPS[this.table] ?? { created: false, updated: false };
    const patch = clean({
      ...(this.payload ?? {}),
      ...(stamps.updated ? { updated_at: new Date().toISOString() } : {}),
    });

    const updated: any[] = [];
    for (let index = 0; index < refs.length; index += 1) {
      const row = rows[index] ?? {};
      const next = { ...row, ...patch };
      await refs[index].set(patch, { merge: true });
      updated.push(next);
    }

    if (this.singleMode) {
      if (!updated.length) return { data: null, error: { message: "No rows found", code: "PGRST116" } };
      return { data: updated[0], error: null };
    }

    return { data: this.singleMode ? updated[0] ?? null : updated, error: null };
  }

  private async runDelete(): Promise<DbResult> {
    const { refs } = await this.fetchTargets();
    for (const ref of refs) await ref.delete();
    return { data: null, error: null };
  }
}
