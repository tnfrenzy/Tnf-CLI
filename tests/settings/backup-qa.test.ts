import fs from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";
import { createBackup, listBackups, rotateBackups } from "../../src/core/app/backup.js";
import { BACKUP_FORMAT_VERSION, DB_SCHEMA_VERSION, PRERESTORE_KEEP } from "../../src/core/app/backup-types.js";
import { applyPendingRestoreOnStart, runRestoreCommand } from "../../src/cli-backup.js";
import type { ApiContext } from "../../src/server/api-context.js";
import { handleBackupRoutes } from "../../src/server/routes/backup.js";
import { applyPendingRestore, hasPendingRestore } from "../../src/core/app/backup-apply.js";
import { inspectBackup, stageRestore } from "../../src/core/app/backup-restore.js";
import { buildZip, readZip } from "../../src/core/app/zip.js";
import { RunStore } from "../../src/core/run/run-store.js";

const dirs: string[] = [];
function tmp(): string {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-qa-test-"));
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

interface Data {
  root: string;
  dataDir: string;
  dbPath: string;
  configPath: string;
  backupDir: string;
}

/** Full dataDir: DB with one run, two project queues, accounts, settings, token, cli-profiles, plus config and backupDir paths. */
function makeData(): Data {
  const root = tmp();
  const dataDir = path.join(root, "data");
  fs.mkdirSync(dataDir, { recursive: true });
  const dbPath = path.join(dataDir, "controller.db");
  const store = new RunStore(dbPath);
  try {
    store.createRun({
      id: "run-qa-1",
      status: "done",
      prompt: "qa prompt",
      mode: "research",
      model: "m-test",
      session_id: "sess-1",
      parent_run_id: null,
      project: "p1",
      claude_version: "0.0.0",
      run_dir: path.join(root, "runs", "run-qa-1"),
    });
  } finally {
    store.close();
  }
  write(path.join(dataDir, "projects", "p1", "queue.json"), '{"queue":"p1-items"}');
  write(path.join(dataDir, "projects", "p2", "queue.json"), '{"queue":"p2-different"}');
  write(path.join(dataDir, "cli-accounts.json"), '{"accounts":["a"]}');
  write(path.join(dataDir, "app-settings.json"), '{"theme":"dark"}');
  write(path.join(dataDir, "controller.token"), "secret-token-value");
  write(path.join(dataDir, "cli-profiles", "claude", "creds.json"), "profile-secret");
  write(path.join(dataDir, "cli-profiles", "codex", "auth.json"), "profile-secret-2");
  const configPath = path.join(root, "config", "controller.json");
  write(configPath, "live-config");
  return { root, dataDir, dbPath, configPath, backupDir: path.join(root, "backups") };
}

function readRuns(dbPath: string): Array<Record<string, unknown>> {
  const db = new DatabaseSync(dbPath, { readOnly: true });
  try {
    return db.prepare("SELECT id, status, prompt, model, project, run_dir FROM runs ORDER BY id").all() as Array<Record<string, unknown>>;
  } finally {
    db.close();
  }
}

function backupOf(d: Data, now?: number): ReturnType<typeof createBackup> {
  return createBackup({ dataDir: d.dataDir, configPath: d.configPath, backupDir: d.backupDir, appVersion: "test", ...(now !== undefined ? { now } : {}) });
}

function read(file: string): string {
  return fs.readFileSync(file, "utf8");
}

/** relative path -> base64 content for every file under dir (dir missing gives {}). */
function hashTree(dir: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true, recursive: true })) {
    if (!e.isFile()) continue;
    const full = path.join(e.parentPath, e.name);
    out[path.relative(dir, full).split(path.sep).join("/")] = fs.readFileSync(full).toString("base64");
  }
  return out;
}

/** Back up, damage the DB and delete p2's queue, then stage and apply. Returns the apply result. */
function backupBreakRestore(d: Data): ReturnType<typeof applyPendingRestore> {
  const info = backupOf(d);
  fs.writeFileSync(d.dbPath, Buffer.alloc(8192, 0x41));
  fs.rmSync(path.join(d.dataDir, "projects", "p2", "queue.json"));
  const staged = stageRestore({ zipPath: info.path, dataDir: d.dataDir });
  expect(staged.ok).toBe(true);
  expect(hasPendingRestore(d.dataDir)).toBe(true);
  return applyPendingRestore({ dataDir: d.dataDir, configPath: d.configPath, backupDir: d.backupDir, appVersion: "test" });
}

describe("round trip", () => {
  it("khôi phục run và queue.json sau khi DB hỏng và queue bị xóa", () => {
    const d = makeData();
    const before = readRuns(d.dbPath);
    expect(before).toHaveLength(1);
    const r = backupBreakRestore(d);
    expect(r).toMatchObject({ ok: true });
    expect(readRuns(d.dbPath)).toEqual(before);
    expect(read(path.join(d.dataDir, "projects", "p2", "queue.json"))).toBe('{"queue":"p2-different"}');
    expect(read(path.join(d.dataDir, "projects", "p1", "queue.json"))).toBe('{"queue":"p1-items"}');
    expect(read(path.join(d.dataDir, "cli-accounts.json"))).toBe('{"accounts":["a"]}');
    expect(read(path.join(d.dataDir, "app-settings.json"))).toBe('{"theme":"dark"}');
    expect(hasPendingRestore(d.dataDir)).toBe(false);
    expect(fs.existsSync(path.join(d.dataDir, "restore-pending"))).toBe(false);
    // Regression: the corrupt DB cannot be snapshotted, so its raw bytes are parked next to the backups.
    expect(fs.readdirSync(d.backupDir).some((n) => /^controller-corrupt-\d+\.db$/.test(n))).toBe(true);
    // RunStore reopens the restored DB and still sees the run.
    const store = new RunStore(d.dbPath);
    try {
      expect(store.getRun("run-qa-1")?.prompt).toBe("qa prompt");
    } finally {
      store.close();
    }
  });
});

const HOUR = 3_600_000;
const T0 = new Date(2026, 5, 1, 8, 0, 0).getTime();

function applyAt(d: Data, zipPath: string, now: number): ReturnType<typeof applyPendingRestore> {
  const staged = stageRestore({ zipPath, dataDir: d.dataDir, now });
  expect(staged.ok).toBe(true);
  const r = applyPendingRestore({ dataDir: d.dataDir, configPath: d.configPath, backupDir: d.backupDir, appVersion: "test", now });
  if (r.ok) rotateBackups(d.backupDir, 1, r.safety.name);
  return r;
}

describe("prerestore rotation and repeated restore", () => {
  it("prerestore sống sót qua nhiều lần xoay vòng keep=1 và chứa trạng thái trước khôi phục", () => {
    const d = makeData();
    const good = backupOf(d, T0);
    const goodBytes = fs.readFileSync(good.path);
    write(path.join(d.dataDir, "projects", "p1", "queue.json"), '{"queue":"edited-before-restore"}');

    const safeties: string[] = [];
    for (let i = 1; i <= 5; i++) {
      const r = applyAt(d, good.path, T0 + i * HOUR);
      expect(r.ok).toBe(true);
      if (r.ok) safeties.push(r.safety.name);
      const names = listBackups(d.backupDir).map((b) => b.name);
      expect(names).toContain(good.name);
      expect(names).toContain(safeties[safeties.length - 1]);
    }
    const left = listBackups(d.backupDir);
    expect(left.filter((b) => b.kind === "backup").map((b) => b.name)).toEqual([good.name]);
    const pre = left.filter((b) => b.kind === "prerestore");
    expect(pre.length).toBe(PRERESTORE_KEEP);
    expect(pre.map((b) => b.name)).toEqual(safeties.slice(-PRERESTORE_KEEP).reverse());
    expect(fs.readFileSync(good.path).equals(goodBytes)).toBe(true);

    // The earliest prerestore (taken before the first restore) held the edited queue; later ones hold restored data.
    for (const b of pre) expect(inspectBackup(b.path).ok).toBe(true);
    const last = readZip(fs.readFileSync(pre[0]!.path));
    expect(last.find((e) => e.name === "projects/p1/queue.json")?.data.toString("utf8")).toBe('{"queue":"p1-items"}');
    expect(last.find((e) => e.name === "controller.db")).toBeDefined();
  });

  it("prerestore đầu tiên giữ bản chỉnh sửa trước khôi phục và dùng được để quay lại", () => {
    const d = makeData();
    const good = backupOf(d, T0);
    write(path.join(d.dataDir, "projects", "p1", "queue.json"), '{"queue":"edited-before-restore"}');
    const r1 = applyAt(d, good.path, T0 + HOUR);
    expect(r1.ok).toBe(true);
    if (!r1.ok) return;
    expect(read(path.join(d.dataDir, "projects", "p1", "queue.json"))).toBe('{"queue":"p1-items"}');
    // Undo via the prerestore itself.
    expect(applyAt(d, r1.safety.path, T0 + 2 * HOUR).ok).toBe(true);
    expect(read(path.join(d.dataDir, "projects", "p1", "queue.json"))).toBe('{"queue":"edited-before-restore"}');
    expect(readRuns(d.dbPath)).toHaveLength(1);
  });

  it("khôi phục hai lần liên tiếp không mất bản tốt cuối cùng", () => {
    const d = makeData();
    const before = readRuns(d.dbPath);
    const good = backupOf(d, T0);
    fs.writeFileSync(d.dbPath, Buffer.alloc(8192, 0x41));
    fs.rmSync(path.join(d.dataDir, "projects", "p2", "queue.json"));
    expect(applyAt(d, good.path, T0 + HOUR).ok).toBe(true);
    expect(applyAt(d, good.path, T0 + 2 * HOUR).ok).toBe(true);
    expect(readRuns(d.dbPath)).toEqual(before);
    expect(read(path.join(d.dataDir, "projects", "p2", "queue.json"))).toBe('{"queue":"p2-different"}');
    expect(hasPendingRestore(d.dataDir)).toBe(false);
    expect(fs.existsSync(good.path)).toBe(true);
    expect(inspectBackup(good.path).ok).toBe(true);
    // No leftover .old/.tmp next to live data.
    const stray = Object.keys(hashTree(d.dataDir)).filter((n) => /\.(old|tmp)$/.test(n));
    expect(stray).toEqual([]);
  });
});

function columnsOf(dbPath: string): string[] {
  const db = new DatabaseSync(dbPath, { readOnly: true });
  try {
    return (db.prepare("PRAGMA table_info(runs)").all() as Array<{ name: string }>).map((c) => c.name);
  } finally {
    db.close();
  }
}

describe("old schema", () => {
  it("DB thiếu cột provider vẫn sao lưu và khôi phục, RunStore migrate lại cột", () => {
    const d = makeData();
    const db = new DatabaseSync(d.dbPath);
    try {
      db.exec("ALTER TABLE runs DROP COLUMN provider");
    } finally {
      db.close();
    }
    expect(columnsOf(d.dbPath)).not.toContain("provider");
    expect(backupBreakRestore(d)).toMatchObject({ ok: true });
    expect(columnsOf(d.dbPath)).toContain("provider");
    const store = new RunStore(d.dbPath);
    try {
      const run = store.getRun("run-qa-1");
      expect(run?.prompt).toBe("qa prompt");
      expect(run?.provider).toBe("claude");
    } finally {
      store.close();
    }
  });
});

/** Minimal zip with a manifest (overridable) and a real DB so only the manifest/user_version differ. */
function craftZip(d: Data, manifest: Record<string, unknown>, dbUserVersion?: number): string {
  const dbCopy = path.join(d.root, "craft.db");
  fs.copyFileSync(d.dbPath, dbCopy);
  if (dbUserVersion !== undefined) {
    const db = new DatabaseSync(dbCopy);
    try {
      db.exec(`PRAGMA user_version = ${dbUserVersion}`);
    } finally {
      db.close();
    }
  }
  const full = { formatVersion: 1, schemaVersion: 1, appVersion: "test", createdAt: T0, kind: "backup", files: ["controller.db"], ...manifest };
  const file = path.join(d.root, `craft-${dirs.length}-${Math.random().toString(36).slice(2)}.zip`);
  fs.writeFileSync(
    file,
    buildZip([
      { name: "manifest.json", data: Buffer.from(JSON.stringify(full)) },
      { name: "controller.db", data: fs.readFileSync(dbCopy) },
    ]),
  );
  return file;
}

describe("newer or unknown versions are rejected", () => {
  function snapshotLive(d: Data): { db: string; pending: boolean } {
    return { db: fs.readFileSync(d.dbPath).toString("base64"), pending: fs.existsSync(path.join(d.dataDir, "restore-pending")) };
  }

  it("schema manifest mới hơn bị từ chối ở inspect và stage, dữ liệu sống không đổi", () => {
    const d = makeData();
    const zip = craftZip(d, { schemaVersion: DB_SCHEMA_VERSION + 1 });
    const live = snapshotLive(d);
    expect(inspectBackup(zip)).toMatchObject({ ok: false, code: "schema_newer" });
    const staged = stageRestore({ zipPath: zip, dataDir: d.dataDir });
    expect(staged.ok).toBe(false);
    expect(staged.check.code).toBe("schema_newer");
    expect(snapshotLive(d)).toEqual(live);
    expect(hasPendingRestore(d.dataDir)).toBe(false);
  });

  it("user_version của DB trong zip mới hơn bị từ chối dù manifest cũ", () => {
    const d = makeData();
    const zip = craftZip(d, {}, DB_SCHEMA_VERSION + 1);
    expect(inspectBackup(zip)).toMatchObject({ ok: false, code: "schema_newer" });
    expect(stageRestore({ zipPath: zip, dataDir: d.dataDir }).ok).toBe(false);
  });

  it("format lạ trả format_unsupported", () => {
    const d = makeData();
    const zip = craftZip(d, { formatVersion: BACKUP_FORMAT_VERSION + 1 });
    expect(inspectBackup(zip)).toMatchObject({ ok: false, code: "format_unsupported" });
    const staged = stageRestore({ zipPath: zip, dataDir: d.dataDir });
    expect(staged.ok).toBe(false);
    expect(staged.check.code).toBe("format_unsupported");
  });

  it("runRestoreCommand từ chối schema mới hơn và format lạ, không staging, không đổi dữ liệu", async () => {
    const d = makeData();
    const live = snapshotLive(d);
    for (const manifest of [{ schemaVersion: DB_SCHEMA_VERSION + 1 }, { formatVersion: BACKUP_FORMAT_VERSION + 1 }]) {
      const zip = craftZip(d, manifest);
      const errs: string[] = [];
      const code = await runRestoreCommand([zip, "--yes"], {
        config: { dataDir: d.dataDir, repoRoot: d.root, server: { port: 1 } },
        env: { LOCALAPPDATA: path.join(d.root, "local") },
        appVersion: "test",
        out: () => {},
        err: (l) => errs.push(l),
        isListening: async () => false,
      });
      expect(code).toBe(1);
      expect(errs.join("\n")).toContain("không hợp lệ");
      expect(snapshotLive(d)).toEqual(live);
    }
    expect(fs.existsSync(path.join(d.root, "local"))).toBe(false);
  });
});

describe("excluded secrets", () => {
  it("zip không chứa token và cli-profiles", () => {
    const d = makeData();
    const info = backupOf(d);
    const check = inspectBackup(info.path);
    expect(check.ok).toBe(true);
    const names = readZip(fs.readFileSync(info.path)).map((e) => e.name);
    for (const list of [names, check.manifest?.files ?? []]) {
      expect(list.length).toBeGreaterThan(1);
      expect(list).not.toContain("controller.token");
      expect(list.some((n) => n.startsWith("cli-profiles") || n.startsWith("app-profile"))).toBe(false);
      expect(list.some((n) => /-(wal|shm)$/.test(n))).toBe(false);
    }
    expect(names).toContain("controller.db");
    expect(names).toContain("projects/p2/queue.json");
  });

  it("token và cli-profiles giữ nguyên sau khôi phục", () => {
    const d = makeData();
    const tokenPath = path.join(d.dataDir, "controller.token");
    const tokenBefore = read(tokenPath);
    const profilesBefore = hashTree(path.join(d.dataDir, "cli-profiles"));
    expect(Object.keys(profilesBefore)).toHaveLength(2);
    expect(backupBreakRestore(d)).toMatchObject({ ok: true });
    expect(read(tokenPath)).toBe(tokenBefore);
    expect(hashTree(path.join(d.dataDir, "cli-profiles"))).toEqual(profilesBefore);
  });

  it("configPath không đổi khi không includeConfig", () => {
    const d = makeData();
    expect(backupBreakRestore(d)).toMatchObject({ ok: true });
    expect(read(d.configPath)).toBe("live-config");
  });
});

describe("CLI and HTTP share the restore core", () => {
  const savedEnv = { LOCALAPPDATA: process.env["LOCALAPPDATA"], TNF_CONFIG: process.env["TNF_CONFIG"] };
  afterEach(() => {
    for (const [k, v] of Object.entries(savedEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  });

  /** Data plus env pointing LOCALAPPDATA/TNF_CONFIG into the temp root; backups land in the real backup dir. */
  function setup(): { d: Data; env: NodeJS.ProcessEnv; backupDir: string } {
    const d = makeData();
    const env: NodeJS.ProcessEnv = { LOCALAPPDATA: path.join(d.root, "local"), TNF_CONFIG: d.configPath };
    process.env["LOCALAPPDATA"] = env["LOCALAPPDATA"]!;
    process.env["TNF_CONFIG"] = d.configPath;
    return { d, env, backupDir: path.join(d.root, "local", "TNF", "Controller", "backups") };
  }

  function cliCtx(d: Data, env: NodeJS.ProcessEnv, listening: boolean, errs: string[] = [], outs: string[] = []) {
    return {
      config: { dataDir: d.dataDir, repoRoot: d.root, server: { port: 1 } },
      env,
      appVersion: "test",
      out: (l: string) => outs.push(l),
      err: (l: string) => errs.push(l),
      isListening: async () => listening,
    };
  }

  async function withHttp<T>(d: Data, fn: (post: (body: unknown) => Promise<Response>) => Promise<T>): Promise<T> {
    const store = new RunStore(d.dbPath);
    const manager = { store, config: { dataDir: d.dataDir, repoRoot: d.root }, isActive: () => false };
    const ctx = { manager, store, opts: {} } as unknown as ApiContext;
    const server = http.createServer((req, res) => {
      void handleBackupRoutes(ctx, req, res, new URL(req.url ?? "/", "http://x")).then(() => {
        if (!res.writableEnded) {
          res.writeHead(404);
          res.end();
        }
      });
    });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    try {
      return await fn((body) => fetch(`${base}/api/backup/restore`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }));
    } finally {
      await new Promise((r) => server.close(r));
      store.close();
    }
  }

  function placeNewerZip(d: Data, backupDir: string): string {
    const name = "tnf-backup-20300101-000000.zip";
    fs.mkdirSync(backupDir, { recursive: true });
    fs.copyFileSync(craftZip(d, { schemaVersion: DB_SCHEMA_VERSION + 1 }), path.join(backupDir, name));
    return name;
  }

  it("HTTP 422 restore_check_failed với code schema_newer, CLI từ chối cùng zip, không staging", async () => {
    const { d, env, backupDir } = setup();
    const name = placeNewerZip(d, backupDir);
    const runsBefore = readRuns(d.dbPath);
    await withHttp(d, async (post) => {
      const r = await post({ confirm: true, name });
      expect(r.status).toBe(422);
      const body = (await r.json()) as { error: string; code: string };
      expect(body.error).toBe("restore_check_failed");
      expect(body.code).toBe("schema_newer");
    });
    expect(hasPendingRestore(d.dataDir)).toBe(false);
    const errs: string[] = [];
    expect(await runRestoreCommand([name, "--yes"], cliCtx(d, env, false, errs))).toBe(1);
    expect(errs.join("\n")).toContain("không hợp lệ");
    expect(hasPendingRestore(d.dataDir)).toBe(false);
    expect(readRuns(d.dbPath)).toEqual(runsBefore);
  });

  it("HTTP 400 confirm_required khi thiếu confirm:true, 400 bad_name khi tên sai; không staging", async () => {
    const { d, backupDir } = setup();
    const info = createBackup({ dataDir: d.dataDir, configPath: d.configPath, backupDir, appVersion: "test" });
    await withHttp(d, async (post) => {
      for (const body of [{ name: info.name }, { confirm: "true", name: info.name }, { confirm: false, name: info.name }, {}]) {
        const r = await post(body);
        expect(r.status).toBe(400);
        expect(((await r.json()) as { error: string }).error).toBe("confirm_required");
      }
      for (const name of ["../x.zip", "tnf-backup-20300101-000000.zip", "controller.db", "", 5, null]) {
        const r = await post({ confirm: true, name });
        expect(r.status).toBe(400);
        expect(((await r.json()) as { error: string }).error).toBe("bad_name");
      }
      expect((await post({ confirm: true })).status).toBe(400);
    });
    expect(hasPendingRestore(d.dataDir)).toBe(false);
  });

  it("HTTP stage một bản tốt tạo cùng restore-pending mà CLI dùng, rồi CLI áp dụng khi server không chạy", async () => {
    const { d, env, backupDir } = setup();
    const info = createBackup({ dataDir: d.dataDir, configPath: d.configPath, backupDir, appVersion: "test" });
    const before = readRuns(d.dbPath);
    await withHttp(d, async (post) => {
      const r = await post({ confirm: true, name: info.name });
      expect(r.status).toBe(200);
      expect(await r.json()).toEqual({ staged: true, restartRequired: true });
    });
    expect(hasPendingRestore(d.dataDir)).toBe(true);
    fs.writeFileSync(d.dbPath, Buffer.alloc(8192, 0x41));
    fs.rmSync(path.join(d.dataDir, "projects", "p2", "queue.json"));
    // Startup path applies what HTTP staged.
    expect(applyPendingRestoreOnStart(cliCtx(d, env, false))).toBe(0);
    expect(hasPendingRestore(d.dataDir)).toBe(false);
    expect(readRuns(d.dbPath)).toEqual(before);
    expect(read(path.join(d.dataDir, "projects", "p2", "queue.json"))).toBe('{"queue":"p2-different"}');
  });

  it("CLI với isListening=true chỉ stage (trả 0, chưa đổi dữ liệu); isListening=false thì apply", async () => {
    const { d, env, backupDir } = setup();
    const info = createBackup({ dataDir: d.dataDir, configPath: d.configPath, backupDir, appVersion: "test" });
    const before = readRuns(d.dbPath);
    write(path.join(d.dataDir, "app-settings.json"), '{"theme":"light"}');

    const outs: string[] = [];
    expect(await runRestoreCommand([info.name, "--yes"], cliCtx(d, env, true, [], outs))).toBe(0);
    expect(hasPendingRestore(d.dataDir)).toBe(true);
    expect(read(path.join(d.dataDir, "app-settings.json"))).toBe('{"theme":"light"}');
    expect(outs.join("\n")).toContain("khởi động lại");

    const outs2: string[] = [];
    expect(await runRestoreCommand([info.name, "--yes"], cliCtx(d, env, false, [], outs2))).toBe(0);
    expect(hasPendingRestore(d.dataDir)).toBe(false);
    expect(read(path.join(d.dataDir, "app-settings.json"))).toBe('{"theme":"dark"}');
    expect(readRuns(d.dbPath)).toEqual(before);
    expect(outs2.join("\n")).toContain("Đã khôi phục");
    expect(listBackups(backupDir).some((b) => b.kind === "prerestore")).toBe(true);
    expect(read(path.join(d.dataDir, "controller.token"))).toBe("secret-token-value");
  });
});

describe("poisoned zip entries", () => {
  const BAD_NAMES = ["../evil.txt", "projects/../../evil.txt", "..\\evil.txt", "/abs.txt", "C:/evil.txt", "projects/./p1/queue.json", "./controller.db", "projects/p1/./queue.json"];

  function poisonedZip(d: Data, badName: string): string {
    const manifestData = { formatVersion: 1, schemaVersion: 1, appVersion: "test", createdAt: T0, kind: "backup", files: ["controller.db"] };
    const file = path.join(d.root, `poison-${Math.random().toString(36).slice(2)}.zip`);
    fs.writeFileSync(
      file,
      buildZip([
        { name: "manifest.json", data: Buffer.from(JSON.stringify(manifestData)) },
        { name: "controller.db", data: fs.readFileSync(d.dbPath) },
        { name: badName, data: Buffer.from("poison") },
      ]),
    );
    return file;
  }

  it("readZip từ chối mọi tên độc kể cả đoạn '.'", () => {
    const d = makeData();
    for (const name of BAD_NAMES) {
      const zip = poisonedZip(d, name);
      expect(() => readZip(fs.readFileSync(zip)), name).toThrow(/unsafe entry name/);
    }
  });

  it("inspect và stage từ chối, dữ liệu sống không đổi, không ghi ra ngoài dataDir", () => {
    const d = makeData();
    const live = hashTree(d.dataDir);
    for (const name of BAD_NAMES) {
      const zip = poisonedZip(d, name);
      expect(inspectBackup(zip).ok, name).toBe(false);
      const staged = stageRestore({ zipPath: zip, dataDir: d.dataDir });
      expect(staged.ok, name).toBe(false);
      expect(hasPendingRestore(d.dataDir)).toBe(false);
    }
    expect(hashTree(d.dataDir)).toEqual(live);
    expect(fs.existsSync(path.join(d.root, "evil.txt"))).toBe(false);
    expect(fs.existsSync(path.join(d.dataDir, "evil.txt"))).toBe(false);
  });

  it("zip có CRC hỏng bị từ chối ở readZip, inspect và stage, dữ liệu sống không đổi", () => {
    const d = makeData();
    const zip = craftZip(d, {});
    const buf = fs.readFileSync(zip);
    const cen = buf.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]));
    expect(cen).toBeGreaterThan(0);
    buf.writeUInt32LE((buf.readUInt32LE(cen + 16) ^ 0xdeadbeef) >>> 0, cen + 16);
    fs.writeFileSync(zip, buf);
    const live = hashTree(d.dataDir);
    expect(() => readZip(fs.readFileSync(zip))).toThrow(/CRC mismatch/);
    expect(inspectBackup(zip)).toMatchObject({ ok: false, code: "bad_zip" });
    expect(stageRestore({ zipPath: zip, dataDir: d.dataDir }).ok).toBe(false);
    expect(hasPendingRestore(d.dataDir)).toBe(false);
    expect(hashTree(d.dataDir)).toEqual(live);
  });

  it("ghi nhận hành vi hiện tại: zip có manifest hợp lệ nhưng thiếu controller.db vẫn được inspect chấp nhận", () => {
    const d = makeData();
    const manifest = { formatVersion: 1, schemaVersion: 1, appVersion: "test", createdAt: T0, kind: "backup", files: [] };
    const file = path.join(d.root, "nodb.zip");
    fs.writeFileSync(file, buildZip([{ name: "manifest.json", data: Buffer.from(JSON.stringify(manifest)) }]));
    expect(() => inspectBackup(file)).not.toThrow();
    expect(inspectBackup(file).ok).toBe(true);
  });

  it("mục lạ ngoài danh sách cho phép và token bị từ chối", () => {
    const d = makeData();
    for (const name of ["controller.token", "cli-profiles/claude/creds.json", "random.txt"]) {
      const zip = poisonedZip(d, name);
      expect(inspectBackup(zip).ok, name).toBe(false);
      expect(stageRestore({ zipPath: zip, dataDir: d.dataDir }).ok, name).toBe(false);
    }
    expect(hasPendingRestore(d.dataDir)).toBe(false);
  });
});
