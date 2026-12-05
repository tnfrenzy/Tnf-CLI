import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ControllerConfig } from "../../src/core/app/config.js";
import type { CliRunner } from "../../src/core/run/providers/types.js";
import { RunManager } from "../../src/core/run/run-manager.js";
import { RunStore } from "../../src/core/run/run-store.js";

const runner = { parser: { totalUsage: { input: 0, output: 0, cache_read: 0, cache_write: 0 }, agents: new Map() } } as unknown as CliRunner;
const delta = (text: string) => ({ type: "text.delta", agent_id: "a", text }) as never;

function tmpConfig(): ControllerConfig {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-delta-"));
  return {
    repoRoot: root, claudePath: null, models: [{ id: "sonnet", label: "sonnet" }],
    workspaceDir: path.join(root, "workspace"), worktreesDir: path.join(root, "workspace", "worktrees"), dataDir: path.join(root, "data"),
    server: { host: "127.0.0.1", port: 0, allowedOrigins: [] },
    defaults: { authMode: "subscription", model: "sonnet", maxTurns: 40, maxBudgetUsd: 3, timeoutMs: 60_000, allowedTools: ["Agent"], agentsFile: path.join(root, "r.json"), systemPromptFile: path.join(root, "c.md"), maxConcurrentSubagents: 3, maxSubagentSpawnDepth: 1, extraArgs: [],
      research: { allowedTools: ["Agent"], agentsFile: path.join(root, "r.json"), systemPromptFile: path.join(root, "c.md"), disallowedTools: [], extraArgs: [], maxRoleCalls: 8 },
      coding: { allowedTools: ["Agent"], agentsFile: path.join(root, "rc.json"), systemPromptFile: path.join(root, "cc.md"), settingsFile: path.join(root, "d.json"), disallowedTools: [], extraArgs: [], maxRoleCalls: 8 } },
    limits: { maxTurnsCeiling: 100, maxBudgetUsdCeiling: 10 },
  } as ControllerConfig;
}

describe("RunManager delta buffering", () => {
  let cfg: ControllerConfig;
  let store: RunStore;
  let mgr: RunManager;
  const make = (opts: { deltaWindowMs?: number } = {}) => {
    mgr = new RunManager({ config: cfg, store, claudePath: process.execPath, claudeArgsPrefix: [], env: { ...process.env }, ...opts });
    store.createRun({ id: "r1", status: "running", prompt: "p", mode: "single", model: "sonnet", session_id: null, parent_run_id: null, project: "default", claude_version: null, run_dir: cfg.repoRoot });
  };
  beforeEach(() => {
    vi.useFakeTimers();
    cfg = tmpConfig();
    store = new RunStore(":memory:");
  });
  afterEach(() => {
    mgr.stopStallWatch();
    vi.useRealTimers();
    store.close();
    fs.rmSync(cfg.repoRoot, { recursive: true, force: true });
  });
  const texts = () => store.getEvents("r1").map((e) => (e.event as { text?: string }).text);

  it("after a few deltas, flushEvents makes getEvents see ONE merged delta", () => {
    make();
    for (const t of ["a", "b", "c"]) mgr.onEvent("r1", runner, delta(t), null);
    expect(texts()).toEqual([]);
    mgr.flushEvents("r1");
    expect(texts()).toEqual(["abc"]);
  });

  it("deltaWindowMs: 0 writes every delta at once (old behaviour)", () => {
    make({ deltaWindowMs: 0 });
    for (const t of ["a ", "b "]) mgr.onEvent("r1", runner, delta(t), null);
    expect(texts()).toEqual(["a ", "b "]);
  });

  it("the default window writes the buffer by itself within two windows (a safe-tail is held once)", async () => {
    make();
    mgr.onEvent("r1", runner, delta("x"), null);
    expect(texts()).toEqual([]);
    await vi.advanceTimersByTimeAsync(400);
    expect(texts()).toEqual(["x"]);
  });

  it("flushAllEvents writes every run's buffer and tolerates a closed DB", () => {
    make();
    mgr.onEvent("r1", runner, delta("z"), null);
    mgr.flushAllEvents();
    expect(texts()).toEqual(["z"]);
    mgr.onEvent("r1", runner, delta("late"), null);
    store.close();
    expect(() => mgr.flushAllEvents()).not.toThrow();
    store = new RunStore(":memory:"); // afterEach closes whatever store is current
  });

  it("a stall notice never overtakes text still in the buffer (it gets a larger seq)", () => {
    make();
    mgr.onEvent("r1", runner, delta("before-notice"), null);
    (mgr as any).stallWatch.host.appendNotice("r1", "run bị kẹt");
    const rows = store.getEvents("r1");
    expect(rows.map((e) => e.event.type)).toEqual(["text.delta", "notice"]);
    expect(rows[0]!.seq).toBeLessThan(rows[1]!.seq);
  });
});
