import fs from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { BACKUP_FORMAT_VERSION, DB_SCHEMA_VERSION } from "../../src/core/app/backup-types.js";
import { buildZip } from "../../src/core/app/zip.js";
import { RunStore } from "../../src/core/run/run-store.js";
import type { ApiContext } from "../../src/server/api-context.js";
import { handleBackupRoutes } from "../../src/server/routes/backup.js";

const GOOD = "tnf-backup-20200101-000000.zip";
const NEWER = "tnf-backup-20200102-000000.zip";

let root: string;
let dataDir: string;
let backupDir: string;
let store: RunStore;
let server: http.Server;
let base: string;
let savedLocalAppData: string | undefined;
let savedConfig: string | undefined;

const manifest = (schemaVersion: number) =>
  Buffer.from(JSON.stringify({ formatVersion: BACKUP_FORMAT_VERSION, schemaVersion, appVersion: "0.0.0", createdAt: 1, kind: "backup", files: ["app-settings.json"] }));
const writeZip = (name: string, schemaVersion: number) =>
  fs.writeFileSync(path.join(backupDir, name), buildZip([{ name: "manifest.json", data: manifest(schemaVersion) }, { name: "app-settings.json", data: Buffer.from("{}") }]));

beforeAll(async () => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-backup-api-"));
  dataDir = path.join(root, "data");
  fs.mkdirSync(dataDir, { recursive: true });
  savedLocalAppData = process.env["LOCALAPPDATA"];
  savedConfig = process.env["TNF_CONFIG"];
  process.env["LOCALAPPDATA"] = path.join(root, "local");
  process.env["TNF_CONFIG"] = path.join(root, "controller.json");
  fs.writeFileSync(process.env["TNF_CONFIG"], "{}");
  backupDir = path.join(process.env["LOCALAPPDATA"], "TNF", "Controller", "backups");
  fs.mkdirSync(backupDir, { recursive: true });
  store = new RunStore(path.join(dataDir, "controller.db"));
  const manager = { store, config: { dataDir, repoRoot: root }, isActive: () => false };
  const ctx = { manager, store, opts: {} } as unknown as ApiContext;
  server = http.createServer((req, res) => {
    void handleBackupRoutes(ctx, req, res, new URL(req.url ?? "/", "http://x")).then(() => {
      if (!res.writableEnded) {
        res.writeHead(404);
        res.end();
      }
    });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(async () => {
  await new Promise((r) => server.close(r));
  store.close();
  if (savedLocalAppData === undefined) delete process.env["LOCALAPPDATA"];
  else process.env["LOCALAPPDATA"] = savedLocalAppData;
  if (savedConfig === undefined) delete process.env["TNF_CONFIG"];
  else process.env["TNF_CONFIG"] = savedConfig;
  fs.rmSync(root, { recursive: true, force: true });
});

const call = (method: string, url: string, body?: unknown) =>
  fetch(base + url, { method, ...(body !== undefined ? { headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : {}) });
const restore = (body: unknown) => call("POST", "/api/backup/restore", body);
const pendingDir = () => path.join(dataDir, "restore-pending");

describe("backup API", () => {
  it("POST /api/backup creates a zip without exposing path", async () => {
    const r = await call("POST", "/api/backup");
    expect(r.status).toBe(200);
    const b = (await r.json()) as { backup: Record<string, unknown>; rotated: string[] };
    expect(b.backup["path"]).toBeUndefined();
    expect(b.backup["kind"]).toBe("backup");
    expect(Array.isArray(b.rotated)).toBe(true);
    expect(fs.existsSync(path.join(backupDir, b.backup["name"] as string))).toBe(true);
  });
  it("GET /api/backup lists dir, backups and warning with no path", async () => {
    const r = await call("GET", "/api/backup");
    expect(r.status).toBe(200);
    const b = (await r.json()) as { dir: string; backups: Record<string, unknown>[]; warning: string };
    expect(b.dir).toBe(backupDir);
    expect(b.backups.length).toBeGreaterThan(0);
    for (const x of b.backups) expect("path" in x).toBe(false);
    expect(b.warning).toMatch(/riêng tư/);
  });
  it("restore without confirm is 400 confirm_required", async () => {
    const r = await restore({ name: GOOD });
    expect(r.status).toBe(400);
    expect(((await r.json()) as { error: string }).error).toBe("confirm_required");
  });
  it("restore rejects traversal names and names not in the list", async () => {
    for (const name of ["../x.zip", "..\\x.zip", "tnf-backup-20300101-000000.zip", 5]) {
      const r = await restore({ confirm: true, name });
      expect(r.status).toBe(400);
      expect(((await r.json()) as { error: string }).error).toBe("bad_name");
    }
  });
  it("restore is 409 still_running when a run is running and creates no restore-pending", async () => {
    writeZip(GOOD, DB_SCHEMA_VERSION);
    store.createRun({ id: "busy-1", status: "running", prompt: "p", mode: "coding", model: "sonnet", session_id: null, parent_run_id: null, project: "default", claude_version: null, run_dir: root, kind: "research" });
    const r = await restore({ confirm: true, name: GOOD });
    expect(r.status).toBe(409);
    expect(((await r.json()) as { error: string }).error).toBe("still_running");
    expect(fs.existsSync(pendingDir())).toBe(false);
    store.updateRun("busy-1", { status: "done" });
  });
  it("newer schema is 422 schema_newer", async () => {
    writeZip(NEWER, DB_SCHEMA_VERSION + 1);
    const r = await restore({ confirm: true, name: NEWER });
    expect(r.status).toBe(422);
    expect(((await r.json()) as { code: string }).code).toBe("schema_newer");
    expect(fs.existsSync(pendingDir())).toBe(false);
  });
  it("success stages the restore", async () => {
    const r = await restore({ confirm: true, name: GOOD });
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ staged: true, restartRequired: true });
    expect(fs.existsSync(path.join(pendingDir(), "pending.json"))).toBe(true);
  });
});
