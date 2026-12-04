import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { ControllerConfig } from "../../src/core/app/config.js";
import { runGit } from "../../src/core/git/git.js";
import type { CheckRunner } from "../../src/core/queue/integrate-preflight.js";
import type { QueueStatus } from "../../src/core/queue/queue-store.js";
import { RunManager } from "../../src/core/run/run-manager.js";
import { RunStore } from "../../src/core/run/run-store.js";

const FAKE = path.resolve(__dirname, "..", "..", "fixtures", "fake-claude.mjs");
const FIX_COMMIT = path.resolve(__dirname, "..", "..", "fixtures", "real-coding-commit.stream.jsonl");
const PREAMBLE_SRC = path.resolve(__dirname, "..", "..", "config", "queue-preamble.md");
const RESEARCH_TOOLS = ["Agent", "WebSearch", "WebFetch", "Read", "Write"];
const PROJECT = "spike";
const IDEA = "idea-A";

function makeRepo(root: string): string {
  const r = path.join(root, "target-repo");
  fs.mkdirSync(r, { recursive: true });
  const g = (args: string[]) => {
    const res = runGit(r, args);
    if (res.code !== 0) throw new Error(res.stderr);
    return res.stdout.trim();
  };
  g(["init", "-b", "main"]);
  g(["config", "core.autocrlf", "false"]);
  g(["config", "user.name", "Test User"]);
  g(["config", "user.email", "test@example.com"]);
  fs.writeFileSync(path.join(r, "README.md"), "# target\n");
  fs.writeFileSync(path.join(r, "package.json"), JSON.stringify({ scripts: { typecheck: "x", test: "y" } }));
  g(["add", "-A"]);
  g(["commit", "-m", "init"]);
  return r;
}

function tmpConfig(): ControllerConfig {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-qidea-"));
  fs.mkdirSync(path.join(root, "config"), { recursive: true });
  fs.copyFileSync(PREAMBLE_SRC, path.join(root, "config", "queue-preamble.md"));
  return {
    repoRoot: root,
    claudePath: null,
    models: [{ id: "haiku", label: "haiku" }, { id: "sonnet", label: "sonnet" }],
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
      allowedTools: RESEARCH_TOOLS,
      agentsFile: path.join(root, "roles.json"),
      systemPromptFile: path.join(root, "coord.md"),
      maxConcurrentSubagents: 3,
      maxSubagentSpawnDepth: 1,
      extraArgs: [],
      research: { allowedTools: RESEARCH_TOOLS, agentsFile: path.join(root, "roles.json"), systemPromptFile: path.join(root, "coord.md"), disallowedTools: [], extraArgs: [], maxRoleCalls: 8 },
      coding: {
        allowedTools: ["Agent", "Read", "Grep", "Glob", "Edit", "Write", "Bash(npm test*)"],
        agentsFile: path.join(root, "roles-coding.json"),
        systemPromptFile: path.join(root, "coord-coding.md"),
        settingsFile: path.join(root, "deny.json"),
        disallowedTools: ["Bash(git push*)", "Bash(git reset --hard*)", "Bash(rm -rf *)"],
        extraArgs: ["--setting-sources", "project"],
        maxRoleCalls: 8,
      },
    },
    limits: { maxTurnsCeiling: 100, maxBudgetUsdCeiling: 10 },
    queue: { integratePreflight: true, maxParallel: 2, maxBudgetUsd: 10, replan: { enabled: false }, hotspots: [], splitter: { webSearch: true, maxWebCalls: 20 } },
  } as unknown as ControllerConfig;
}

describe("integrate preflight (opt-in)", () => {
  let cfg: ControllerConfig;
  let store: RunStore;
  let mgr: RunManager;

  function setup(): void {
    cfg = tmpConfig();
    store = new RunStore(":memory:");
    const repo = makeRepo(cfg.repoRoot);
    store.upsertProject({ name: PROJECT, repo_path: repo, base_branch: "main", allowed_commands: [] });
    mgr = new RunManager({
      config: cfg, store, claudePath: process.execPath, claudeArgsPrefix: [FAKE],
      env: { ...process.env, FAKE_CLAUDE_FIXTURE: FIX_COMMIT, FAKE_CLAUDE_GIT_COMMIT: "1" },
    });
  }
  function approved(id: string, dependsOn: string[] = [], auto?: "integrate"): void {
    mgr.queue.addCommands(PROJECT, [{ id, title: id, body: `Làm ${id}`, dependsOn, files: [`src/${id}.ts`], sourceRef: IDEA, ...(auto ? { auto } : {}) }], { hasRepo: true });
    mgr.queue.transition(PROJECT, id, "đã duyệt");
  }
  async function waitStatus(id: string, want: QueueStatus, timeoutMs = 30_000): Promise<void> {
    const t0 = Date.now();
    while (Date.now() - t0 < timeoutMs) {
      if (mgr.queue.get(PROJECT, id)?.status === want) return;
      await new Promise((r) => setTimeout(r, 50));
    }
    throw new Error(`Lệnh ${id} không tới "${want}" (đang "${mgr.queue.get(PROJECT, id)?.status}")`);
  }
  const runner = (code: number, calls: string[]): CheckRunner => async (name) => { calls.push(name); return { code, tail: code === 0 ? "ok" : "src/x.ts(1,1): error TS2304: Cannot find name 'q'", ms: 1, timedOut: false }; };

  afterEach(() => {
    store.close();
    fs.rmSync(cfg.repoRoot, { recursive: true, force: true });
  });

  it("all checks green: integrate is done WITHOUT an agent run, on the dependency's branch", async () => {
    setup();
    approved("t1");
    const r1 = await mgr.startQueuedCommand(PROJECT, "t1", { unlockMode: "runAll", ideaRef: IDEA });
    await mgr.waitFor(r1.id);
    await waitStatus("t1", "đã commit");
    approved("integ", ["t1"], "integrate");
    const calls: string[] = [];
    (mgr as unknown as { queueRuns: { preflightRunner: CheckRunner } }).queueRuns.preflightRunner = runner(0, calls);
    const runsBefore = store.listRuns({}).length;
    await mgr.startQueuedCommand(PROJECT, "integ", { unlockMode: "runAll", ideaRef: IDEA });
    await waitStatus("integ", "đã commit");
    expect(calls).toEqual(["typecheck", "test"]); // only the scripts the repo has, in order
    expect(store.listRuns({}).length).toBe(runsBefore); // no new run
    expect(mgr.queue.get(PROJECT, "integ")!.branch).toBe(mgr.queue.get(PROJECT, "t1")!.branch);
  });

  it("a failing check starts the agent with the failure in its prompt, and the command follows that run", async () => {
    setup();
    approved("t1");
    const r1 = await mgr.startQueuedCommand(PROJECT, "t1", { unlockMode: "runAll", ideaRef: IDEA });
    await mgr.waitFor(r1.id);
    await waitStatus("t1", "đã commit");
    approved("integ", ["t1"], "integrate");
    const calls: string[] = [];
    (mgr as unknown as { queueRuns: { preflightRunner: CheckRunner } }).queueRuns.preflightRunner = runner(1, calls);
    const dep = mgr.queue.get(PROJECT, "t1")!;
    await mgr.startQueuedCommand(PROJECT, "integ", { unlockMode: "runAll", ideaRef: IDEA });
    // the command is "đang chạy" and then follows the agent run it started
    const t0 = Date.now();
    while (Date.now() - t0 < 30_000 && (mgr.queue.get(PROJECT, "integ")!.runId === dep.runId)) await new Promise((r) => setTimeout(r, 50));
    const integ = mgr.queue.get(PROJECT, "integ")!;
    expect(integ.runId).not.toBe(dep.runId);
    expect(calls).toEqual(["typecheck"]); // stops at the first failure
    const run = store.getRun(integ.runId!)!;
    expect(run.prompt).toContain("npm run typecheck: LỖI");
    expect(run.prompt).toContain("Cannot find name");
    await mgr.waitFor(run.id);
    await waitStatus("integ", "đã commit");
  });

  it("a check that cannot run at all (no scripts) does not skip the agent", async () => {
    setup(); // afterEach closes the store
    const { runPreflight } = await import("../../src/core/queue/integrate-preflight.js");
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-pf-"));
    const res = await runPreflight(dir, async () => ({ code: 0, tail: "", ms: 1, timedOut: false }));
    expect(res.ok).toBe(false);
    fs.rmSync(dir, { recursive: true, force: true });
  });
});
