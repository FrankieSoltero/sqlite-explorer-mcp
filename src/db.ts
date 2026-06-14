// Database access layer. The read-only boundary is enforced by the ENGINE, not by string
// checks: the file is opened read-only and `query_only` is pinned ON. The single-statement /
// SELECT-only gate in `runQuery` is a courtesy that yields clearer errors to the model — it is
// not the security boundary.
import Database from "better-sqlite3";
import { env } from "./env.js";

export type QueryResult = {
  columns: string[];
  rows: unknown[][];
  rowCount: number;
  truncated: boolean;
};

let dbInstance: Database.Database | undefined;

function db(): Database.Database {
  if (!dbInstance) {
    dbInstance = new Database(env.SQLITE_PATH, { readonly: true, fileMustExist: true });
    dbInstance.pragma("query_only = ON"); // engine refuses any write
    dbInstance.pragma("trusted_schema = OFF");
    dbInstance.pragma(`busy_timeout = ${env.QUERY_TIMEOUT_MS}`);
  }
  return dbInstance;
}

export function closeDb(): void {
  dbInstance?.close();
  dbInstance = undefined;
}

/** Table names, excluding SQLite internals. */
export function listTables(): string[] {
  const rows = db()
    .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
    .all() as { name: string }[];
  return rows.map((r) => r.name);
}

export type ColumnInfo = { name: string; type: string; notnull: number; pk: number };

/** Column metadata for one table. Validates the table name against the live catalog first
 *  (PRAGMA table_info cannot be parameterized, so we never interpolate untrusted input). */
export function describeTable(table: string): ColumnInfo[] {
  if (!listTables().includes(table)) throw new Error(`Unknown table: ${table}`);
  const rows = db().prepare(`PRAGMA table_info(${JSON.stringify(table)})`).all() as {
    name: string;
    type: string;
    notnull: number;
    pk: number;
  }[];
  return rows.map(({ name, type, notnull, pk }) => ({ name, type, notnull, pk }));
}

/** Run a single read-only SELECT/WITH statement, capped at MAX_ROWS. */
export function runQuery(sql: string): QueryResult {
  const cleaned = sql.trim().replace(/;\s*$/, "");
  if (/;/.test(cleaned)) throw new Error("Only a single statement is allowed.");
  if (!/^\s*(select|with)\b/i.test(cleaned)) {
    throw new Error("Only SELECT / WITH (read-only) queries are allowed.");
  }
  const stmt = db().prepare(cleaned);
  // better-sqlite3: `reader` is true only for row-returning statements. Belt-and-suspenders.
  if (!stmt.reader) throw new Error("Only row-returning read queries are allowed.");
  const cap = env.MAX_ROWS;
  const raw = stmt.raw().all() as unknown[][];
  const columns = stmt.columns().map((c) => c.name);
  const truncated = raw.length > cap;
  return { columns, rows: raw.slice(0, cap), rowCount: raw.length, truncated };
}
