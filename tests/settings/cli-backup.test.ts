import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { applyPendingRestoreOnStart, isServerListening, runBackupCommand, runRestoreCommand, type BackupContext } from "../../src/cli-backup.js";
import { hasPendingRestore } from "../../src/core/app/backup-apply.js";
import { backupFileName } from "../../src/core/app/backup-types.js";
import { RunStore } from "../../src/core/run/run-store.js";

const dirs: string[] = [];
const stores: RunStore[] = [];
afterEach(() => {
  for (const s of stores.splice(0)) s.close();
  for (const d of dirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
});

function setup(): { ctx: BackupContext; lines: string[]; errs: string[]; backupDir: string } {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-cli-backup-"));
  dirs.push(root);
  const dataDir = path.join(root, "data");
  fs.mkdirSync(dataDir, { recursive: true });
  const store = new RunStore(path.join(dataDir, "controller.db"));
  stores.push(store);
  const env = { LOCALAPPDATA: path.join(root, "local"), TNF_CONFIG: path.join(root, "controller.json") } as NodeJS.ProcessEnv;
  const lines: string[] = [];
  const errs: string[] = [];
  const ctx: BackupContext = {
    config: { dataDir, repoRoot: root, server: { port: 1 } } as BackupContext["config"],
    env,
    appVersion: "0.0.0-test",
    out: (l) => lines.push(l),
    err: (l) => errs.push(l),
  };
  return { ctx, lines, errs, backupDir: path.join(root, "local", "TNF", "Controller", "backups") };
}

function fake(dir: string, i: number): string {
  fs.mkdirSync(dir, { recursive: true });
  const name = backupFileName(new Date(2026, 0, 1, 10, i, 0).getTime(), "backup");
  fs.writeFileSync(path.join(dir, name), "x");
  return name;
}

describe("runBackupCommand", () => {
  it("(a) creates one file and prints path and privacy warning", async () => {
    const { ctx, lines, backupDir } = setup();
    expect(await runBackupCommand([], ctx)).toBe(0);
    const files = fs.readdirSync(backupDir);
    expect(files).toHaveLength(1);
    const text = lines.join("\n");
    expect(text).toContain(path.join(backupDir, files[0]!));
    expect(text).toContain("prompt và lịch sử");
  });

  it("(b) --list prints names", async () => {
    const { ctx, lines, backupDir } = setup();
    const a = fake(backupDir, 1);
    const b = fake(backupDir, 2);
    expect(await runBackupCommand(["--list"], ctx)).toBe(0);
    const text = lines.join("\n");
    expect(text).toContain(a);
    expect(text).toContain(b);
    expect(text.indexOf(b)).toBeLessThan(text.indexOf(a));
  });

  it("(b2) --list with no backups says so", async () => {
    const { ctx, lines } = setup();
    expect(await runBackupCommand(["--list"], ctx)).toBe(0);
    expect(lines.join("\n")).toContain("Không có bản sao lưu");
  });

  it("(c) --keep 1 leaves one regular backup", async () => {
    const { ctx, backupDir } = setup();
    fake(backupDir, 1);
    fake(backupDir, 2);
    fake(backupDir, 3);
    expect(await runBackupCommand(["--keep", "1"], ctx)).toBe(0);
    expect(fs.readdirSync(backupDir)).toHaveLength(1);
  });

  it("(d) --keep abc returns non-zero", async () => {
    const { ctx, errs, backupDir } = setup();
    expect(await runBackupCommand(["--keep", "abc"], ctx)).toBe(2);
    expect(errs.length).toBeGreaterThan(0);
    expect(fs.existsSync(backupDir)).toBe(false);
  });
});

function makeBackup(s: ReturnType<typeof setup>): string {
  const settings = path.join(s.ctx.config.dataDir, "app-settings.json");
  fs.writeFileSync(settings, '{"v":1}');
  return settings;
}

async function backupAndClose(s: ReturnType<typeof setup>): Promise<{ name: string; settings: string }> {
  const settings = makeBackup(s);
  expect(await runBackupCommand([], s.ctx)).toBe(0);
  const name = fs.readdirSync(s.backupDir)[0]!;
  for (const st of stores.splice(0)) st.close();
  fs.writeFileSync(settings, '{"v":2}');
  return { name, settings };
}

describe("runRestoreCommand", () => {
  it("(f) server listening: only stages, live files unchanged", async () => {
    const s = setup();
    const { name, settings } = await backupAndClose(s);
    const dbBefore = fs.readFileSync(path.join(s.ctx.config.dataDir, "controller.db"));
    s.ctx.isListening = async () => true;
    expect(await runRestoreCommand([name, "--yes"], s.ctx)).toBe(0);
    expect(fs.readFileSync(path.join(s.ctx.config.dataDir, "controller.db")).equals(dbBefore)).toBe(true);
    expect(fs.readFileSync(settings, "utf8")).toBe('{"v":2}');
    expect(hasPendingRestore(s.ctx.config.dataDir)).toBe(true);
    expect(s.lines.join("\n")).toContain("khởi động lại server");
  });

  it("(g) server not running: applies now and creates prerestore", async () => {
    const s = setup();
    const { name, settings } = await backupAndClose(s);
    s.ctx.isListening = async () => false;
    expect(await runRestoreCommand([name, "--yes"], s.ctx)).toBe(0);
    expect(fs.readFileSync(settings, "utf8")).toBe('{"v":1}');
    expect(hasPendingRestore(s.ctx.config.dataDir)).toBe(false);
    expect(fs.readdirSync(s.backupDir).some((f) => f.startsWith("tnf-prerestore-"))).toBe(true);
  });

  it("(h) no --yes and confirm false: nothing happens, exit 1", async () => {
    const s = setup();
    const { name } = await backupAndClose(s);
    s.ctx.confirm = async () => false;
    s.ctx.isListening = async () => false;
    expect(await runRestoreCommand([name], s.ctx)).toBe(1);
    expect(hasPendingRestore(s.ctx.config.dataDir)).toBe(false);
    expect(fs.readdirSync(s.backupDir).some((f) => f.startsWith("tnf-prerestore-"))).toBe(false);
  });

  it("(i) accepts a file path and a fresh machine without controller.db", async () => {
    const s = setup();
    const { name } = await backupAndClose(s);
    const zip = path.join(s.backupDir, name);
    fs.rmSync(path.join(s.ctx.config.dataDir, "controller.db"), { force: true });
    s.ctx.isListening = async () => false;
    expect(await runRestoreCommand([zip, "--yes"], s.ctx)).toBe(0);
    expect(fs.existsSync(path.join(s.ctx.config.dataDir, "controller.db"))).toBe(true);
  });

  it("(j) invalid name returns 2", async () => {
    const s = setup();
    expect(await runRestoreCommand(["nope", "--yes"], s.ctx)).toBe(2);
  });
});

describe("applyPendingRestoreOnStart", () => {
  it("(k) no pending returns 0; pending is applied", async () => {
    const s = setup();
    expect(applyPendingRestoreOnStart(s.ctx)).toBe(0);
    const { name, settings } = await backupAndClose(s);
    s.ctx.isListening = async () => true;
    await runRestoreCommand([name, "--yes"], s.ctx);
    expect(applyPendingRestoreOnStart(s.ctx)).toBe(0);
    expect(fs.readFileSync(settings, "utf8")).toBe('{"v":1}');
    expect(hasPendingRestore(s.ctx.config.dataDir)).toBe(false);
  });

  it("(l) failing pending returns non-zero with removal hint", () => {
    const s = setup();
    const pend = path.join(s.ctx.config.dataDir, "restore-pending");
    fs.mkdirSync(pend, { recursive: true });
    fs.writeFileSync(path.join(pend, "pending.json"), "not json");
    expect(applyPendingRestoreOnStart(s.ctx)).toBe(1);
    expect(s.errs.join("\n")).toContain(pend);
  });
});

describe("isServerListening", () => {
  it("(e) true while listening, false after close", async () => {
    const server = net.createServer();
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    const port = (server.address() as net.AddressInfo).port;
    expect(await isServerListening(port)).toBe(true);
    await new Promise<void>((r) => server.close(() => r()));
    expect(await isServerListening(port)).toBe(false);
  });
});
