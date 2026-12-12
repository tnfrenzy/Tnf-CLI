import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ControllerConfig } from "../../src/core/app/config.js";
import { runGit } from "../../src/core/git/git.js";
import { RunManager } from "../../src/core/run/run-manager.js";
import { RunStore } from "../../src/core/run/run-store.js";
import { skillPermissionRule, type SkillDirDetectOptions, type SkillDirSupport } from "../../src/core/run/skill-dir-support.js";

// Real RunManager coding launch with the fake CLI and an injected skill-dir detection.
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
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-libskill-"));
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

describe("library skills launch wiring", () => {
  let cfg: ControllerConfig;
  let store: RunStore;
  let mgr: RunManager;
  let detect: ReturnType<typeof vi.fn<(o: SkillDirDetectOptions) => Promise<SkillDirSupport>>>;

  beforeEach(() => {
    cfg = tmpConfig();
    store = new RunStore(":memory:");
    const repo = makeRepo(cfg.repoRoot);
    const argsFile = path.join(cfg.repoRoot, "args.json");
    store.upsertProject({ name: PROJECT, repo_path: repo, base_branch: "main", allowed_commands: [] });
    detect = vi.fn(async () => ({ supported: true, reason: "", version: "2.1.0" }));
    mgr = new RunManager({
      config: cfg,
      store,
      claudePath: process.execPath,
      claudeArgsPrefix: [FAKE],
      detectSkillDirSupport: detect,
      env: { ...process.env, FAKE_CLAUDE_FIXTURE: FIX, FAKE_CLAUDE_ARGS_FILE: argsFile },
    });
  });
  afterEach(() => {
    store.close();
    fs.rmSync(cfg.repoRoot, { recursive: true, force: true });
  });

  describe("resolveExtras split by skill mode", () => {
    const KB = 1024;
    const kdOf = () => cfg.defaults.coding;
    const lib = () => (mgr as any).library as { createItem(b: Record<string, unknown>): { id: string }; createRole(b: Record<string, unknown>): { id: string } };
    const resolve = (ids: string[], forceInline = false) =>
      (mgr as any).launcher.resolveExtras({ prompt: "x", libraryItemIds: ids }, kdOf(), true, forceInline) as {
        lib: { totalBytes: number; byRole: Record<string, string[]>; coordinator: string[] } | null;
        onDemand: { id: string }[];
        mode: string;
        extraAgents: Record<string, unknown>;
        libItems: unknown[];
      };
    // Each item is capped at 64 KB by the library, so exceed the 64 KB append cap with two 40 KB skills.
    const bigSkills = () => [
      lib().createItem({ name: "big one", type: "skill", content: "A".repeat(40 * KB), roleIds: [] }).id,
      lib().createItem({ name: "big two", type: "skill", content: "B".repeat(40 * KB), roleIds: [] }).id,
    ];
    const smallPrompt = () => lib().createItem({ name: "small prompt", type: "prompt", content: "PROMPT-BODY", roleIds: [] }).id;

    it("(a) on-demand skills do not count against the 64 KB cap", () => {
      cfg.librarySkillMode = "ondemand";
      const ids = [...bigSkills(), smallPrompt()];
      const ex = resolve(ids);
      expect(ex.onDemand).toHaveLength(2);
      expect(ex.mode).toBe("ondemand");
      expect(ex.libItems).toHaveLength(3);
      expect(ex.lib!.totalBytes).toBeLessThan(KB);
      expect(ex.lib!.coordinator.join("\n")).toContain("PROMPT-BODY");
    });

    it("(b) forceInline pastes everything and trips the 64 KB cap", () => {
      cfg.librarySkillMode = "ondemand";
      const ids = [...bigSkills(), smallPrompt()];
      expect(() => resolve(ids, true)).toThrow(/vượt giới hạn 64 KB/);
    });

    it("(c) inline config leaves onDemand empty", () => {
      cfg.librarySkillMode = "inline";
      const sk = lib().createItem({ name: "tiny skill", type: "skill", content: "SKILL-BODY", roleIds: [] }).id;
      const ex = resolve([sk, smallPrompt()]);
      expect(ex.onDemand).toHaveLength(0);
      expect(ex.mode).toBe("inline");
      expect(ex.lib!.coordinator.join("\n")).toContain("SKILL-BODY");
    });

    it("(d) an on-demand skill ticked for a custom role pulls the role in without its body", () => {
      cfg.librarySkillMode = "ondemand";
      lib().createRole({ id: "custom-r", description: "vai tuy chinh", prompt: "Lam viec." });
      const sk = lib().createItem({ name: "role skill", type: "skill", content: "SKILL-BODY", roleIds: ["custom-r"] }).id;
      const ex = resolve([sk]);
      expect(Object.keys(ex.extraAgents)).toContain("custom-r");
      expect(ex.onDemand).toHaveLength(1);
      expect(ex.lib).toBeNull();
    });
  });

  describe("launch with on-demand skills", () => {
    const KB = 1024;
    const argsFile = () => path.join(cfg.repoRoot, "args.json");
    const argsOf = (): string[] => JSON.parse(fs.readFileSync(argsFile(), "utf8")) as string[];
    const lib = () => (mgr as any).library as { createItem(b: Record<string, unknown>): { id: string } };
    const rolesOf = (id: string): string => fs.readFileSync(path.join(cfg.dataDir, "runs", id, "roles.json"), "utf8");
    const itemsTxt = (id: string): string => fs.readFileSync(path.join(store.getRun(id)!.run_dir, "library-items.txt"), "utf8");
    const noticeKeys = (id: string) => store.getEvents(id).map((e) => e.event).filter((e) => e.type === "notice");
    const mk = (type: string, name: string, content: string) => lib().createItem({ name, type, content, roleIds: ["implementer"] }).id;
    const prep = () => {
      fs.writeFileSync(cfg.defaults.coding.agentsFile, JSON.stringify({ implementer: { description: "d", prompt: "IMPL" } }), "utf8");
      fs.writeFileSync(cfg.defaults.coding.systemPromptFile, "coord {{maxRoleCalls}} {{extraAgents}}", "utf8");
      cfg.librarySkillMode = "ondemand";
    };
    const start = async (ids: string[]) => {
      const rec = await mgr.startRun({ prompt: "làm", project: PROJECT, libraryItemIds: ids });
      await mgr.waitFor(rec.id);
      return rec.id;
    };

    it("(task3 a-d) unsupported CLI pastes everything and emits the fallback notice", async () => {
      prep();
      detect.mockResolvedValue({ supported: false, reason: "CLI cũ", version: null });
      const id = await start([mk("skill", "my skill", "SKILL-BODY"), mk("prompt", "my prompt", "PROMPT-BODY")]);
      const roles = rolesOf(id);
      expect(roles).toContain("SKILL-BODY");
      expect(roles).toContain("PROMPT-BODY");
      expect(argsOf()).not.toContain("--add-dir");
      expect(JSON.stringify(noticeKeys(id))).toContain("library_skill_fallback");
      expect(JSON.stringify(noticeKeys(id))).toContain("CLI cũ");
      expect(detect).toHaveBeenCalledTimes(1);
      const arg = detect.mock.calls[0]![0];
      expect(arg.provider).toBe("claude");
      expect(arg.binaryPath).toBe(process.execPath);
      expect(arg.argsPrefix).toEqual([FAKE]);
      expect(arg.env).toBeTruthy();
      expect(itemsTxt(id)).toContain("Chế độ: fallback");
      expect((mgr as any).launcher.runSkillDirRunIds.has(id)).toBe(false);
    });

    it("(task3 e) fallback applies the 64 KB cap to all items", async () => {
      prep();
      detect.mockResolvedValue({ supported: false, reason: "CLI cũ", version: null });
      const ids = [mk("skill", "big one", "A".repeat(40 * KB)), mk("skill", "big two", "B".repeat(40 * KB))];
      await expect(mgr.startRun({ prompt: "làm", project: PROJECT, libraryItemIds: ids })).rejects.toThrow(/vượt giới hạn 64 KB/);
    });

    it("(task3 f) inline config never calls detection and emits no notice", async () => {
      prep();
      cfg.librarySkillMode = "inline";
      const id = await start([mk("skill", "my skill", "SKILL-BODY")]);
      expect(detect).toHaveBeenCalledTimes(0);
      expect(JSON.stringify(noticeKeys(id))).not.toContain("library_skill_fallback");
      expect(rolesOf(id)).toContain("SKILL-BODY");
      expect(itemsTxt(id)).toContain("Chế độ: inline");
    });

    it("(task4 a) supported CLI gets a per-run skill dir via --add-dir", async () => {
      prep();
      const skillId = mk("skill", "my skill", "Short description.\n\nSKILL-BODY");
      const id = await start([skillId, mk("prompt", "my prompt", "PROMPT-BODY")]);
      const a = argsOf();
      const dir = path.join(cfg.dataDir, "run-skills", id);
      expect(a[a.indexOf("--add-dir") + 1]).toBe(dir);
      // Intentional behavior change: the per-run skill dir is removed when the run exits.
      expect(fs.existsSync(dir)).toBe(false);
      expect((mgr as any).launcher.runSkillDirRunIds.has(id)).toBe(false);
      const roles = rolesOf(id);
      expect(roles).not.toContain("SKILL-BODY");
      expect(roles).toContain("PROMPT-BODY");
      expect(itemsTxt(id)).toContain("Chế độ: ondemand");
      expect(itemsTxt(id)).toContain(skillId);
      expect(JSON.stringify(noticeKeys(id))).not.toContain("library_skill_fallback");
    });

    it("(task4 b) exceeding MAX_RUN_SKILLS falls back to pasting with a build-error notice", async () => {
      prep();
      const ids: string[] = [];
      for (let i = 0; i < 31; i++) ids.push(mk("skill", `skill ${i}`, `SKILL-BODY-${i}`));
      const id = await start(ids);
      const roles = rolesOf(id);
      expect(roles).toContain("SKILL-BODY-0");
      expect(roles).toContain("SKILL-BODY-30");
      expect(JSON.stringify(noticeKeys(id))).toContain("lỗi dựng thư mục skill");
      expect(argsOf()).not.toContain("--add-dir");
      expect((mgr as any).launcher.runSkillDirRunIds.has(id)).toBe(false);
      expect(itemsTxt(id)).toContain("Chế độ: fallback");
      expect(store.getRun(id)!.limits?.maxRoleCalls).toBe(8);
    });

    it("(task5 a-d) grants Skill(<slug>) and inserts hints into role prompt and coordinator prompt", async () => {
      prep();
      const coordSkill = lib().createItem({ name: "coord skill", type: "skill", content: "Coord description.\n\nCOORD-BODY", roleIds: [] }).id;
      const implSkill = mk("skill", "impl skill", "Impl description.\n\nIMPL-BODY");
      // The skill dir is removed on exit, so read it while the run is still alive (hanging fake CLI).
      const mgr2 = new RunManager({
        config: cfg,
        store,
        claudePath: process.execPath,
        claudeArgsPrefix: [FAKE],
        detectSkillDirSupport: detect,
        env: { ...process.env, FAKE_CLAUDE_FIXTURE: FIX, FAKE_CLAUDE_ARGS_FILE: argsFile(), FAKE_CLAUDE_HANG: "1" },
      });
      const rec = await mgr2.startRun({ prompt: "làm", project: PROJECT, libraryItemIds: [coordSkill, implSkill] });
      const id = rec.id;
      try {
        const slugs = fs.readdirSync(path.join(cfg.dataDir, "run-skills", id, ".claude", "skills"));
        expect(slugs).toHaveLength(2);
        // The run is still alive: wait until the fake CLI has written its real launch args.
        for (let i = 0; i < 100; i++) {
          try { if (argsOf().includes("--add-dir")) break; } catch { /* not written yet */ }
          await new Promise((r) => setTimeout(r, 50));
        }
        const argv = argsOf().join(" ");
        for (const s of slugs) expect(argv).toContain(skillPermissionRule(s));
        const roles = JSON.parse(rolesOf(id)) as Record<string, { prompt: string }>;
        const sysPrompt = fs.readFileSync(path.join(cfg.dataDir, "runs", id, "system-prompt.md"), "utf8");
        const implSlug = slugs.find((s) => s.includes("impl"))!;
        const coordSlug = slugs.find((s) => s.includes("coord"))!;
        expect(roles["implementer"]!.prompt).toContain(`- ${implSlug}`);
        expect(rolesOf(id)).not.toContain("IMPL-BODY");
        expect(sysPrompt).toContain(`- ${coordSlug}`);
        expect(sysPrompt).not.toContain("COORD-BODY");
      } finally {
        mgr2.cancel(id);
        await mgr2.waitFor(id);
      }
    });

    it("(task5 e) inline mode adds no Skill( permission", async () => {
      prep();
      cfg.librarySkillMode = "inline";
      await start([mk("skill", "my skill", "SKILL-BODY")]);
      expect(argsOf().join(" ")).not.toContain("Skill(");
    });
  });

  describe("worktree stays untouched", () => {
    const lib = () => (mgr as any).library as { createItem(b: Record<string, unknown>): { id: string } };
    beforeEach(() => {
      fs.writeFileSync(cfg.defaults.coding.agentsFile, JSON.stringify({ implementer: { description: "d", prompt: "IMPL" } }), "utf8");
      fs.writeFileSync(cfg.defaults.coding.systemPromptFile, "coord {{maxRoleCalls}} {{extraAgents}}", "utf8");
    });
    const mk = (name: string, content: string) => lib().createItem({ name, type: "skill", content, roleIds: ["implementer"] }).id;
    const snapshotTree = (dir: string): string[] => {
      const out: string[] = [];
      const walk = (d: string) => {
        for (const e of fs.readdirSync(d, { withFileTypes: true })) {
          if (e.name === ".git") continue;
          const full = path.join(d, e.name);
          if (e.isDirectory()) walk(full);
          else out.push(path.relative(dir, full).split(path.sep).join("/"));
        }
      };
      walk(dir);
      return out.sort();
    };
    // Baseline = the files tracked at the run's base_sha (the freshly built worktree); after the run nothing may be added.
    const runAndCheck = async (ids: string[]) => {
      cfg.librarySkillMode = "ondemand";
      const rec = await mgr.startRun({ prompt: "làm", project: PROJECT, libraryItemIds: ids });
      await mgr.waitFor(rec.id);
      const run = store.getRun(rec.id)!;
      const wt = run.worktree_path!;
      const tracked = runGit(wt, ["ls-tree", "-r", "--name-only", run.base_sha!]).stdout.split("\n").map((s) => s.trim()).filter(Boolean).sort();
      expect(snapshotTree(wt)).toEqual(tracked);
      expect(fs.existsSync(path.join(wt, ".claude"))).toBe(false);
      expect(runGit(wt, ["status", "--porcelain"]).stdout.trim()).toBe("");
      return rec.id;
    };

    it("baseline = tracked files at base_sha: supported run adds nothing; skill dir lives outside the worktree", async () => {
      const id = await runAndCheck([mk("my skill", "Desc.\n\nSKILL-BODY")]);
      // removed on exit; it never lived inside the worktree
      expect(fs.existsSync(path.join(cfg.dataDir, "run-skills", id))).toBe(false);
    });

    it("baseline = tracked files at base_sha: unsupported fallback adds nothing and builds no skill dir", async () => {
      detect.mockResolvedValue({ supported: false, reason: "CLI cũ", version: null });
      const id = await runAndCheck([mk("my skill", "Desc.\n\nSKILL-BODY")]);
      expect(fs.existsSync(path.join(cfg.dataDir, "run-skills", id))).toBe(false);
    });

    it("baseline = tracked files at base_sha: build-error fallback adds nothing and leaves no skill dir", async () => {
      const ids: string[] = [];
      for (let i = 0; i < 31; i++) ids.push(mk(`skill ${i}`, `Desc ${i}.\n\nBODY-${i}`));
      const id = await runAndCheck(ids);
      expect(fs.existsSync(path.join(cfg.dataDir, "run-skills", id))).toBe(false);
    });
  });

  it("starts with an empty runSkillDirRunIds set", () => {
    const ids = (mgr as any).launcher.runSkillDirRunIds as Set<string>;
    expect(ids).toBeInstanceOf(Set);
    expect(ids.size).toBe(0);
  });

  it("a coding run without library items runs normally and never calls detection", async () => {
    const rec = await mgr.startRun({ prompt: "làm", project: PROJECT });
    await mgr.waitFor(rec.id);
    expect(store.getRun(rec.id)).toBeTruthy();
    expect(detect).toHaveBeenCalledTimes(0);
    expect(((mgr as any).launcher.runSkillDirRunIds as Set<string>).size).toBe(0);
  });
});
