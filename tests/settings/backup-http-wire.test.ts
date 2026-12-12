import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { ControllerConfig } from "../../src/core/app/config.js";
import { startServer, type StartedServer } from "../../src/server/index.js";

const TOKEN = "e".repeat(48);

function get(port: number, p: string, token?: string): Promise<{ status: number; json: any }> {
  return new Promise((resolve, reject) => {
    const r = http.request({ host: "127.0.0.1", port, method: "GET", path: p, headers: token ? { "x-controller-token": token } : {} }, (res) => {
      let s = "";
      res.on("data", (c) => (s += c));
      res.on("end", () => {
        let json: any = null;
        try { json = JSON.parse(s); } catch { /* not json */ }
        resolve({ status: res.statusCode ?? 0, json });
      });
    });
    r.on("error", reject);
    r.end();
  });
}

describe("GET /api/backup wired into http.ts", () => {
  let root: string;
  let server: StartedServer;
  let savedLocalAppData: string | undefined;

  beforeAll(async () => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-backup-wire-"));
    savedLocalAppData = process.env["LOCALAPPDATA"];
    process.env["LOCALAPPDATA"] = path.join(root, "local");
    const dir = path.join(root, "r");
    const cfg = {
      repoRoot: dir, claudePath: null, models: [{ id: "sonnet", label: "sonnet" }],
      workspaceDir: path.join(dir, "ws"), worktreesDir: path.join(dir, "ws", "worktrees"), dataDir: path.join(dir, "data"),
      server: { host: "127.0.0.1", port: 0, allowedOrigins: [] },
      defaults: {
        authMode: "subscription", model: "sonnet", maxTurns: 40, maxBudgetUsd: 3, timeoutMs: 60_000, allowedTools: ["Agent"],
        agentsFile: path.join(dir, "roles.json"), systemPromptFile: path.join(dir, "coord.md"), maxConcurrentSubagents: 3, maxSubagentSpawnDepth: 1, extraArgs: [],
        research: { allowedTools: ["Agent"], agentsFile: path.join(dir, "roles.json"), systemPromptFile: path.join(dir, "coord.md"), disallowedTools: [], extraArgs: [], maxRoleCalls: 8 },
        coding: { allowedTools: ["Agent"], agentsFile: path.join(dir, "rc.json"), systemPromptFile: path.join(dir, "cc.md"), settingsFile: path.join(dir, "deny.json"), disallowedTools: [], extraArgs: [], maxRoleCalls: 8 },
      },
      limits: { maxTurnsCeiling: 100, maxBudgetUsdCeiling: 10 },
    } as unknown as ControllerConfig;
    server = await startServer({ config: cfg, port: 0, token: TOKEN });
  });

  afterAll(async () => {
    await server.close();
    if (savedLocalAppData === undefined) delete process.env["LOCALAPPDATA"];
    else process.env["LOCALAPPDATA"] = savedLocalAppData;
    fs.rmSync(root, { recursive: true, force: true });
  });

  it("rejects without token", async () => {
    const r = await get(server.policy.port, "/api/backup");
    expect([401, 403]).toContain(r.status);
  });

  it("returns 200 with backups when token is given", async () => {
    const r = await get(server.policy.port, "/api/backup", TOKEN);
    expect(r.status).toBe(200);
    expect(Array.isArray(r.json.backups)).toBe(true);
  });
});
