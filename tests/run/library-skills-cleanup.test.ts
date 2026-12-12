import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ControllerConfig } from "../../src/core/app/config.js";
import { runGit } from "../../src/core/git/git.js";
import { ClaudeRunner } from "../../src/core/run/claude-runner.js";
import { RunManager } from "../../src/core/run/run-manager.js";
import { RunStore } from "../../src/core/run/run-store.js";
import type { SkillDirDetectOptions, SkillDirSupport } from "../../src/core/run/skill-dir-support.js";

// The per-run skill dir (<dataDir>/run-skills/<runId>) must be removed on every exit/failure path.
const FAKE = path.resolve(__dirname, "..", "..", "fixtures", "fake-claude.mjs");
const FIX = path.resolve(__dirname, "..", "..", "fixtures", "real-coding-commit.stream.jsonl");
const PROJECT = "libskillproj";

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
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-libclean-"));
  fs.mkdirSync(path.join(root, "config"), { recursive: true });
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
        allowedTools: ["Agent", "Read", "Grep", "Glob", "Edit", "Write", "Bash(npm test*)"],
        agentsFile: path.join(root, "roles-coding.json"),
        systemPromptFile: path.join(root, "coord-coding.md"),
        settingsFile: path.join(root, "deny.json"),
        disallowedTools: [],
        extraArgs: ["--setting-sources", "project"],
        maxRoleCalls: 8,
      },
    },
    limits: { maxTurnsCeiling: 100, maxBudgetUsdCeiling: 10 },
  } as unknown as ControllerConfig;
}

describe("library skill dir cleanup", () => {
  let cfg: ControllerConfig;
  let store: RunStore;
  let mgr: RunManager;
  let detect: ReturnType<typeof vi.fn<(o: SkillDirDetectOptions) => Promise<SkillDirSupport>>>;

  const mkManager = (extraEnv: Record<string, string> = {}) =>
    new RunManager({
      config: cfg,
      store,
      claudePath: process.execPath,
      claudeArgsPrefix: [FAKE],
      detectSkillDirSupport: detect,
      env: { ...process.env, FAKE_CLAUDE_FIXTURE: FIX, FAKE_CLAUDE_ARGS_FILE: path.join(cfg.repoRoot, "args.json"), ...extraEnv },
    });
  const lib = () => (mgr as any).library as { createItem(b: Record<string, unknown>): { id: string } };
  const launcherOf = (m: RunManager) => (m as any).launcher as { runSkillDirRunIds: Set<string> };
  const skillsRoot = () => path.join(cfg.dataDir, "run-skills");
  const skillDir = (id: string) => path.join(skillsRoot(), id);
  const leftovers = (): string[] => (fs.existsSync(skillsRoot()) ? fs.readdirSync(skillsRoot()) : []);
  const prep = () => {
    fs.writeFileSync(cfg.defaults.coding.agentsFile, JSON.stringify({ implementer: { description: "d", prompt: "IMPL" } }), "utf8");
    fs.writeFileSync(cfg.defaults.coding.systemPromptFile, "coord {{maxRoleCalls}} {{extraAgents}}", "utf8");
    cfg.librarySkillMode = "ondemand";
  };
  const mkSkill = () => lib().createItem({ name: "my skill", type: "skill", content: "Short description.\n\nSKILL-BODY", roleIds: ["implementer"] }).id;

  beforeEach(() => {
    cfg = tmpConfig();
    store = new RunStore(":memory:");
    const repo = makeRepo(cfg.repoRoot);
    store.upsertProject({ name: PROJECT, repo_path: repo, base_branch: "main", allowed_commands: [] });
    detect = vi.fn(async () => ({ supported: true, reason: "", version: "2.1.0" }));
    mgr = mkManager();
  });
  afterEach(() => {
    vi.restoreAllMocks();
    store.close();
    fs.rmSync(cfg.repoRoot, { recursive: true, force: true });
  });

  it("(1) a run that finishes normally leaves no skill dir", async () => {
    prep();
    const rec = await mgr.startRun({ prompt: "làm", project: PROJECT, libraryItemIds: [mkSkill()] });
    await mgr.waitFor(rec.id);
    expect(fs.existsSync(skillDir(rec.id))).toBe(false);
    expect(launcherOf(mgr).runSkillDirRunIds.has(rec.id)).toBe(false);
  });

  it("(2) a cancelled run leaves no skill dir", async () => {
    prep();
    const mgr2 = mkManager({ FAKE_CLAUDE_HANG: "1" });
    const rec = await mgr2.startRun({ prompt: "làm", project: PROJECT, libraryItemIds: [mkSkill()] });
    const id = rec.id;
    try {
      // Proof the run is alive and owns the dir.
      expect(fs.existsSync(skillDir(id))).toBe(true);
      expect(launcherOf(mgr2).runSkillDirRunIds.has(id)).toBe(true);
      // Wait until the fake CLI has written its launch args (it is running).
      const argsFile = path.join(cfg.repoRoot, "args.json");
      for (let i = 0; i < 100; i++) {
        try { if ((JSON.parse(fs.readFileSync(argsFile, "utf8")) as string[]).includes("--add-dir")) break; } catch { /* not written yet */ }
        await new Promise((r) => setTimeout(r, 50));
      }
    } finally {
      mgr2.cancel(id);
      await mgr2.waitFor(id);
    }
    expect(fs.existsSync(skillDir(id))).toBe(false);
    expect(launcherOf(mgr2).runSkillDirRunIds.has(id)).toBe(false);
  });

  it("(3) runner.start throwing leaves no skill dir", async () => {
    prep();
    vi.spyOn(ClaudeRunner.prototype, "start").mockImplementation(() => {
      throw new Error("boom");
    });
    await expect(mgr.startRun({ prompt: "làm", project: PROJECT, libraryItemIds: [mkSkill()] })).rejects.toThrow("boom");
    expect(leftovers()).toEqual([]);
    expect(launcherOf(mgr).runSkillDirRunIds.size).toBe(0);
  });

  it("(4) a prepare failure after the dir was built leaves no skill dir", async () => {
    prep();
    vi.spyOn(store, "createRun").mockImplementation(() => {
      throw new Error("db");
    });
    await expect(mgr.startRun({ prompt: "làm", project: PROJECT, libraryItemIds: [mkSkill()] })).rejects.toThrow("db");
    expect(leftovers()).toEqual([]);
    expect(launcherOf(mgr).runSkillDirRunIds.size).toBe(0);
  });

  it("(5) sweep removes orphan dirs but keeps dirs of active runs", async () => {
    prep();
    // Chosen source: RunManager.active, the exact "active runs" set the sweep is given.
    for (const n of ["orphan-1", "keep-1"]) {
      fs.mkdirSync(path.join(skillsRoot(), n), { recursive: true });
      fs.writeFileSync(path.join(skillsRoot(), n, "x"), "x", "utf8");
    }
    (mgr as any).active.set("keep-1", {} as any);
    try {
      const rec = await mgr.startRun({ prompt: "làm", project: PROJECT, libraryItemIds: [mkSkill()] });
      await mgr.waitFor(rec.id);
      expect(fs.existsSync(path.join(skillsRoot(), "orphan-1"))).toBe(false);
      expect(fs.existsSync(path.join(skillsRoot(), "keep-1"))).toBe(true);
    } finally {
      (mgr as any).active.delete("keep-1");
    }
  });

  it("(6) a run without run-skills still completes (sweep never blocks it)", async () => {
    prep();
    expect(fs.existsSync(skillsRoot())).toBe(false);
    const rec = await mgr.startRun({ prompt: "làm", project: PROJECT, libraryItemIds: [] });
    await mgr.waitFor(rec.id);
    expect(store.getRun(rec.id)).toBeTruthy();
    expect(leftovers()).toEqual([]);
  });
});
