import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { ControllerConfig } from "../../src/core/app/config.js";
import type { BranchFreshness } from "../../src/core/git/branch-freshness-types.js";
import { runGit } from "../../src/core/git/git.js";
import { startServer, type StartedServer } from "../../src/server/index.js";

const FAKE = path.resolve(__dirname, "..", "..", "fixtures", "fake-claude.mjs");
const FIX = path.resolve(__dirname, "..", "..", "fixtures", "real-coding-commit.stream.jsonl");
const TOKEN = "r".repeat(48);
const H = { "x-controller-token": TOKEN };
const TOOLS = ["Agent", "WebSearch", "WebFetch", "Read", "Write"];
const PROJECT = "rmf";

let started: StartedServer;
let base: string;
let root: string;

function makeRepo(dir: string): string {
  const r = path.join(dir, "target-repo");
  fs.mkdirSync(r, { recursive: true });
  for (const args of [["init", "-b", "main"], ["config", "core.autocrlf", "false"], ["config", "user.name", "T"], ["config", "user.email", "t@example.com"]]) {
    if (runGit(r, args).code !== 0) throw new Error("git " + args.join(" "));
  }
  fs.writeFileSync(path.join(r, "README.md"), "# t\n");
  runGit(r, ["add", "-A"]);
  runGit(r, ["commit", "-m", "init"]);
  return r;
}

beforeAll(async () => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-rmf-"));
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
        disallowedTools: ["Bash(git push*)"],
        extraArgs: ["--setting-sources", "project"],
        maxRoleCalls: 8,
      },
    },
    limits: { maxTurnsCeiling: 100, maxBudgetUsdCeiling: 10 },
    queue: { maxParallel: 3, maxBudgetUsd: 10, replan: { enabled: false }, hotspots: [] },
  } as unknown as ControllerConfig;
  started = await startServer({
    config,
    port: 0,
    token: TOKEN,
    claudePath: process.execPath,
    claudeArgsPrefix: [FAKE],
    env: { ...process.env, FAKE_CLAUDE_FIXTURE: FIX, FAKE_CLAUDE_GIT_COMMIT: "1" },
  });
  base = `http://127.0.0.1:${started.policy.port}`;
  started.manager.store.upsertProject({ name: PROJECT, repo_path: makeRepo(root), base_branch: "main", allowed_commands: [] });
  started.manager.store.upsertProject({ name: "norepo", repo_path: null, base_branch: "main", allowed_commands: [] });
});

afterAll(async () => {
  await started.close();
  fs.rmSync(root, { recursive: true, force: true });
});

const meta = async (id: string) => (await (await fetch(`${base}/api/runs/${id}`, { headers: H })).json()) as { branch_freshness: BranchFreshness | null };

describe("GET /api/runs/:id branch_freshness", () => {
  it("returns the freshness of the queue command attached to the run", async () => {
    const m = started.manager;
    const rec = await m.startRun({ prompt: "làm", project: PROJECT });
    await m.waitFor(rec.id);
    m.queue.addCommands(PROJECT, [{ id: "c1", title: "c1", body: "Làm việc c1" }], { hasRepo: true });
    m.queue.transition(PROJECT, "c1", "đã duyệt");
    m.queue.transition(PROJECT, "c1", "đang chạy", { runId: rec.id, branch: "tnf/x" });
    m.queue.transition(PROJECT, "c1", "đã commit");
    const f: BranchFreshness = { status: "stale", behind: 2, ahead: 1, conflictFiles: [], baseSha: "a", branchSha: "b", mergeTreeSupported: true, checkedAt: 123 };
    m.queue.setFreshness(PROJECT, "c1", f);
    expect((await meta(rec.id)).branch_freshness).toEqual(f);
  });

  it("returns null for a run not attached to any command", async () => {
    const rec = await started.manager.startRun({ prompt: "khác", project: PROJECT });
    await started.manager.waitFor(rec.id);
    expect((await meta(rec.id)).branch_freshness).toBeNull();
  });

  it("returns null for a project without a repo", async () => {
    const rec = await started.manager.startRun({ prompt: "hỏi", project: "norepo" });
    await started.manager.waitFor(rec.id);
    expect((await meta(rec.id)).branch_freshness).toBeNull();
  });
});
