import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { isExcluded } from "./backup.js";
import { checkDbIntegrity, readDbSchemaVersion } from "./backup-snapshot.js";
import { BACKUP_FORMAT_VERSION, DB_SCHEMA_VERSION, type BackupManifest } from "./backup-types.js";
import { readZip, type ZipEntry } from "./zip.js";

export type RestoreCheckCode = "bad_zip" | "no_manifest" | "schema_newer" | "format_unsupported" | "unexpected_entry" | "db_corrupt";

export interface RestoreCheck {
  ok: boolean;
  code?: RestoreCheckCode;
  message: string;
  manifest?: BackupManifest;
}

const ALLOWED_FILES = new Set(["manifest.json", "controller.db", "cli-accounts.json", "app-settings.json", "config/controller.json"]);
const QUEUE_RE = /^projects\/[^/]+\/queue\.json$/;

function fail(code: RestoreCheckCode, message: string): RestoreCheck {
  return { ok: false, code, message };
}

function parseManifest(data: Buffer): BackupManifest | undefined {
  try {
    const m = JSON.parse(data.toString("utf8")) as Partial<BackupManifest> | null;
    if (!m || typeof m !== "object") return undefined;
    if (
      typeof m.formatVersion !== "number" ||
      typeof m.schemaVersion !== "number" ||
      typeof m.appVersion !== "string" ||
      typeof m.createdAt !== "number" ||
      (m.kind !== "backup" && m.kind !== "prerestore") ||
      !Array.isArray(m.files) ||
      !m.files.every((f) => typeof f === "string")
    ) {
      return undefined;
    }
    return m as BackupManifest;
  } catch {
    return undefined;
  }
}

/** Reads the zip once and validates it; entries are returned only when the check is ok. */
function loadBackup(zipPath: string): { check: RestoreCheck; entries?: ZipEntry[] } {
  let entries: ZipEntry[];
  try {
    entries = readZip(fs.readFileSync(zipPath));
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return { check: fail(msg.includes("unsafe entry name") ? "unexpected_entry" : "bad_zip", msg) };
  }

  const seen = new Set<string>();
  for (const e of entries) {
    if (e.name.includes("\\") || seen.has(e.name)) return { check: fail("unexpected_entry", `Mục không hợp lệ trong bản sao lưu: ${e.name}`) };
    seen.add(e.name);
    if (isExcluded(e.name) || !(ALLOWED_FILES.has(e.name) || QUEUE_RE.test(e.name))) {
      return { check: fail("unexpected_entry", `Mục không nằm trong danh sách cho phép: ${e.name}`) };
    }
  }

  const mEntry = entries.find((e) => e.name === "manifest.json");
  const manifest = mEntry ? parseManifest(mEntry.data) : undefined;
  if (!manifest) return { check: fail("no_manifest", "Bản sao lưu thiếu manifest.json hợp lệ.") };
  if (manifest.formatVersion !== BACKUP_FORMAT_VERSION) {
    return { check: fail("format_unsupported", `Định dạng sao lưu ${manifest.formatVersion} không được hỗ trợ.`) };
  }
  if (manifest.schemaVersion > DB_SCHEMA_VERSION) {
    return { check: fail("schema_newer", `Bản sao lưu có schema ${manifest.schemaVersion} mới hơn bản hiện tại (${DB_SCHEMA_VERSION}).`) };
  }

  const db = entries.find((e) => e.name === "controller.db");
  if (db) {
    const work = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-restore-check-"));
    try {
      const dbPath = path.join(work, "controller.db");
      fs.writeFileSync(dbPath, db.data);
      let version: number;
      try {
        version = readDbSchemaVersion(dbPath);
      } catch (e) {
        return { check: fail("db_corrupt", e instanceof Error ? e.message : String(e)) };
      }
      if (version > DB_SCHEMA_VERSION) {
        return { check: fail("schema_newer", `controller.db có schema ${version} mới hơn bản hiện tại (${DB_SCHEMA_VERSION}).`) };
      }
      const integrity = checkDbIntegrity(dbPath);
      if (!integrity.ok) return { check: fail("db_corrupt", integrity.message) };
    } finally {
      fs.rmSync(work, { recursive: true, force: true });
    }
  }

  return { check: { ok: true, message: "Bản sao lưu hợp lệ.", manifest }, entries };
}

export interface StageRestoreOptions {
  zipPath: string;
  dataDir: string;
  includeConfig?: boolean;
  now?: number;
}

/** Extracts a validated backup into <dataDir>/restore-pending/ with pending.json. Live data files are never touched. */
export function stageRestore(opts: StageRestoreOptions): { ok: boolean; check: RestoreCheck; pendingDir?: string } {
  const { check, entries } = loadBackup(opts.zipPath);
  if (!check.ok || !entries) return { ok: false, check };

  const dataRoot = path.resolve(opts.dataDir);
  const pendingDir = path.join(dataRoot, "restore-pending");
  if (!path.resolve(pendingDir).startsWith(dataRoot + path.sep)) throw new Error("restore-pending nằm ngoài dataDir.");
  fs.rmSync(pendingDir, { recursive: true, force: true });
  fs.mkdirSync(pendingDir, { recursive: true });
  for (const e of entries) {
    const target = path.join(pendingDir, ...e.name.split("/"));
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, e.data);
  }
  const pending = {
    manifest: check.manifest,
    source: path.resolve(opts.zipPath),
    includeConfig: opts.includeConfig ?? false,
    stagedAt: opts.now ?? Date.now(),
  };
  fs.writeFileSync(path.join(pendingDir, "pending.json"), JSON.stringify(pending, null, 2));
  return { ok: true, check, pendingDir };
}

/** Validates a backup zip without touching live data. Never throws. */
export function inspectBackup(zipPath: string): RestoreCheck {
  try {
    return loadBackup(zipPath).check;
  } catch (e) {
    return fail("bad_zip", e instanceof Error ? e.message : String(e));
  }
}
