import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { ControllerConfig } from "../../src/core/app/config.js";
import { parseStallConfig } from "../../src/core/run/stall-detector.js";
import { startServer, type StartedServer } from "../../src/server/index.js";

const TOKEN = "s".repeat(48);
const H = { "x-controller-token": TOKEN, "content-type": "application/json" };

let started: StartedServer;
let base: string;
let root: string;

function mkConfig(dir: string): ControllerConfig {
  return {
    repoRoot: dir,
    claudePath: null,
    models: [{ id: "sonnet", label: "sonnet" }],
    workspaceDir: path.join(dir, "ws"),
    worktreesDir: path.join(dir, "ws", "worktrees"),
    dataDir: path.join(dir, "data"),
    server: { host: "127.0.0.1", port: 0, allowedOrigins: [] },
    defaults: {
      authMode: "subscription",
      model: "sonnet",
      maxTurns: 40,
      maxBudgetUsd: 3,
      timeoutMs: 60_000,
      allowedTools: ["Agent"],
      agentsFile: path.join(dir, "roles.json"),
      systemPromptFile: path.join(dir, "coord.md"),
      maxConcurrentSubagents: 3,
      maxSubagentSpawnDepth: 1,
      extraArgs: [],
      research: { allowedTools: ["Agent"], agentsFile: path.join(dir, "roles.json"), systemPromptFile: path.join(dir, "coord.md"), disallowedTools: [], extraArgs: [], maxRoleCalls: 8 },
      coding: {
        allowedTools: ["Agent"],
        agentsFile: path.join(dir, "roles-coding.json"),
        systemPromptFile: path.join(dir, "coord-coding.md"),
        settingsFile: path.join(dir, "deny.json"),
        disallowedTools: [],
        extraArgs: [],
        maxRoleCalls: 8,
      },
    },
    limits: { maxTurnsCeiling: 100, maxBudgetUsdCeiling: 10 },
    stallWatch: parseStallConfig({ repeatLimit: 3 }),
  } as ControllerConfig;
}

function seedRunning(id: string): void {
  started.manager.store.createRun({ id, status: "running", prompt: "p", mode: "single", model: "sonnet", session_id: null, parent_run_id: null, project: "default", claude_version: null, run_dir: root });
  (started.manager as unknown as { active: Map<string, unknown> }).active.set(id, {});
}

function makeStall(id: string): void {
  for (let i = 0; i < 6; i++) {
    started.manager.onEvent(id, {} as never, { type: "tool.use", agent_id: "", tool_use_id: `t${i}`, tool: "Read", input_summary: "a.ts", input: { file: "a.ts" } } as never, null);
  }
  expect(started.manager.store.getRun(id)?.stall?.reason).toBe("repeat");
}

const post = (id: string) => fetch(`${base}/api/runs/${id}/stall/dismiss`, { method: "POST", headers: H, body: "{}" });

beforeAll(async () => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-stallapi-"));
  started = await startServer({ config: mkConfig(root), port: 0, token: TOKEN, claudePath: process.execPath, claudeArgsPrefix: [], env: { ...process.env }, openDirectory: () => undefined });
  base = `http://127.0.0.1:${started.policy.port}`;
});

afterAll(async () => {
  started.manager.stopStallWatch();
  await started.close();
  fs.rmSync(root, { recursive: true, force: true });
});

describe("stall dismiss API", () => {
  it("POST on a running run that is not stalled is 409 not_stalled", async () => {
    seedRunning("ns1");
    const res = await post("ns1");
    expect(res.status).toBe(409);
    const body = (await res.json()) as { error: string; message: string };
    expect(body.error).toBe("not_stalled");
    expect(body.message.length).toBeGreaterThan(0);
  });

  it("POST on a stalled run is 200 {ok:true}, then 409 the second time", async () => {
    seedRunning("st1");
    makeStall("st1");
    const first = await post("st1");
    expect(first.status).toBe(200);
    expect(await first.json()).toEqual({ ok: true });
    const second = await post("st1");
    expect(second.status).toBe(409);
    expect(((await second.json()) as { error: string }).error).toBe("not_stalled");
  });

  it("POST on an unknown run is 404", async () => {
    const res = await post("does-not-exist");
    expect(res.status).toBe(404);
  });
});
