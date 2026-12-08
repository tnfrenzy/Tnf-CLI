import path from "node:path";

/** Content of manifest.json inside every backup zip. */
export interface BackupManifest {
  formatVersion: number;
  schemaVersion: number;
  appVersion: string;
  createdAt: number;
  kind: "backup" | "prerestore";
  files: string[];
}

/** One backup file in the backups folder (`path` is for server/CLI only, never sent to the UI). */
export interface BackupInfo {
  name: string;
  path: string;
  size: number;
  createdAt: number;
  kind: "backup" | "prerestore";
}

/**
 * Written to PRAGMA user_version of every snapshot and to the manifest.
 * PHẢI TĂNG hằng này mỗi khi thêm migration mới vào src/core/run/run-store.ts
 * (ALTER TABLE / bảng mới), để bản sao lưu của bản mới bị bản cũ từ chối đúng cách.
 */
export const DB_SCHEMA_VERSION = 1;
export const BACKUP_FORMAT_VERSION = 1;
export const DEFAULT_BACKUP_KEEP = 10;
export const PRERESTORE_KEEP = 3;

/** Never put these in a backup (secrets, browser profiles, live WAL files). */
export const BACKUP_EXCLUDED: readonly string[] = ["controller.token", "cli-profiles", "app-profile", "-wal", "-shm"];

/** Backups live only under %LOCALAPPDATA%\TNF\Controller\backups. */
export function resolveBackupDir(env: NodeJS.ProcessEnv): string {
  const base = env["LOCALAPPDATA"];
  if (!base) throw new Error("Thiếu biến môi trường LOCALAPPDATA nên không xác định được thư mục sao lưu.");
  return path.join(base, "TNF", "Controller", "backups");
}

function pad(n: number, w = 2): string {
  return String(n).padStart(w, "0");
}

/** tnf-backup-YYYYMMDD-HHmmss.zip (or tnf-prerestore-...), local time. */
export function backupFileName(now: number, kind: "backup" | "prerestore"): string {
  const d = new Date(now);
  const stamp = `${pad(d.getFullYear(), 4)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
  return `tnf-${kind}-${stamp}.zip`;
}

const NAME_RE = /^tnf-(backup|prerestore)-\d{8}-\d{6}\.zip$/;

/** Safe backup file name: fixed pattern, so no separators and no `..` can pass. */
export function isValidBackupName(name: string): boolean {
  return typeof name === "string" && NAME_RE.test(name);
}

/** controller.json path: TNF_CONFIG when set, else <repoRoot>/config/controller.json. */
export function resolveConfigPath(config: { repoRoot: string }, env: NodeJS.ProcessEnv = process.env): string {
  return env["TNF_CONFIG"] || path.join(config.repoRoot, "config", "controller.json");
}
