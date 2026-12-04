import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ControllerConfig } from "../../src/core/app/config.js";
import { startServer, type StartedServer } from "../../src/server/index.js";

const FAKE = path.resolve(__dirname, "..", "..", "fixtures", "fake-claude.mjs");
const TOKEN = "s".repeat(48);
const H = { "x-controller-token": TOKEN };
const TOOLS = ["Agent", "WebSearch", "WebFetch", "Read", "Write"];

const NOW = Date.now();
const start = NOW - 60 * 60_000;
function scanResult(): any {
  const block = {
    start: new Date(start).toISOString(),
    end: new Date(start + 5 * 3600_000).toISOString(),
    firstAt: new Date(start).toISOString(),
    lastAt: new Date(NOW).toISOString(),
    entries: 60,
    total: 60000,
  };
  return {
    byDay: [],
    bySession: [],
    blocks: [block],
    activeBlock: block,
    activeMinutes: Array.from({ length: 60 }, (_, i) => ({ t: start + i * 60_000, tokens: 1000 })),
    remainingMs: 4 * 3600_000,
    skippedLines: 0,
    skippedFiles: 0,
    costIsEstimate: true,
  };
}

let started: StartedServer | null = null;
let root = "";

async function boot(usageScan: () => Promise<any>): Promise<string> {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-statusfc-"));
  fs.mkdirSync(path.join(root, "config"), { recursive: true });
  const config = {
    repoRoot: root,
    claudePath: null,
    models: [{ id: "sonnet", label: "sonnet" }],
    workspaceDir: path.join(root, "workspace"),
    worktreesDir: path.join(root, "workspace", "worktrees"),
    dataDir: path.join(root, "data"),
    server: { host: "127.0.0.1", port: 0, allowedOrigins: [] },
    defaults: {
      authMode: "subscription",
      model: "sonnet",
      maxTurns: 40,
      maxBudgetUsd: 3,
      timeoutMs: 60_000,
      allowedTools: TOOLS,
      agentsFile: path.join(root, "roles.json"),
      systemPromptFile: path.join(root, "coord.md"),
      maxConcurrentSubagents: 3,
      maxSubagentSpawnDepth: 1,
      extraArgs: [],
      research: { allowedTools: TOOLS, agentsFile: path.join(root, "roles.json"), systemPromptFile: path.join(root, "coord.md"), disallowedTools: [], extraArgs: [], maxRoleCalls: 8 },
      coding: {
        allowedTools: ["Agent", "Read", "Grep", "Glob", "Edit", "Write", "Bash(npm test*)"],
        agentsFile: path.join(root, "roles-coding.json"),
        systemPromptFile: path.join(root, "coord-coding.md"),
        settingsFile: path.join(root, "deny.json"),
        disallowedTools: [],
        extraArgs: [],
        maxRoleCalls: 8,
      },
    },
    limits: { maxTurnsCeiling: 100, maxBudgetUsdCeiling: 10 },
    queue: { maxParallel: 3, maxBudgetUsd: 10, replan: { enabled: false }, hotspots: [], automationIntervalMs: 0 },
  } as unknown as ControllerConfig;
  started = await startServer({ config, port: 0, token: TOKEN, claudePath: process.execPath, claudeArgsPrefix: [FAKE], env: { ...process.env }, usageScan });
  return `http://127.0.0.1:${started.policy.port}`;
}

async function status(base: string): Promise<{ code: number; body: any }> {
  const r = await fetch(`${base}/api/status`, { headers: H });
  return { code: r.status, body: await r.json() };
}

afterEach(async () => {
  await started?.close();
  started = null;
  if (root) fs.rmSync(root, { recursive: true, force: true });
  root = "";
});

describe("/api/status usage forecast", () => {
  it("first call is null, then background scan fills usage_forecast", async () => {
    const scan = vi.fn(async () => scanResult());
    const base = await boot(scan);
    const first = await status(base);
    expect(first.code).toBe(200);
    expect(first.body.usage_forecast).toBeNull();
    let body: any = first.body;
    const t0 = Date.now();
    while (body.usage_forecast === null && Date.now() - t0 < 10_000) {
      await new Promise((r) => setTimeout(r, 50));
      body = (await status(base)).body;
    }
    expect(body.usage_forecast).not.toBeNull();
    expect(body.usage_forecast.isEstimate).toBe(true);
    expect(scan).toHaveBeenCalled();
  });

  it("coding_run_median_ms key is present", async () => {
    const base = await boot(async () => scanResult());
    const { code, body } = await status(base);
    expect(code).toBe(200);
    expect("coding_run_median_ms" in body).toBe(true);
    expect(body.coding_run_median_ms === null || typeof body.coding_run_median_ms === "number").toBe(true);
  });

  it("failing usageScan still gives 200 and null", async () => {
    const base = await boot(async () => {
      throw new Error("scan boom");
    });
    expect((await status(base)).code).toBe(200);
    await new Promise((r) => setTimeout(r, 300));
    const { code, body } = await status(base);
    expect(code).toBe(200);
    expect(body.usage_forecast).toBeNull();
  });
});
