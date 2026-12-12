import fs from "node:fs";
import path from "node:path";
import { createBackup } from "./backup.js";
import { checkDbIntegrity } from "./backup-snapshot.js";
import type { BackupInfo } from "./backup-types.js";
import { RunStore } from "../run/run-store.js";

export interface ApplyPendingRestoreOptions {
  dataDir: string;
  configPath: string;
  backupDir: string;
  appVersion: string;
  now?: number;
  hooks?: { afterReplace?: () => void };
}

export type ApplyPendingRestoreResult = { ok: true; safety: BackupInfo; restored: string[] } | { ok: false; error: string };

function pendingDirOf(dataDir: string): string {
  return path.join(dataDir, "restore-pending");
}

/** True when a staged restore (restore-pending/pending.json) is waiting to be applied. */
export function hasPendingRestore(dataDir: string): boolean {
  return fs.existsSync(path.join(pendingDirOf(dataDir), "pending.json"));
}

interface Planned {
  name: string;
  source: string;
  target: string;
}

function safeProjectName(p: string): boolean {
  return p !== "" && p !== "." && p !== ".." && !p.includes("/") && !p.includes("\\");
}

function plan(opts: ApplyPendingRestoreOptions, pendingDir: string, includeConfig: boolean): Planned[] {
  const out: Planned[] = [];
  const add = (name: string, rel: string, target: string): void => {
    const source = path.join(pendingDir, ...rel.split("/"));
    if (fs.existsSync(source)) out.push({ name, source, target });
  };
  add("controller.db", "controller.db", path.join(opts.dataDir, "controller.db"));
  add("cli-accounts.json", "cli-accounts.json", path.join(opts.dataDir, "cli-accounts.json"));
  add("app-settings.json", "app-settings.json", path.join(opts.dataDir, "app-settings.json"));
  const projectsDir = path.join(pendingDir, "projects");
  if (fs.existsSync(projectsDir)) {
    for (const p of fs.readdirSync(projectsDir)) {
      if (!safeProjectName(p)) continue;
      add(`projects/${p}/queue.json`, `projects/${p}/queue.json`, path.join(opts.dataDir, "projects", p, "queue.json"));
    }
  }
  if (includeConfig) add("config/controller.json", "config/controller.json", opts.configPath);
  return out;
}

/** Puts every old file back (newest change first); each step is isolated so one failure does not stop the rest. */
function rollback(touched: string[], created: string[], tmps: string[]): void {
  for (const t of tmps) {
    try {
      fs.rmSync(t, { force: true });
    } catch {
      /* keep going */
    }
  }
  // Newly written targets (may have had no previous file): remove only these, never an untouched original.
  for (const t of [...created].reverse()) {
    // A restored DB may leave its own -wal/-shm; SQLite would replay them into the old DB. Originals come back from .old below.
    const side = t.endsWith(".db") ? [`${t}-wal`, `${t}-shm`] : [];
    for (const f of [t, ...side]) {
      try {
        fs.rmSync(f, { force: true });
      } catch {
        /* keep going */
      }
    }
  }
  // Only files whose original was successfully moved to .old are in `touched`.
  for (const t of [...touched].reverse()) {
    try {
      if (fs.existsSync(`${t}.old`)) {
        fs.rmSync(t, { force: true });
        fs.renameSync(`${t}.old`, t);
      }
    } catch {
      /* keep going */
    }
  }
}

/**
 * Applies <dataDir>/restore-pending over live data. Assumes the app already closed the DB.
 * A prerestore safety backup is made first.
 */
export function applyPendingRestore(opts: ApplyPendingRestoreOptions): ApplyPendingRestoreResult {
  const pendingDir = pendingDirOf(opts.dataDir);
  let includeConfig = false;
  try {
    const pending = JSON.parse(fs.readFileSync(path.join(pendingDir, "pending.json"), "utf8")) as { includeConfig?: unknown };
    includeConfig = pending.includeConfig === true;
  } catch (e) {
    return { ok: false, error: `Không đọc được pending.json: ${e instanceof Error ? e.message : String(e)}` };
  }

  let safety: BackupInfo;
  try {
    // A corrupt live DB (the very case a restore is for) cannot be snapshotted: park the raw bytes in backupDir and
    // continue from a fresh empty DB so the safety backup still covers the other files.
    const liveDb = path.join(opts.dataDir, "controller.db");
    if (fs.existsSync(liveDb) && !checkDbIntegrity(liveDb).ok) {
      fs.mkdirSync(opts.backupDir, { recursive: true });
      fs.renameSync(liveDb, path.join(opts.backupDir, `controller-corrupt-${opts.now ?? Date.now()}.db`));
      fs.rmSync(`${liveDb}-wal`, { force: true });
      fs.rmSync(`${liveDb}-shm`, { force: true });
      new RunStore(liveDb).close();
    }
    safety = createBackup({
      kind: "prerestore",
      dataDir: opts.dataDir,
      configPath: opts.configPath,
      backupDir: opts.backupDir,
      appVersion: opts.appVersion,
      ...(opts.now !== undefined ? { now: opts.now } : {}),
    });
  } catch (e) {
    return { ok: false, error: `Không tạo được bản sao lưu an toàn: ${e instanceof Error ? e.message : String(e)}` };
  }

  const items = plan(opts, pendingDir, includeConfig);
  const touched: string[] = [];
  const tmps: string[] = [];
  const dbPath = path.join(opts.dataDir, "controller.db");

  const created: string[] = [];

  const keepOld = (target: string): void => {
    if (!fs.existsSync(target)) return;
    fs.renameSync(target, `${target}.old`);
    touched.push(target); // only after the original is safely parked as .old
  };

  try {
    for (const it of items) {
      fs.mkdirSync(path.dirname(it.target), { recursive: true });
      const tmp = `${it.target}.tmp`;
      tmps.push(tmp);
      fs.writeFileSync(tmp, fs.readFileSync(it.source));
      keepOld(it.target);
      if (it.target === dbPath) {
        keepOld(`${dbPath}-wal`);
        keepOld(`${dbPath}-shm`);
      }
      fs.renameSync(tmp, it.target);
      created.push(it.target);
    }
    opts.hooks?.afterReplace?.();
    if (items.some((i) => i.target === dbPath)) {
      // Check first: RunStore may keep the file open when the constructor throws, which would block the rollback on Windows.
      const pre = checkDbIntegrity(dbPath);
      if (!pre.ok) throw new Error(`controller.db trong bản khôi phục không hợp lệ: ${pre.message}`);
      new RunStore(dbPath).close();
      const integrity = checkDbIntegrity(dbPath);
      if (!integrity.ok) throw new Error(`controller.db sau khôi phục không hợp lệ: ${integrity.message}`);
    }
  } catch (e) {
    rollback(touched, created, tmps);
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }

  for (const t of touched) fs.rmSync(`${t}.old`, { force: true });
  fs.rmSync(pendingDir, { recursive: true, force: true });
  return { ok: true, safety, restored: items.map((i) => i.name) };
}
