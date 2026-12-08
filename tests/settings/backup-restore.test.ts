import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createBackup } from "../../src/core/app/backup.js";
import { inspectBackup, stageRestore } from "../../src/core/app/backup-restore.js";
import { BACKUP_FORMAT_VERSION, DB_SCHEMA_VERSION, type BackupManifest } from "../../src/core/app/backup-types.js";
import { buildZip, type ZipEntry } from "../../src/core/app/zip.js";
import { RunStore } from "../../src/core/run/run-store.js";

const dirs: string[] = [];
function tmp(): string {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-restore-test-"));
  dirs.push(d);
  return d;
}
afterEach(() => {
  for (const d of dirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
});

/** Real DB file bytes (store closed before reading, so Windows can delete the dir later). */
function realDbBytes(): Buffer {
  const dir = tmp();
  const p = path.join(dir, "controller.db");
  const store = new RunStore(p);
  store.close();
  return fs.readFileSync(p);
}

function manifest(over: Partial<BackupManifest> = {}): BackupManifest {
  return {
    formatVersion: BACKUP_FORMAT_VERSION,
    schemaVersion: DB_SCHEMA_VERSION,
    appVersion: "test",
    createdAt: 1,
    kind: "backup",
    files: ["controller.db"],
    ...over,
  };
}

function zipOf(entries: ZipEntry[]): string {
  const p = path.join(tmp(), "x.zip");
  fs.writeFileSync(p, buildZip(entries));
  return p;
}

function entry(name: string, data: Buffer | string): ZipEntry {
  return { name, data: Buffer.isBuffer(data) ? data : Buffer.from(data) };
}

function mf(over: Partial<BackupManifest> = {}): ZipEntry {
  return entry("manifest.json", JSON.stringify(manifest(over)));
}

/** Backup made by createBackup from a real RunStore. */
function realBackup(): string {
  const root = tmp();
  const dataDir = path.join(root, "data");
  fs.mkdirSync(dataDir, { recursive: true });
  const store = new RunStore(path.join(dataDir, "controller.db"));
  try {
    fs.writeFileSync(path.join(dataDir, "cli-accounts.json"), "{}");
    return createBackup({ dataDir, configPath: path.join(root, "none.json"), backupDir: path.join(root, "backups"), appVersion: "test" }).path;
  } finally {
    store.close();
  }
}

describe("inspectBackup", () => {
  it("accepts a backup made by createBackup", () => {
    const r = inspectBackup(realBackup());
    expect(r.ok).toBe(true);
    expect(r.manifest?.formatVersion).toBe(BACKUP_FORMAT_VERSION);
  });

  it("rejects a newer schema and accepts an older one", () => {
    const db = realDbBytes();
    expect(inspectBackup(zipOf([mf({ schemaVersion: DB_SCHEMA_VERSION + 1 }), entry("controller.db", db)])).code).toBe("schema_newer");
    expect(inspectBackup(zipOf([mf({ schemaVersion: 0 }), entry("controller.db", db)])).ok).toBe(true);
  });

  it("rejects excluded, traversal and backslash entries", () => {
    const db = realDbBytes();
    expect(inspectBackup(zipOf([mf(), entry("controller.db", db), entry("controller.token", "s")])).code).toBe("unexpected_entry");
    expect(inspectBackup(zipOf([mf(), entry("../x", "x")])).code).toBe("unexpected_entry");
    expect(inspectBackup(zipOf([mf(), entry("projects\\a\\queue.json", "[]")])).code).toBe("unexpected_entry");
    expect(inspectBackup(zipOf([mf(), entry("other.txt", "x")])).code).toBe("unexpected_entry");
  });

  it("rejects missing manifest, bad format and non-zip", () => {
    expect(inspectBackup(zipOf([entry("controller.db", realDbBytes())])).code).toBe("no_manifest");
    expect(inspectBackup(zipOf([mf({ formatVersion: 99 }), entry("controller.db", realDbBytes())])).code).toBe("format_unsupported");
    const junk = path.join(tmp(), "junk.zip");
    fs.writeFileSync(junk, "not a zip at all, just text");
    expect(inspectBackup(junk).code).toBe("bad_zip");
    expect(inspectBackup(path.join(tmp(), "missing.zip")).code).toBe("bad_zip");
  });

  it("rejects a garbage controller.db", () => {
    const r = inspectBackup(zipOf([mf(), entry("controller.db", Buffer.alloc(4096, 0x41))]));
    expect(r.code).toBe("db_corrupt");
  });
});

describe("stageRestore", () => {
  function liveDataDir(): string {
    const dataDir = path.join(tmp(), "data");
    fs.mkdirSync(dataDir, { recursive: true });
    fs.writeFileSync(path.join(dataDir, "controller.db"), "live-db-content");
    return dataDir;
  }

  it("stages a valid backup with pending.json", () => {
    const dataDir = liveDataDir();
    const zip = realBackup();
    const r = stageRestore({ zipPath: zip, dataDir, now: 123 });
    expect(r.ok).toBe(true);
    const pendingDir = path.join(dataDir, "restore-pending");
    expect(r.pendingDir).toBe(pendingDir);
    expect(fs.existsSync(path.join(pendingDir, "controller.db"))).toBe(true);
    expect(fs.existsSync(path.join(pendingDir, "manifest.json"))).toBe(true);
    const p = JSON.parse(fs.readFileSync(path.join(pendingDir, "pending.json"), "utf8")) as Record<string, unknown>;
    expect(Object.keys(p).sort()).toEqual(["includeConfig", "manifest", "source", "stagedAt"]);
    expect(p["includeConfig"]).toBe(false);
    expect(p["stagedAt"]).toBe(123);
    expect(p["source"]).toBe(path.resolve(zip));
    stageRestore({ zipPath: zip, dataDir, includeConfig: true });
    expect((JSON.parse(fs.readFileSync(path.join(pendingDir, "pending.json"), "utf8")) as { includeConfig: boolean }).includeConfig).toBe(true);
  });

  it("clears stale files from a previous restore-pending", () => {
    const dataDir = liveDataDir();
    const pendingDir = path.join(dataDir, "restore-pending");
    fs.mkdirSync(pendingDir, { recursive: true });
    fs.writeFileSync(path.join(pendingDir, "stale.txt"), "old");
    expect(stageRestore({ zipPath: realBackup(), dataDir }).ok).toBe(true);
    expect(fs.existsSync(path.join(pendingDir, "stale.txt"))).toBe(false);
  });

  it("leaves live data and sibling dirs untouched", async () => {
    const dataDir = liveDataDir();
    const live = path.join(dataDir, "controller.db");
    const other = path.join(`${dataDir}-other`, "x");
    fs.mkdirSync(path.dirname(other), { recursive: true });
    fs.writeFileSync(other, "keep");
    const mtime = fs.statSync(live).mtimeMs;
    expect(stageRestore({ zipPath: realBackup(), dataDir }).ok).toBe(true);
    expect(fs.readFileSync(live, "utf8")).toBe("live-db-content");
    expect(fs.statSync(live).mtimeMs).toBe(mtime);
    expect(fs.readFileSync(other, "utf8")).toBe("keep");

    const fresh = liveDataDir();
    const bad = stageRestore({ zipPath: zipOf([mf(), entry("controller.db", Buffer.alloc(4096, 0x41))]), dataDir: fresh });
    expect(bad.ok).toBe(false);
    expect(bad.check.code).toBe("db_corrupt");
    expect(fs.readFileSync(path.join(fresh, "controller.db"), "utf8")).toBe("live-db-content");
    expect(fs.existsSync(path.join(fresh, "restore-pending"))).toBe(false);
  });
});
