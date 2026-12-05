import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { ControllerConfig } from "../../src/core/app/config.js";
import { runGit } from "../../src/core/git/git.js";
import { startServer, type StartedServer } from "../../src/server/index.js";

const TOKEN = "f".repeat(48);
const H = { "x-controller-token": TOKEN, "content-type": "application/json" };
const PROJECT = "frapi";

let started: StartedServer;
let base: string;
let root: string;
let repo: string;

function git(cwd: string, args: string[]): void {
  const res = runGit(cwd, args);
  if (res.code !== 0) throw new Error(`git ${args.join(" ")}: ${res.stderr}`);
}

function makeRepo(dir: string): string {
  const r = path.join(dir, "target-repo");
  fs.mkdirSync(r, { recursive: true });
  git(r, ["init", "-b", "main"]);
  git(r, ["config", "core.autocrlf", "false"]);
  git(r, ["config", "user.name", "Test User"]);
  git(r, ["config", "user.email", "test@example.com"]);
  fs.writeFileSync(path.join(r, "README.md"), "# target\n");
  git(r, ["add", "-A"]);
  git(r, ["commit", "-m", "init"]);
  return r;
}

beforeAll(async () => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-frapi-"));
  fs.mkdirSync(path.join(root, "config"), { recursive: true });
  fs.copyFileSync(path.resolve(__dirname, "..", "..", "config", "queue-preamble.md"), path.join(root, "config", "queue-preamble.md"));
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
      allowedTools: ["Read"],
      agentsFile: path.join(root, "roles.json"),
      systemPromptFile: path.join(root, "coord.md"),
      maxConcurrentSubagents: 3,
      maxSubagentSpawnDepth: 1,
      extraArgs: [],
      research: { allowedTools: ["Read"], agentsFile: path.join(root, "roles.json"), systemPromptFile: path.join(root, "coord.md"), disallowedTools: [], extraArgs: [], maxRoleCalls: 8 },
      coding: {
        allowedTools: ["Read"],
        agentsFile: path.join(root, "roles-coding.json"),
        systemPromptFile: path.join(root, "coord-coding.md"),
        settingsFile: path.join(root, "deny.json"),
        disallowedTools: [],
        extraArgs: [],
        maxRoleCalls: 8,
      },
    },
    limits: { maxTurnsCeiling: 100, maxBudgetUsdCeiling: 10 },
    queue: { maxParallel: 3, maxBudgetUsd: 10, replan: { enabled: false }, hotspots: [] },
  } as unknown as ControllerConfig;
  started = await startServer({ config, port: 0, token: TOKEN, claudePath: process.execPath, claudeArgsPrefix: [], env: { ...process.env } });
  base = `http://127.0.0.1:${started.policy.port}`;
  repo = makeRepo(root);
  started.manager.store.upsertProject({ name: PROJECT, repo_path: repo, base_branch: "main", allowed_commands: [] });
});

afterAll(async () => {
  await started.close();
  fs.rmSync(root, { recursive: true, force: true });
});

const post = (id: string, action: string) => fetch(`${base}/api/projects/${PROJECT}/queue/${id}/${action}`, { method: "POST", headers: H, body: "{}" });

interface Scenario { id: string; branch: string; wt: string; file: string }

/** Command in "đã commit" with a real run, run branch and worktree forked from the current main. */
function setup(id: string, o: { attach?: boolean } = {}): Scenario {
  const branch = `tnf/${id}`;
  const wt = path.join(root, "wts", id);
  const file = `f-${id}.txt`;
  fs.writeFileSync(path.join(repo, file), "a\nb\nc\n");
  git(repo, ["add", "-A"]);
  git(repo, ["commit", "-m", `file ${id}`]);
  git(repo, ["worktree", "add", "-b", branch, wt, "main"]);
  const runId = `run-${id}`;
  const { store, queue } = started.manager;
  store.createRun({ id: runId, status: "completed", prompt: id, mode: "coding", model: "sonnet", session_id: null, parent_run_id: null, project: PROJECT, claude_version: null, run_dir: path.join(root, "rd", id), kind: "coding" } as never);
  store.updateRun(runId, { worktree_path: wt });
  queue.addCommands(PROJECT, [{ id, title: id, body: `Làm việc ${id}` }], { hasRepo: true });
  queue.transition(PROJECT, id, "đã duyệt");
  queue.transition(PROJECT, id, "đang chạy");
  if (o.attach === false) queue.transition(PROJECT, id, "đã commit");
  else queue.transition(PROJECT, id, "đã commit", { runId, branch });
  return { id, branch, wt, file };
}

function commitIn(cwd: string, file: string, content: string, msg: string): void {
  fs.writeFileSync(path.join(cwd, file), content);
  git(cwd, ["add", "-A"]);
  git(cwd, ["commit", "-m", msg]);
}

type Body = { command: { status: string; freshness: { status: string; behind: number; conflictFiles: string[] } }; result?: { ok: boolean; newSha?: string }; error?: string; message?: string };

describe("queue freshness API", () => {
  it("freshness-check on a branch equal to base is fresh", async () => {
    const s = setup("fresh1");
    const r = await post(s.id, "freshness-check");
    expect(r.status).toBe(200);
    const j = (await r.json()) as Body;
    expect(j.command.freshness.status).toBe("fresh");
    expect(j.command.freshness.behind).toBe(0);
  });

  it("freshness-check reports stale for a clean base advance and keeps the status", async () => {
    const s = setup("stale1");
    commitIn(repo, "other-stale1.txt", "x\n", "base advance");
    const j = (await (await post(s.id, "freshness-check")).json()) as Body;
    expect(j.command.freshness.status).toBe("stale");
    expect(j.command.freshness.behind).toBe(1);
    expect(started.manager.queue.get(PROJECT, s.id)?.status).toBe("đã commit");
  });

  it("freshness-check reports conflict with the conflicting files", async () => {
    const s = setup("conf1");
    commitIn(s.wt, s.file, "a\nb-branch\nc\n", "branch edit");
    commitIn(repo, s.file, "a\nb-main\nc\n", "main edit");
    const j = (await (await post(s.id, "freshness-check")).json()) as Body;
    expect(j.command.freshness.status).toBe("conflict");
    expect(j.command.freshness.conflictFiles.length).toBeGreaterThan(0);
  });

  it("update-branch merges a clean stale branch and leaves it fresh", async () => {
    const s = setup("upd1");
    commitIn(repo, "other-upd1.txt", "x\n", "base advance");
    const r = await post(s.id, "update-branch");
    expect(r.status).toBe(200);
    const j = (await r.json()) as Body;
    expect(j.result?.ok).toBe(true);
    expect(j.result?.newSha).toBeTruthy();
    expect(j.command.freshness.status).toBe("fresh");
    expect(j.command.status).toBe("đã commit");
  });

  it("both actions answer 409 bad_transition for a command that is not committed", async () => {
    started.manager.queue.addCommands(PROJECT, [{ id: "pend1", title: "pend1", body: "Làm việc pend1" }], { hasRepo: true });
    for (const action of ["update-branch", "freshness-check"]) {
      const r = await post("pend1", action);
      expect(r.status).toBe(409);
      expect(((await r.json()) as Body).error).toBe("bad_transition");
    }
  });

  it("update-branch with a dirty worktree is refused with update_refused", async () => {
    const s = setup("dirty1");
    commitIn(repo, "other-dirty1.txt", "x\n", "base advance");
    fs.writeFileSync(path.join(s.wt, "untracked.txt"), "dirty\n");
    const r = await post(s.id, "update-branch");
    expect(r.status).toBe(409);
    const j = (await r.json()) as Body;
    expect(j.error).toBe("update_refused");
    expect((j.message ?? "").length).toBeGreaterThan(0);
  });

  it("a committed command without runId/branch gets 409 bad_transition", async () => {
    const s = setup("noattach1", { attach: false });
    for (const action of ["update-branch", "freshness-check"]) {
      const r = await post(s.id, action);
      expect(r.status).toBe(409);
      expect(((await r.json()) as Body).error).toBe("bad_transition");
    }
  });

  it("update-branch is refused with bad_transition while the run is live", async () => {
    const s = setup("live1");
    commitIn(repo, "other-live1.txt", "x\n", "base advance");
    const active = (started.manager as unknown as { active: Map<string, unknown> }).active;
    active.set(`run-${s.id}`, {});
    try {
      const r = await post(s.id, "update-branch");
      expect(r.status).toBe(409);
      expect(((await r.json()) as Body).error).toBe("bad_transition");
    } finally {
      active.delete(`run-${s.id}`);
    }
  });
});
