import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { snapshotDb } from "./backup-snapshot.js";
import {
  BACKUP_EXCLUDED,
  BACKUP_FORMAT_VERSION,
  DB_SCHEMA_VERSION,
  DEFAULT_BACKUP_KEEP,
  PRERESTORE_KEEP,
  backupFileName,
  isValidBackupName,
  type BackupInfo,
  type BackupManifest,
} from "./backup-types.js";
import { buildZip, type ZipEntry } from "./zip.js";

/** True when any path segment matches BACKUP_EXCLUDED (entries starting with "-" are suffix matches). */
export function isExcluded(name: string): boolean {
  const segments = name.split("/");
  return segments.some((seg) => BACKUP_EXCLUDED.some((ex) => (ex.startsWith("-") ? seg.endsWith(ex) : seg === ex)));
}

export interface CreateBackupOptions {
  dataDir: string;
  configPath: string;
  backupDir: string;
  appVersion: string;
  now?: number;
  /** Ignored here: rotation is done by the caller (bk-route/bk-cli/bk-restore-apply) via rotateBackups. */
  keep?: number;
  kind?: "backup" | "prerestore";
}

function readIfFile(p: string): Buffer | undefined {
  try {
    if (fs.statSync(p).isFile()) return fs.readFileSync(p);
  } catch {
    /* missing */
  }
  return undefined;
}

/** Whitelisted files of dataDir/configPath, as zip entries (missing files skipped, excluded names never included). */
function collectEntries(dataDir: string, configPath: string): ZipEntry[] {
  const out: ZipEntry[] = [];
  const add = (name: string, p: string): void => {
    if (isExcluded(name)) return;
    const data = readIfFile(p);
    if (data) out.push({ name, data });
  };
  add("cli-accounts.json", path.join(dataDir, "cli-accounts.json"));
  add("app-settings.json", path.join(dataDir, "app-settings.json"));
  const projectsDir = path.join(dataDir, "projects");
  let projects: fs.Dirent[] = [];
  try {
    projects = fs.readdirSync(projectsDir, { withFileTypes: true });
  } catch {
    /* no projects dir */
  }
  for (const d of projects) {
    if (d.isDirectory()) add(`projects/${d.name}/queue.json`, path.join(projectsDir, d.name, "queue.json"));
  }
  add("config/controller.json", configPath);
  return out;
}

function stampOf(name: string): string {
  return name.slice(name.length - "YYYYMMDD-HHmmss.zip".length, -".zip".length);
}

/** Valid backups in backupDir, newest first (stamp in name, then mtime, then name). Missing dir gives []. */
export function listBackups(backupDir: string): BackupInfo[] {
  let names: string[];
  try {
    names = fs.readdirSync(backupDir);
  } catch {
    return [];
  }
  const out: BackupInfo[] = [];
  for (const name of names) {
    if (!isValidBackupName(name)) continue;
    const p = path.join(backupDir, name);
    try {
      const st = fs.statSync(p);
      if (!st.isFile()) continue;
      out.push({ name, path: p, size: st.size, createdAt: st.mtimeMs, kind: name.startsWith("tnf-prerestore-") ? "prerestore" : "backup" });
    } catch {
      /* vanished */
    }
  }
  return out.sort((a, b) => {
    const sa = stampOf(a.name);
    const sb = stampOf(b.name);
    if (sa !== sb) return sa < sb ? 1 : -1;
    if (a.createdAt !== b.createdAt) return b.createdAt - a.createdAt;
    return a.name < b.name ? 1 : a.name > b.name ? -1 : 0;
  });
}

/** Keeps `keep` (min 1) newest backups and PRERESTORE_KEEP prerestore files; never deletes protectName. Returns deleted names. */
export function rotateBackups(backupDir: string, keep: number = DEFAULT_BACKUP_KEEP, protectName?: string): string[] {
  const all = listBackups(backupDir);
  const limits = { backup: Math.max(1, Math.floor(keep) || 1), prerestore: PRERESTORE_KEEP };
  const deleted: string[] = [];
  for (const kind of ["backup", "prerestore"] as const) {
    for (const b of all.filter((x) => x.kind === kind).slice(limits[kind])) {
      if (b.name === protectName) continue;
      try {
        fs.rmSync(b.path, { force: true });
        deleted.push(b.name);
      } catch {
        /* keep going */
      }
    }
  }
  return deleted;
}

/** Creates tnf-<kind>-<stamp>.zip in backupDir (atomic .tmp + rename). Rotation is the caller's job. */
export function createBackup(opts: CreateBackupOptions): BackupInfo {
  const kind = opts.kind ?? "backup";
  const dbPath = path.join(opts.dataDir, "controller.db");
  if (!fs.existsSync(dbPath)) throw new Error(`Không tìm thấy controller.db trong ${opts.dataDir}, không thể sao lưu.`);

  const work = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-backup-work-"));
  let tmpFile: string | undefined;
  try {
    const snap = path.join(work, "controller.db");
    snapshotDb(dbPath, snap);

    let now = opts.now ?? Date.now();
    let name = backupFileName(now, kind);
    while (fs.existsSync(path.join(opts.backupDir, name))) {
      now += 1000;
      name = backupFileName(now, kind);
    }

    const entries: ZipEntry[] = [{ name: "controller.db", data: fs.readFileSync(snap) }, ...collectEntries(opts.dataDir, opts.configPath)];
    const manifest: BackupManifest = {
      formatVersion: BACKUP_FORMAT_VERSION,
      schemaVersion: DB_SCHEMA_VERSION,
      appVersion: opts.appVersion,
      createdAt: now,
      kind,
      files: entries.map((e) => e.name),
    };
    entries.unshift({ name: "manifest.json", data: Buffer.from(JSON.stringify(manifest, null, 2), "utf8") });
    const zip = buildZip(entries);

    fs.mkdirSync(opts.backupDir, { recursive: true });
    const finalPath = path.join(opts.backupDir, name);
    tmpFile = `${finalPath}.tmp`;
    fs.writeFileSync(tmpFile, zip);
    fs.renameSync(tmpFile, finalPath);
    tmpFile = undefined;
    return { name, path: finalPath, size: zip.length, createdAt: now, kind };
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
    if (tmpFile) {
      try {
        fs.rmSync(tmpFile, { force: true, recursive: true });
      } catch {
        /* do not mask the original error */
      }
    }
  }
}
