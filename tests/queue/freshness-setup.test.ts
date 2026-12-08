import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ControllerConfig } from "../../src/core/app/config.js";
import { isBranchFreshness } from "../../src/core/git/branch-freshness-types.js";
import { runGit } from "../../src/core/git/git.js";
import { RunManager } from "../../src/core/run/run-manager.js";
import { RunStore } from "../../src/core/run/run-store.js";
import { setupFreshnessWatcher } from "../../src/server/freshness-setup.js";

const PREAMBLE_SRC = path.resolve(__dirname, "..", "..", "config", "queue-preamble.md");
const PROJECT = "wire-test";
const NO_REPO = "no-repo";

function git(r: string, args: string[]): string {
  const res = runGit(r, args);
  if (res.code !== 0) throw new Error(res.stderr);
  return res.stdout.trim();
}

function makeRepo(root: string): string {
  const r = path.join(root, "target-repo");
  fs.mkdirSync(r, { recursive: true });
  git(r, ["init", "-b", "main"]);
  git(r, ["config", "core.autocrlf", "false"]);
  git(r, ["config", "user.name", "Test User"]);
  git(r, ["config", "user.email", "test@example.com"]);
  fs.writeFileSync(path.join(r, "README.md"), "# target\n");
  git(r, ["add", "-A"]);
  git(r, ["commit", "-m", "init"]);
  git(r, ["checkout", "-b", "tnf/wire/feat-a"]);
  fs.writeFileSync(path.join(r, "a.txt"), "a\n");
  git(r, ["add", "-A"]);
  git(r, ["commit", "-m", "feat a"]);
  git(r, ["checkout", "main"]);
  return r;
}

function tmpConfig(): ControllerConfig {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-fresh-"));
  fs.mkdirSync(path.join(root, "config"), { recursive: true });
  fs.copyFileSync(PREAMBLE_SRC, path.join(root, "config", "queue-preamble.md"));
  return {
    repoRoot: root,
    claudePath: null,
    models: [{ id: "sonnet", label: "sonnet" }],
    workspaceDir: path.join(root, "workspace"),
    worktreesDir: path.join(root, "workspace", "worktrees"),
    dataDir: path.join(root, "data"),
    server: { host: "127.0.0.1", port: 0, allowedOrigins: [] },
    defaults: { authMode: "subscription", model: "sonnet", maxTurns: 40, maxBudgetUsd: 3, timeoutMs: 60_000, allowedTools: [], extraArgs: [] },
    limits: { maxTurnsCeiling: 100, maxBudgetUsdCeiling: 10 },
    queue: { maxParallel: 2, maxBudgetUsd: 10, replan: { enabled: false }, hotspots: [], splitter: { webSearch: true, maxWebCalls: 20 } },
  } as unknown as ControllerConfig;
}

describe("setupFreshnessWatcher", () => {
  let cfg: ControllerConfig;
  let store: RunStore;
  let mgr: RunManager;
  let repo: string;

  function readQueue(project: string): { commands: { id: string; freshness?: unknown }[] } {
    return JSON.parse(fs.readFileSync(path.join(cfg.dataDir, "projects", project, "queue.json"), "utf8"));
  }

  beforeEach(() => {
    cfg = tmpConfig();
    store = new RunStore(":memory:");
    repo = makeRepo(cfg.repoRoot);
    store.upsertProject({ name: PROJECT, repo_path: repo, base_branch: "main", allowed_commands: [] });
    store.upsertProject({ name: NO_REPO, repo_path: null, base_branch: "main", allowed_commands: [] } as never);
    mgr = new RunManager({ config: cfg, store, claudePath: process.execPath, claudeArgsPrefix: [] });
    mgr.queue.addCommands(
      PROJECT,
      [
        { id: "a", title: "a", body: "a", dependsOn: [], files: ["src/a.ts"] },
        { id: "b", title: "b", body: "b", dependsOn: [], files: ["src/b.ts"] },
      ],
      { hasRepo: true },
    );
    mgr.queue.transition(PROJECT, "a", "đã duyệt");
    mgr.queue.transition(PROJECT, "a", "đang chạy", { runId: "run-a", branch: "tnf/wire/feat-a" });
    mgr.queue.transition(PROJECT, "a", "đã commit");
  });

  afterEach(() => {
    vi.useRealTimers();
    store.close();
    fs.rmSync(cfg.repoRoot, { recursive: true, force: true });
  });

  it("tick() writes valid freshness for the committed command only", async () => {
    const watcher = setupFreshnessWatcher(mgr, 0);
    const r = await watcher.tick();
    expect(r.checked).toBeGreaterThanOrEqual(1);
    const cmds = readQueue(PROJECT).commands;
    const a = cmds.find((c) => c.id === "a")!;
    expect(isBranchFreshness(a.freshness)).toBe(true);
    expect((a.freshness as { status: string }).status).toBe("fresh");
    const b = cmds.find((c) => c.id === "b")!;
    expect(b.freshness ?? null).toBeNull();
  });

  it("does not check projects without repo_path", async () => {
    const watcher = setupFreshnessWatcher(mgr, 0);
    const r = await watcher.tick();
    expect(r.checked).toBe(1);
    expect(fs.existsSync(path.join(cfg.dataDir, "projects", NO_REPO, "queue.json"))).toBe(false);
  });

  it("creates no timer when intervalMs is 0 and one timer when > 0", () => {
    vi.useFakeTimers();
    const before = vi.getTimerCount();
    const w0 = setupFreshnessWatcher(mgr, 0);
    expect(vi.getTimerCount() - before).toBe(0);
    w0.stop();
    const w1 = setupFreshnessWatcher(mgr, 60_000);
    expect(vi.getTimerCount() - before).toBe(1);
    w1.stop();
    expect(vi.getTimerCount() - before).toBe(0);
  });
});
