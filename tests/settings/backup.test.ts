import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { afterEach, describe, expect, it } from "vitest";
import { createBackup, isExcluded, listBackups, rotateBackups } from "../../src/core/app/backup.js";
import { BACKUP_EXCLUDED, BACKUP_FORMAT_VERSION, DB_SCHEMA_VERSION, backupFileName } from "../../src/core/app/backup-types.js";
import { RunStore } from "../../src/core/run/run-store.js";

const dirs: string[] = [];
function tmp(): string {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-bk-test-"));
  dirs.push(d);
  return d;
}
afterEach(() => {
  for (const d of dirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
});

function readZipEntries(buf: Buffer): Map<string, Buffer> {
  let eocd = -1;
  for (let i = buf.length - 22; i >= 0; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("no EOCD");
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const out = new Map<string, Buffer>();
  for (let n = 0; n < count; n++) {
    const method = buf.readUInt16LE(p + 10);
    const csize = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const localOff = buf.readUInt32LE(p + 42);
    const name = buf.subarray(p + 46, p + 46 + nameLen).toString("utf8");
    const lNameLen = buf.readUInt16LE(localOff + 26);
    const lExtraLen = buf.readUInt16LE(localOff + 28);
    const start = localOff + 30 + lNameLen + lExtraLen;
    const raw = buf.subarray(start, start + csize);
    out.set(name, method === 8 ? zlib.inflateRawSync(raw) : Buffer.from(raw));
    p += 46 + nameLen + extraLen + commentLen;
  }
  return out;
}

function workDirs(): string[] {
  return fs.readdirSync(os.tmpdir()).filter((n) => n.startsWith("tnf-backup-work-"));
}

function put(file: string, content: string): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}

function setup(full: boolean): { dataDir: string; configPath: string; backupDir: string; store: RunStore } {
  const root = tmp();
  const dataDir = path.join(root, "data");
  fs.mkdirSync(dataDir, { recursive: true });
  const store = new RunStore(path.join(dataDir, "controller.db"));
  const configPath = path.join(root, "controller.json");
  put(path.join(dataDir, "cli-accounts.json"), "{}");
  if (full) {
    put(path.join(dataDir, "app-settings.json"), "{}");
    put(path.join(dataDir, "projects", "a", "queue.json"), "[]");
    put(path.join(dataDir, "projects", "b", "queue.json"), "[]");
    put(path.join(dataDir, "controller.token"), "secret");
    put(path.join(dataDir, "cli-profiles", "x"), "x");
    put(path.join(dataDir, "app-profile", "y"), "y");
    // RunStore (WAL) usually already created these and holds them open: only add when absent.
    for (const ext of ["-wal", "-shm"]) {
      const f = path.join(dataDir, `controller.db${ext}`);
      if (!fs.existsSync(f)) put(f, "x");
    }
    put(configPath, "{}");
  }
  return { dataDir, configPath, backupDir: path.join(root, "backups"), store };
}

const T0 = new Date(2026, 0, 1, 10, 0, 0).getTime();
function fake(dir: string, kind: "backup" | "prerestore", i: number): string {
  fs.mkdirSync(dir, { recursive: true });
  const name = backupFileName(T0 + i * 60_000, kind);
  fs.writeFileSync(path.join(dir, name), "x");
  return name;
}

describe("listBackups", () => {
  it("(a) filters invalid names, newest first, missing dir gives []", () => {
    const dir = path.join(tmp(), "b");
    expect(listBackups(dir)).toEqual([]);
    const n1 = fake(dir, "backup", 1);
    const n2 = fake(dir, "prerestore", 2);
    const n3 = fake(dir, "backup", 3);
    fs.writeFileSync(path.join(dir, "foo.zip"), "x");
    fs.writeFileSync(path.join(dir, `${n1}.tmp`), "x");
    fs.writeFileSync(path.join(dir, "tnf-backup-bad.zip"), "x");
    fs.mkdirSync(path.join(dir, "sub"));
    const list = listBackups(dir);
    expect(list.map((b) => b.name)).toEqual([n3, n2, n1]);
    expect(list.map((b) => b.kind)).toEqual(["backup", "prerestore", "backup"]);
  });

  it("(a2) equal stamp: larger mtime first", () => {
    const dir = path.join(tmp(), "b");
    const a = fake(dir, "backup", 1);
    const b = fake(dir, "prerestore", 1);
    fs.utimesSync(path.join(dir, a), new Date(2030, 0, 1), new Date(2030, 0, 1));
    fs.utimesSync(path.join(dir, b), new Date(2020, 0, 1), new Date(2020, 0, 1));
    expect(listBackups(dir).map((x) => x.name)).toEqual([a, b]);
  });
});

describe("rotateBackups", () => {
  it("(b) per-kind rotation", () => {
    const dir = path.join(tmp(), "b");
    const bk = [1, 2, 3, 4].map((i) => fake(dir, "backup", i));
    const pre = [1, 2, 3, 4].map((i) => fake(dir, "prerestore", i));
    const deleted = rotateBackups(dir, 2);
    expect([...deleted].sort()).toEqual([bk[0], bk[1], pre[0]].sort());
    expect(fs.readdirSync(dir).sort()).toEqual([bk[2], bk[3], pre[1], pre[2], pre[3]].sort());
  });

  it("(c) fewer prerestore than limit are kept", () => {
    const dir = path.join(tmp(), "b");
    fake(dir, "backup", 1);
    fake(dir, "prerestore", 1);
    fake(dir, "prerestore", 2);
    expect(rotateBackups(dir, 1)).toEqual([]);
    expect(fs.readdirSync(dir)).toHaveLength(3);
  });

  it("(d) protectName survives even if oldest", () => {
    const dir = path.join(tmp(), "b");
    const old = fake(dir, "backup", 1);
    fake(dir, "backup", 2);
    fake(dir, "backup", 3);
    expect(rotateBackups(dir, 1, old)).not.toContain(old);
    expect(fs.existsSync(path.join(dir, old))).toBe(true);
  });

  it("(e) foreign files are untouched", () => {
    const dir = path.join(tmp(), "b");
    fake(dir, "backup", 1);
    fake(dir, "backup", 2);
    fs.writeFileSync(path.join(dir, "foo.zip"), "x");
    fs.writeFileSync(path.join(dir, "keep.txt"), "x");
    rotateBackups(dir, 1);
    expect(fs.readdirSync(dir).sort()).toEqual([backupFileName(T0 + 2 * 60_000, "backup"), "foo.zip", "keep.txt"].sort());
  });

  it("(f) keep=0 acts as 1", () => {
    const dir = path.join(tmp(), "b");
    fake(dir, "backup", 1);
    const newest = fake(dir, "backup", 2);
    rotateBackups(dir, 0);
    expect(fs.readdirSync(dir)).toEqual([newest]);
  });

  it("(g) 4 createBackup with keep=2 leaves 2", () => {
    const s = setup(false);
    try {
      let last = "";
      for (let i = 0; i < 4; i++) {
        last = createBackup({ dataDir: s.dataDir, configPath: s.configPath, backupDir: s.backupDir, appVersion: "1", now: T0 + i * 60_000 }).name;
        rotateBackups(s.backupDir, 2, last);
      }
      const list = listBackups(s.backupDir);
      expect(list).toHaveLength(2);
      expect(list[0]!.name).toBe(last);
    } finally {
      s.store.close();
    }
  });
});

describe("createBackup", () => {
  it("(a) zips exactly the whitelist and writes manifest", () => {
    const s = setup(true);
    try {
      const info = createBackup({ dataDir: s.dataDir, configPath: s.configPath, backupDir: s.backupDir, appVersion: "9.9.9", now: 1_700_000_000_000 });
      const entries = readZipEntries(fs.readFileSync(info.path));
      const expected = ["controller.db", "cli-accounts.json", "app-settings.json", "projects/a/queue.json", "projects/b/queue.json", "config/controller.json"];
      expect([...entries.keys()].sort()).toEqual(["manifest.json", ...expected].sort());
      for (const n of entries.keys()) expect(isExcluded(n)).toBe(false);
      for (const ex of BACKUP_EXCLUDED) for (const n of entries.keys()) expect(n.endsWith(ex)).toBe(false);
      const manifest = JSON.parse(entries.get("manifest.json")!.toString("utf8"));
      expect([...manifest.files].sort()).toEqual([...expected].sort());
      expect(manifest).toMatchObject({ kind: "backup", formatVersion: BACKUP_FORMAT_VERSION, schemaVersion: DB_SCHEMA_VERSION, appVersion: "9.9.9" });
      expect(info.kind).toBe("backup");
      expect(fs.readdirSync(s.backupDir)).toEqual([info.name]);
    } finally {
      s.store.close();
    }
  });

  it("(b) skips missing optional files", () => {
    const s = setup(false);
    try {
      const info = createBackup({ dataDir: s.dataDir, configPath: s.configPath, backupDir: s.backupDir, appVersion: "1" });
      const entries = readZipEntries(fs.readFileSync(info.path));
      expect([...entries.keys()].sort()).toEqual(["cli-accounts.json", "controller.db", "manifest.json"]);
      const manifest = JSON.parse(entries.get("manifest.json")!.toString("utf8"));
      expect([...manifest.files].sort()).toEqual(["cli-accounts.json", "controller.db"]);
    } finally {
      s.store.close();
    }
  });

  it("(c) same now gives distinct names; kind prerestore", () => {
    const s = setup(false);
    try {
      const base = { dataDir: s.dataDir, configPath: s.configPath, backupDir: s.backupDir, appVersion: "1", now: 1_700_000_000_000 };
      const first = createBackup(base);
      const firstBytes = fs.readFileSync(first.path);
      const second = createBackup(base);
      expect(second.name).not.toBe(first.name);
      expect(second.createdAt).toBe(base.now + 1000);
      expect(fs.readFileSync(first.path).equals(firstBytes)).toBe(true);
      const pre = createBackup({ ...base, kind: "prerestore" });
      expect(pre.name.startsWith("tnf-prerestore-")).toBe(true);
      expect(JSON.parse(readZipEntries(fs.readFileSync(pre.path)).get("manifest.json")!.toString("utf8")).kind).toBe("prerestore");
      const m2 = JSON.parse(readZipEntries(fs.readFileSync(second.path)).get("manifest.json")!.toString("utf8"));
      expect(m2.kind).toBe("backup");
      expect(m2.createdAt).toBe(second.createdAt);
    } finally {
      s.store.close();
    }
  });

  it("(d) missing controller.db throws before creating anything", () => {
    const root = tmp();
    const dataDir = path.join(root, "data");
    fs.mkdirSync(dataDir);
    const backupDir = path.join(root, "backups");
    const before = workDirs();
    expect(() => createBackup({ dataDir, configPath: path.join(root, "c.json"), backupDir, appVersion: "1" })).toThrow(/controller\.db/);
    expect(fs.existsSync(backupDir)).toBe(false);
    expect(workDirs()).toEqual(before);
  });

  it("(e) failure while writing .tmp cleans up and leaves no zip", () => {
    const s = setup(false);
    try {
      const now = 1_700_000_000_000;
      fs.mkdirSync(s.backupDir, { recursive: true });
      const blocker = path.join(s.backupDir, `${backupFileName(now, "backup")}.tmp`);
      fs.mkdirSync(blocker);
      const before = workDirs();
      expect(() => createBackup({ dataDir: s.dataDir, configPath: s.configPath, backupDir: s.backupDir, appVersion: "1", now })).toThrow();
      expect(fs.readdirSync(s.backupDir).filter((n) => n.endsWith(".zip"))).toEqual([]);
      expect(fs.readdirSync(s.backupDir).filter((n) => n.endsWith(".tmp") && path.join(s.backupDir, n) !== blocker)).toEqual([]);
      expect(workDirs()).toEqual(before);
      fs.rmSync(blocker, { recursive: true, force: true });
    } finally {
      s.store.close();
    }
  });

  it("(f) snapshot db in zip opens with RunStore", () => {
    const s = setup(false);
    try {
      const info = createBackup({ dataDir: s.dataDir, configPath: s.configPath, backupDir: s.backupDir, appVersion: "1" });
      const out = path.join(tmp(), "restored.db");
      fs.writeFileSync(out, readZipEntries(fs.readFileSync(info.path)).get("controller.db")!);
      new RunStore(out).close();
    } finally {
      s.store.close();
    }
  });
});
