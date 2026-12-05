import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ControllerConfig } from "../../src/core/app/config.js";
import { RunManager } from "../../src/core/run/run-manager.js";
import { RunStore } from "../../src/core/run/run-store.js";
import { parseStallConfig } from "../../src/core/run/stall-detector.js";

function tmpConfig(): ControllerConfig {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-stall-"));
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
      allowedTools: ["Agent"],
      agentsFile: path.join(root, "roles.json"),
      systemPromptFile: path.join(root, "coord.md"),
      maxConcurrentSubagents: 3,
      maxSubagentSpawnDepth: 1,
      extraArgs: [],
      research: { allowedTools: ["Agent"], agentsFile: path.join(root, "roles.json"), systemPromptFile: path.join(root, "coord.md"), disallowedTools: [], extraArgs: [], maxRoleCalls: 8 },
      coding: {
        allowedTools: ["Agent"],
        agentsFile: path.join(root, "roles-coding.json"),
        systemPromptFile: path.join(root, "coord-coding.md"),
        settingsFile: path.join(root, "deny.json"),
        disallowedTools: [],
        extraArgs: [],
        maxRoleCalls: 8,
      },
    },
    limits: { maxTurnsCeiling: 100, maxBudgetUsdCeiling: 10 },
    stallWatch: parseStallConfig({ repeatLimit: 3 }),
  } as ControllerConfig;
}

describe("RunManager stall wiring", () => {
  let cfg: ControllerConfig;
  let store: RunStore;
  let mgr: RunManager;
  let fetchFake: ReturnType<typeof vi.fn>;
  let wsEvents: { run_id: string; stored: { event: { type: string; key?: string } } }[];

  const priv = () => mgr as any;
  const toolUse = (n: number) => ({ type: "tool.use", agent_id: "", tool_use_id: `t${n}`, tool: "Read", input_summary: "a.ts", input: { file: "a.ts" } }) as never;

  beforeEach(() => {
    vi.useFakeTimers();
    cfg = tmpConfig();
    store = new RunStore(":memory:");
    fetchFake = vi.fn(async () => new Response("ok", { status: 200 }));
    mgr = new RunManager({
      config: cfg,
      store,
      claudePath: process.execPath,
      claudeArgsPrefix: [],
      env: { ...process.env },
      webhookFetch: fetchFake as unknown as typeof fetch,
    });
    wsEvents = [];
    mgr.on("event", (p: any) => wsEvents.push(p));
    store.createRun({ id: "r1", status: "running", prompt: "p", mode: "single", model: "sonnet", session_id: null, parent_run_id: null, project: "default", claude_version: null, run_dir: cfg.repoRoot });
    priv().active.set("r1", {} as never);
    mgr.setWebhooks(["https://example.com/hook"]);
  });
  afterEach(() => {
    mgr.stopStallWatch();
    vi.useRealTimers();
    store.close();
    fs.rmSync(cfg.repoRoot, { recursive: true, force: true });
  });

  const flush = async () => {
    await vi.advanceTimersByTimeAsync(10);
  };
  const feed = async () => {
    for (let i = 0; i < 6; i++) mgr.onEvent("r1", {} as never, toolUse(i), null);
    await flush();
  };
  const stallNotices = () => wsEvents.filter((e) => e.stored.event.type === "notice" && e.stored.event.key === "stall");

  it("records a stall in the store after identical repeated tool.use", async () => {
    await feed();
    expect(store.getRun("r1")?.stall?.reason).toBe("repeat");
  });

  it("emits exactly one WS stall notice despite further events", async () => {
    await feed();
    expect(stallNotices()).toHaveLength(1);
    mgr.onEvent("r1", {} as never, toolUse(99), null);
    await flush();
    expect(stallNotices()).toHaveLength(1);
  });

  it("sends the webhook once despite repeated ticks and setWebhooks refresh", async () => {
    await feed();
    for (let i = 0; i < 5; i++) priv().stallWatch.tick(Date.now() + 60_000 * (i + 1));
    mgr.setWebhooks(["https://example.com/hook"]);
    mgr.onEvent("r1", {} as never, toolUse(99), null);
    priv().stallWatch.tick(Date.now() + 120_000);
    await flush();
    expect(fetchFake).toHaveBeenCalledTimes(1);
  });

  it("listStalls includes the stalled active run", async () => {
    await feed();
    expect(mgr.listStalls().map((s) => s.run_id)).toEqual(["r1"]);
  });

  it("dismissStall returns true then false and clears the list", async () => {
    await feed();
    expect(mgr.dismissStall("r1")).toBe(true);
    expect(mgr.dismissStall("r1")).toBe(false);
    expect(mgr.listStalls()).toEqual([]);
  });
});
