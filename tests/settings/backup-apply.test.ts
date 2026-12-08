import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createBackup, listBackups } from "../../src/core/app/backup.js";
import { applyPendingRestore, hasPendingRestore } from "../../src/core/app/backup-apply.js";
import { stageRestore } from "../../src/core/app/backup-restore.js";
import { RunStore } from "../../src/core/run/run-store.js";

const dirs: string[] = [];
function tmp(): string {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-apply-test-"));
  dirs.push(d);
  return d;
}
afterEach(() => {
  for (const d of dirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
});

function write(file: string, content: string): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}

function hasTable(dbPath: string, table: string): boolean {
  const db = new DatabaseSync(dbPath, { readOnly: true });
  try {
    return db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(table) !== undefined;
  } finally {
    db.close();
  }
}

interface Env {
  root: string;
  dataDir: string;
  configPath: string;
  backupDir: string;
}

/** Live data dir with a real DB (plus a live-only marker table) and sample files. */
function makeLive(): Env {
  const root = tmp();
  const dataDir = path.join(root, "data");
  fs.mkdirSync(dataDir, { recursive: true });
  new RunStore(path.join(dataDir, "controller.db")).close();
  const db = new DatabaseSync(path.join(dataDir, "controller.db"));
  db.exec("CREATE TABLE live_marker (x INTEGER)");
  db.close();
  const configPath = path.join(root, "config", "controller.json");
  write(path.join(dataDir, "cli-accounts.json"), "live-accounts");
  write(path.join(dataDir, "app-settings.json"), "live-settings");
  write(path.join(dataDir, "projects", "p1", "queue.json"), "live-queue-p1");
  write(path.join(dataDir, "projects", "only-live", "queue.json"), "live-only");
  write(configPath, "live-config");
  return { root, dataDir, configPath, backupDir: path.join(root, "backups") };
}

/** Backup from a separate "source" machine, staged into env.dataDir. */
function stage(env: Env, includeConfig = false): void {
  const root = tmp();
  const dataDir = path.join(root, "data");
  fs.mkdirSync(dataDir, { recursive: true });
  new RunStore(path.join(dataDir, "controller.db")).close();
  write(path.join(dataDir, "cli-accounts.json"), "bk-accounts");
  write(path.join(dataDir, "app-settings.json"), "bk-settings");
  write(path.join(dataDir, "projects", "p1", "queue.json"), "bk-queue-p1");
  const configPath = path.join(root, "controller.json");
  write(configPath, "bk-config");
  const info = createBackup({ dataDir, configPath, backupDir: path.join(root, "backups"), appVersion: "test" });
  expect(stageRestore({ zipPath: info.path, dataDir: env.dataDir, includeConfig }).ok).toBe(true);
}

function opts(env: Env, extra: Partial<Parameters<typeof applyPendingRestore>[0]> = {}): Parameters<typeof applyPendingRestore>[0] {
  return { dataDir: env.dataDir, configPath: env.configPath, backupDir: env.backupDir, appVersion: "test", ...extra };
}

function leftovers(dir: string): string[] {
  const out: string[] = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true, recursive: true })) {
    if (/\.(old|tmp)$/.test(e.name)) out.push(e.name);
  }
  return out;
}

describe("applyPendingRestore", () => {
  it("hasPendingRestore reflects pending.json", () => {
    const env = makeLive();
    expect(hasPendingRestore(env.dataDir)).toBe(false);
    stage(env);
    expect(hasPendingRestore(env.dataDir)).toBe(true);
  });

  it("replaces files, makes a prerestore backup and cleans up", () => {
    const env = makeLive();
    stage(env);
    const r = applyPendingRestore(opts(env));
    expect(r.ok).toBe(true);
    expect(hasTable(path.join(env.dataDir, "controller.db"), "live_marker")).toBe(false);
    expect(fs.readFileSync(path.join(env.dataDir, "projects", "p1", "queue.json"), "utf8")).toBe("bk-queue-p1");
    expect(fs.readFileSync(path.join(env.dataDir, "cli-accounts.json"), "utf8")).toBe("bk-accounts");
    expect(fs.readFileSync(path.join(env.dataDir, "projects", "only-live", "queue.json"), "utf8")).toBe("live-only");
    expect(listBackups(env.backupDir).filter((b) => b.kind === "prerestore")).toHaveLength(1);
    expect(hasPendingRestore(env.dataDir)).toBe(false);
    expect(fs.existsSync(path.join(env.dataDir, "restore-pending"))).toBe(false);
    expect(leftovers(env.dataDir)).toEqual([]);
  });

  it("keeps controller.json unless includeConfig", () => {
    const a = makeLive();
    stage(a, false);
    expect(applyPendingRestore(opts(a)).ok).toBe(true);
    expect(fs.readFileSync(a.configPath, "utf8")).toBe("live-config");
    const b = makeLive();
    stage(b, true);
    expect(applyPendingRestore(opts(b)).ok).toBe(true);
    expect(fs.readFileSync(b.configPath, "utf8")).toBe("bk-config");
  });

  /** relative path -> content hash-free snapshot of every file under dataDir (minus restore-pending) plus the config file. */
  function snapshot(env: Env): Record<string, string> {
    const out: Record<string, string> = {};
    for (const e of fs.readdirSync(env.dataDir, { withFileTypes: true, recursive: true })) {
      if (!e.isFile()) continue;
      const full = path.join(e.parentPath, e.name);
      const rel = path.relative(env.dataDir, full);
      if (rel.startsWith("restore-pending")) continue;
      out[rel] = fs.readFileSync(full).toString("base64");
    }
    out["<config>"] = fs.readFileSync(env.configPath).toString("base64");
    return out;
  }

  it("rolls back every file when afterReplace throws", () => {
    const env = makeLive();
    stage(env, true);
    const before = snapshot(env);
    const r = applyPendingRestore(opts(env, { hooks: { afterReplace: () => { throw new Error("boom"); } } }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain("boom");
    expect(snapshot(env)).toEqual(before);
    expect(leftovers(env.dataDir)).toEqual([]);
    expect(leftovers(path.dirname(env.configPath))).toEqual([]);
    expect(hasPendingRestore(env.dataDir)).toBe(true);
  });

  it("rollback removes -wal/-shm left by the restored DB so they are not replayed into the old DB", () => {
    const env = makeLive();
    stage(env);
    const before = snapshot(env);
    const db = path.join(env.dataDir, "controller.db");
    const r = applyPendingRestore(opts(env, { hooks: { afterReplace: () => { write(`${db}-wal`, "wal-of-restored-db"); write(`${db}-shm`, "shm"); throw new Error("boom"); } } }));
    expect(r.ok).toBe(false);
    expect(fs.existsSync(`${db}-wal`)).toBe(false);
    expect(fs.existsSync(`${db}-shm`)).toBe(false);
    expect(snapshot(env)).toEqual(before);
  });

  it("rolls back when the staged controller.db is corrupt", () => {
    const env = makeLive();
    stage(env, true);
    fs.writeFileSync(path.join(env.dataDir, "restore-pending", "controller.db"), Buffer.alloc(4096, 0x41));
    const before = snapshot(env);
    const r = applyPendingRestore(opts(env));
    expect(r.ok).toBe(false);
    expect(snapshot(env)).toEqual(before);
    expect(leftovers(env.dataDir)).toEqual([]);
    expect(hasPendingRestore(env.dataDir)).toBe(true);
  });

  it("keeps the original file when renaming it to .old fails (locked file)", () => {
    const env = makeLive();
    stage(env, true);
    const before = snapshot(env);
    const realRename = fs.renameSync;
    const spy = vi.spyOn(fs, "renameSync").mockImplementation((from, to) => {
      if (String(from).endsWith("app-settings.json") && String(to).endsWith(".old")) throw new Error("EBUSY locked");
      return realRename(from, to);
    });
    try {
      const r = applyPendingRestore(opts(env));
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.error).toContain("EBUSY");
    } finally {
      spy.mockRestore();
    }
    expect(snapshot(env)).toEqual(before);
    expect(leftovers(env.dataDir)).toEqual([]);
    expect(hasPendingRestore(env.dataDir)).toBe(true);
  });

  it("migrates an older-schema backup (missing columns) with RunStore after apply", () => {
    const env = makeLive();
    const root = tmp();
    const srcData = path.join(root, "data");
    fs.mkdirSync(srcData, { recursive: true });
    const srcDb = path.join(srcData, "controller.db");
    new RunStore(srcDb).close();
    const old = new DatabaseSync(srcDb);
    old.exec("ALTER TABLE projects DROP COLUMN setup_timeout_sec");
    old.exec("PRAGMA user_version = 1");
    old.close();
    const cols = (p: string): string[] => {
      const d = new DatabaseSync(p, { readOnly: true });
      try {
        return (d.prepare("PRAGMA table_info(projects)").all() as Array<{ name: string }>).map((c) => c.name);
      } finally {
        d.close();
      }
    };
    expect(cols(srcDb)).not.toContain("setup_timeout_sec");
    const info = createBackup({ dataDir: srcData, configPath: path.join(root, "none.json"), backupDir: path.join(root, "backups"), appVersion: "test" });
    expect(stageRestore({ zipPath: info.path, dataDir: env.dataDir, includeConfig: false }).ok).toBe(true);
    const r = applyPendingRestore(opts(env));
    expect(r.ok).toBe(true);
    const live = path.join(env.dataDir, "controller.db");
    expect(cols(live)).toContain("setup_timeout_sec");
    expect(hasTable(live, "live_marker")).toBe(false);
  });

  it("fails without pending.json and touches nothing", () => {
    const env = makeLive();
    const r = applyPendingRestore(opts(env));
    expect(r.ok).toBe(false);
    expect(fs.existsSync(env.backupDir)).toBe(false);
  });
});
