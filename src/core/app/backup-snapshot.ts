import { DatabaseSync } from "node:sqlite";
import { DB_SCHEMA_VERSION } from "./backup-types.js";

/** Consistent DB copy via VACUUM INTO on a separate connection (WAL allows concurrent readers). outPath must not exist. */
export function snapshotDb(dbPath: string, outPath: string): void {
  const src = new DatabaseSync(dbPath);
  try {
    src.prepare("VACUUM INTO ?").run(outPath);
  } finally {
    src.close();
  }
  const snap = new DatabaseSync(outPath);
  try {
    snap.exec(`PRAGMA user_version = ${DB_SCHEMA_VERSION}`);
  } finally {
    snap.close();
  }
}

export function readDbSchemaVersion(dbPath: string): number {
  const db = new DatabaseSync(dbPath, { readOnly: true });
  try {
    return Number((db.prepare("PRAGMA user_version").get() as { user_version: number }).user_version);
  } finally {
    db.close();
  }
}

export function checkDbIntegrity(dbPath: string): { ok: boolean; message: string } {
  let db: DatabaseSync | undefined;
  try {
    db = new DatabaseSync(dbPath, { readOnly: true });
    const rows = db.prepare("PRAGMA integrity_check").all() as Array<{ integrity_check: string }>;
    const message = rows.map((r) => r.integrity_check).join("; ");
    return { ok: rows.length === 1 && rows[0]?.integrity_check === "ok", message };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : String(e) };
  } finally {
    db?.close();
  }
}
