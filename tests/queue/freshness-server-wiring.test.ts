import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ControllerConfig } from "../../src/core/app/config.js";
import { FRESHNESS_DEFAULTS } from "../../src/core/git/branch-freshness-types.js";
import { startServer, type StartedServer } from "../../src/server/index.js";

const hoisted = vi.hoisted(() => ({
  calls: [] as Array<{ intervalMs: number; stop: ReturnType<typeof import("vitest").vi.fn> }>,
}));

vi.mock("../../src/server/freshness-setup.js", async (importOriginal) => {
  const orig = await importOriginal<typeof import("../../src/server/freshness-setup.js")>();
  return {
    ...orig,
    setupFreshnessWatcher: vi.fn((manager: Parameters<typeof orig.setupFreshnessWatcher>[0], intervalMs: number) => {
      const watcher = orig.setupFreshnessWatcher(manager, intervalMs);
      const stop = vi.spyOn(watcher, "stop");
      hoisted.calls.push({ intervalMs, stop });
      return watcher;
    }),
  };
});

const FAKE = path.resolve(__dirname, "..", "..", "fixtures", "fake-claude.mjs");
const TOKEN = "c".repeat(48);
const TOOLS = ["Agent", "WebSearch", "WebFetch", "Read", "Write"];

let root: string;
let started: StartedServer | null;

function makeConfig(): ControllerConfig {
  return {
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
        allowedTools: ["Agent", "Read"],
        agentsFile: path.join(root, "roles-coding.json"),
        systemPromptFile: path.join(root, "coord-coding.md"),
        settingsFile: path.join(root, "deny.json"),
        disallowedTools: [],
        extraArgs: ["--setting-sources", "project"],
        maxRoleCalls: 8,
      },
    },
    limits: { maxTurnsCeiling: 100, maxBudgetUsdCeiling: 10 },
    queue: { maxParallel: 3, maxBudgetUsd: 10, replan: { enabled: false }, hotspots: [] },
    automation: { enabled: false, maxRetries: 0, schedule: null, webhooks: [] },
  } as unknown as ControllerConfig;
}

async function start(extra: { freshnessIntervalMs?: number }): Promise<StartedServer> {
  started = await startServer({
    config: makeConfig(),
    port: 0,
    token: TOKEN,
    claudePath: process.execPath,
    claudeArgsPrefix: [FAKE],
    automationIntervalMs: 0,
    ...extra,
  });
  return started;
}

beforeEach(() => {
  hoisted.calls.length = 0;
  started = null;
  root = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-freshwire-"));
  fs.mkdirSync(path.join(root, "config"), { recursive: true });
});

afterEach(async () => {
  if (started) await started.close().catch(() => undefined);
  fs.rmSync(root, { recursive: true, force: true });
});

describe("freshness watcher server wiring", () => {
  it("passes freshnessIntervalMs and stops the watcher exactly once on close", async () => {
    const s = await start({ freshnessIntervalMs: 60000 });
    expect(hoisted.calls).toHaveLength(1);
    const call = hoisted.calls[0]!;
    expect(call.intervalMs).toBe(60000);
    expect(call.stop).not.toHaveBeenCalled();
    await s.close();
    started = null;
    expect(call.stop).toHaveBeenCalledTimes(1);
  });

  it("0 disables the timer and close does not throw", async () => {
    const s = await start({ freshnessIntervalMs: 0 });
    expect(hoisted.calls).toHaveLength(1);
    expect(hoisted.calls[0]!.intervalMs).toBe(0);
    await expect(s.close()).resolves.toBeUndefined();
    started = null;
  });

  it("defaults to FRESHNESS_DEFAULTS.intervalMs and stops on close", async () => {
    const s = await start({});
    expect(hoisted.calls).toHaveLength(1);
    const call = hoisted.calls[0]!;
    expect(call.intervalMs).toBe(FRESHNESS_DEFAULTS.intervalMs);
    await s.close();
    started = null;
    expect(call.stop).toHaveBeenCalledTimes(1);
  });

  it("server source creates and stops the watcher", () => {
    const src = fs.readFileSync(path.resolve(__dirname, "..", "..", "src", "server", "index.ts"), "utf8");
    expect(src).toContain("setupFreshnessWatcher");
    expect(src).toContain("freshness.stop()");
  });
});
