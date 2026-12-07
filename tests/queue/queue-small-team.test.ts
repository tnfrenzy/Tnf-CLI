import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { ControllerConfig } from "../../src/core/app/config.js";
import { runGit } from "../../src/core/git/git.js";
import { researchFailure, RESEARCH_FAIL_MARK, RESEARCH_OK_MARK } from "../../src/core/run/queue-runs.js";
import { RunManager } from "../../src/core/run/run-manager.js";
import { RunStore } from "../../src/core/run/run-store.js";

const FAKE = path.resolve(__dirname, "..", "..", "fixtures", "fake-claude.mjs");
const FIX = path.resolve(__dirname, "..", "..", "fixtures", "real-coding-commit.stream.jsonl");
const REAL_CONFIG = path.resolve(__dirname, "..", "..", "config");
const PROJECT = "spike";

function makeRepo(root: string): string {
  const r = path.join(root, "target-repo");
  fs.mkdirSync(r, { recursive: true });
  const g = (args: string[]) => {
    const res = runGit(r, args);
    if (res.code !== 0) throw new Error(res.stderr);
  };
  g(["init", "-b", "main"]);
  g(["config", "core.autocrlf", "false"]);
  g(["config", "user.name", "Test User"]);
  g(["config", "user.email", "test@example.com"]);
  fs.writeFileSync(path.join(r, "README.md"), "# target\n");
  g(["add", "-A"]);
  g(["commit", "-m", "init"]);
  return r;
}

function tmpConfig(): ControllerConfig {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-small-"));
  const cfgDir = path.join(root, "config");
  fs.mkdirSync(cfgDir, { recursive: true });
  for (const f of ["roles-coding.json", "coordinator-coding.md", "coordinator-coding-small.md"]) fs.copyFileSync(path.join(REAL_CONFIG, f), path.join(cfgDir, f));
  fs.writeFileSync(path.join(root, "deny.json"), "{}");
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
      allowedTools: ["Agent", "Read"],
      agentsFile: path.join(cfgDir, "roles-coding.json"),
      systemPromptFile: path.join(cfgDir, "coordinator-coding.md"),
      maxConcurrentSubagents: 3,
      maxSubagentSpawnDepth: 1,
      extraArgs: [],
      research: { allowedTools: ["Agent", "Read"], agentsFile: path.join(cfgDir, "roles-coding.json"), systemPromptFile: path.join(cfgDir, "coordinator-coding.md"), disallowedTools: [], extraArgs: [], maxRoleCalls: 8 },
      coding: {
        allowedTools: ["Agent", "Read", "Grep", "Glob", "Edit", "Write", "Bash(npm test*)"],
        agentsFile: path.join(cfgDir, "roles-coding.json"),
        systemPromptFile: path.join(cfgDir, "coordinator-coding.md"),
        settingsFile: path.join(root, "deny.json"),
        disallowedTools: ["Bash(git push*)"],
        extraArgs: ["--setting-sources", "project"],
        maxRoleCalls: 8,
      },
    },
    limits: { maxTurnsCeiling: 100, maxBudgetUsdCeiling: 10 },
    queue: { maxParallel: 2, maxBudgetUsd: 10, replan: { enabled: false }, hotspots: [] },
  } as unknown as ControllerConfig;
}

describe("small team run (queue size-1 command)", () => {
  let cfg: ControllerConfig;
  let store: RunStore;
  let mgr: RunManager;

  beforeEach(() => {
    cfg = tmpConfig();
    store = new RunStore(":memory:");
    const repo = makeRepo(cfg.repoRoot);
    store.upsertProject({ name: PROJECT, repo_path: repo, base_branch: "main", allowed_commands: [] });
    mgr = new RunManager({ config: cfg, store, claudePath: process.execPath, claudeArgsPrefix: [FAKE], env: { ...process.env, FAKE_CLAUDE_FIXTURE: FIX } });
  });
  afterEach(() => {
    store.close();
    fs.rmSync(cfg.repoRoot, { recursive: true, force: true });
  });

  const runDirOf = (id: string) => path.join(cfg.dataDir, "runs", id);

  it("keeps only qa and debug and uses the small coordinator prompt with 3 calls", async () => {
    const rec = await mgr.startRun({ prompt: "làm việc nhỏ", project: PROJECT, onlyRoles: ["qa", "debug"] });
    await mgr.waitFor(rec.id);
    const roles = JSON.parse(fs.readFileSync(path.join(runDirOf(rec.id), "roles.json"), "utf8")) as Record<string, unknown>;
    expect(Object.keys(roles).sort()).toEqual(["debug", "qa"]);
    const prompt = fs.readFileSync(path.join(runDirOf(rec.id), "system-prompt.md"), "utf8");
    expect(prompt).toContain("working alone on ONE small task");
    expect(prompt).toContain("at most 3 subagent calls");
    expect(prompt).not.toContain("{{");
    expect(store.getRun(rec.id)!.limits?.maxRoleCalls).toBe(3);
  });

  it("control: a normal run keeps the whole team and the standard prompt", async () => {
    const rec = await mgr.startRun({ prompt: "làm việc lớn", project: PROJECT });
    await mgr.waitFor(rec.id);
    const roles = JSON.parse(fs.readFileSync(path.join(runDirOf(rec.id), "roles.json"), "utf8")) as Record<string, unknown>;
    expect(Object.keys(roles)).toEqual(expect.arrayContaining(["analyst", "planner", "critic", "implementer", "qa", "debug"]));
    expect(fs.readFileSync(path.join(runDirOf(rec.id), "system-prompt.md"), "utf8")).toContain("COORDINATOR of a small software team");
  });
});

describe("researchFailure (research report marker)", () => {
  it("passes when the last marker is ĐẠT", () => {
    expect(researchFailure(`báo cáo\n${RESEARCH_OK_MARK}`)).toBeNull();
  });
  it("fails on CHƯA ĐẠT and keeps the reason", () => {
    const r = researchFailure(`Không đọc được thư mục.\n${RESEARCH_FAIL_MARK}: thiếu quyền đọc projects`);
    expect(r).toMatch(/CHƯA ĐẠT/);
    expect(r).toContain("thiếu quyền đọc projects");
  });
  it("uses the LAST marker when a report quotes both", () => {
    expect(researchFailure(`${RESEARCH_FAIL_MARK}\nsau khi đo lại\n${RESEARCH_OK_MARK}`)).toBeNull();
    expect(researchFailure(`${RESEARCH_OK_MARK}\nnhưng\n${RESEARCH_FAIL_MARK}`)).not.toBeNull();
  });
  it("keeps the old behaviour when there is no marker", () => {
    expect(researchFailure("một báo cáo cũ không có dòng trạng thái")).toBeNull();
    expect(researchFailure(null)).toBeNull();
  });
});
