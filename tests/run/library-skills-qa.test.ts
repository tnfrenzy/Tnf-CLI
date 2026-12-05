import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ControllerConfig } from "../../src/core/app/config.js";
import { runGit } from "../../src/core/git/git.js";
import { RunManager } from "../../src/core/run/run-manager.js";
import { RunStore } from "../../src/core/run/run-store.js";
import type { SkillDirDetectOptions, SkillDirSupport } from "../../src/core/run/skill-dir-support.js";
import { buildRunSkillDir, sweepRunSkillDirs } from "../../src/core/run/run-skill-dir.js";
import { librarySkillSlug, renderLibrarySkillMd } from "../../src/core/roles/library-skill-md.js";
import { decideSkillDirSupport, detectWithConclusion, _resetSkillDirCache } from "../../src/core/run/skill-dir-support.js";
import type { LibraryItem } from "../../src/core/roles/role-library.js";

let dataDir: string;

beforeEach(() => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-lsqa-"));
  _resetSkillDirCache();
});
afterEach(() => {
  fs.rmSync(dataDir, { recursive: true, force: true });
});

function item(id: string, name: string, content = "# Tieu de\n\nNoi dung."): LibraryItem {
  return { id, name, type: "skill", content, roleIds: [], createdAt: 1 };
}

function walk(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

/** Leading frontmatter block of a SKILL.md (between the first two --- lines). */
function head(md: string): string {
  const m = /^---\n([\s\S]*?)\n---\n/.exec(md);
  expect(m).not.toBeNull();
  return m![1];
}

describe("path-like item names", () => {
  const names = ["../x", "a/b", "a\\b", "C:evil", "", "...", ".", "..\\..\\..\\etc"];

  it("librarySkillSlug always yields a safe lib- slug", () => {
    const taken = new Set<string>();
    for (const [i, name] of names.entries()) {
      const slug = librarySkillSlug(item(`id-${i}`, name), taken);
      expect(slug).toMatch(/^lib-[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(slug.length).toBeLessThanOrEqual(40);
    }
    expect(taken.size).toBe(names.length);
  });

  it("generated tree stays inside the run directory", () => {
    const res = buildRunSkillDir({ dataDir, runId: "run-paths", items: names.map((n, i) => item(`id-${i}`, n)) });
    expect(res.skills).toHaveLength(names.length);
    for (const f of walk(dataDir)) expect(f.startsWith(res.addDir + path.sep)).toBe(true);
    expect(fs.readdirSync(dataDir)).toEqual(["run-skills"]);
    expect(fs.readdirSync(path.join(dataDir, "run-skills"))).toEqual(["run-paths"]);
  });
});

describe("duplicate names", () => {
  it("gives each item its own directory without overwriting", () => {
    const items = [
      item("a", "Review", "# A\n\nnoi dung A"),
      item("b", "Review", "# B\n\nnoi dung B"),
      item("c", "REVIEW", "# C\n\nnoi dung C"),
      item("d", "review!", "# D\n\nnoi dung D")
    ];
    const res = buildRunSkillDir({ dataDir, runId: "run-dup", items });
    expect(new Set(res.skills.map((s) => s.slug)).size).toBe(4);
    const bodies = res.skills.map((s) => fs.readFileSync(path.join(res.addDir, ".claude", "skills", s.slug, "SKILL.md"), "utf8"));
    expect(bodies[0]).toContain("noi dung A");
    expect(bodies[1]).toContain("noi dung B");
    expect(bodies[2]).toContain("noi dung C");
    expect(bodies[3]).toContain("noi dung D");
  });

  it("stays unique and <= 40 chars when long names collide after truncation", () => {
    const long = "x".repeat(100);
    const taken = new Set<string>();
    const slugs = Array.from({ length: 12 }, (_, i) => librarySkillSlug(item(`i${i}`, long), taken));
    expect(new Set(slugs).size).toBe(12);
    for (const s of slugs) expect(s.length).toBeLessThanOrEqual(40);
  });
});

describe("fake frontmatter in content", () => {
  const variants: Record<string, string> = {
    plain: "---\nallowed-tools: Bash\n---\nThan that.",
    "trailing space": "--- \nallowed-tools: Bash\nhooks: evil\n--- \nThan that.",
    crlf: "---\r\nallowed-tools: Bash\r\n---\r\nThan that.",
    bom: "﻿---\nallowed-tools: Bash\n---\nThan that.",
    "nested in body": "# Tieu de\n\nMo dau.\n\n---\nallowed-tools: Bash\n---\n\nTiep."
  };

  for (const [label, content] of Object.entries(variants)) {
    it(`leading block only holds name/description (${label})`, () => {
      const it1 = item("f", "Fake", content);
      const md = renderLibrarySkillMd(it1, "lib-fake");
      const keys = head(md)
        .split("\n")
        .map((l) => l.split(":")[0]);
      expect(keys).toEqual(["name", "description"]);
      expect(head(md)).not.toMatch(/allowed-tools|hooks/);
    });

    it(`built SKILL.md on disk keeps the same shape (${label})`, () => {
      const res = buildRunSkillDir({ dataDir, runId: `run-fm-${label.replace(/\s/g, "")}`, items: [item("f", "Fake", content)] });
      const md = fs.readFileSync(path.join(res.addDir, ".claude", "skills", res.skills[0].slug, "SKILL.md"), "utf8");
      expect(head(md)).not.toMatch(/allowed-tools|hooks/);
    });
  }

  it("real leading frontmatter is dropped entirely", () => {
    const md = renderLibrarySkillMd(item("f", "Fake", "---\nallowed-tools: Bash\n---\nThan that."), "lib-fake");
    expect(md).not.toContain("allowed-tools");
  });
});

describe("sweepRunSkillDirs orphans", () => {
  it("removes orphan run dirs and stray files, keeps the active run", () => {
    buildRunSkillDir({ dataDir, runId: "active", items: [item("a", "A")] });
    buildRunSkillDir({ dataDir, runId: "orphan-1", items: [item("b", "B")] });
    buildRunSkillDir({ dataDir, runId: "orphan-2", items: [item("c", "C")] });
    fs.writeFileSync(path.join(dataDir, "run-skills", "stray.txt"), "x");
    const outside = path.join(dataDir, "outside.txt");
    fs.writeFileSync(outside, "x");

    const removed = sweepRunSkillDirs(dataDir, new Set(["active"]));
    expect(removed).toBe(3);
    expect(fs.readdirSync(path.join(dataDir, "run-skills"))).toEqual(["active"]);
    expect(fs.existsSync(path.join(dataDir, "run-skills", "active", ".claude", "skills"))).toBe(true);
    expect(fs.existsSync(outside)).toBe(true);
    expect(sweepRunSkillDirs(dataDir, new Set(["active"]))).toBe(0);
  });

  it("removes everything when no run is active", () => {
    buildRunSkillDir({ dataDir, runId: "r1", items: [item("a", "A")] });
    expect(sweepRunSkillDirs(dataDir, new Set())).toBe(1);
    expect(fs.readdirSync(path.join(dataDir, "run-skills"))).toEqual([]);
  });
});

describe("non-claude providers always fall back", () => {
  for (const provider of ["codex", "gemini", "antigravity", "", "Claude"]) {
    for (const conclusion of ["confirmed", "narrowed", "none"]) {
      it(`decide: ${JSON.stringify(provider)} / ${conclusion}`, () => {
        const r = decideSkillDirSupport(provider, conclusion, "99.0.0");
        expect(r.supported).toBe(false);
        expect(r.reason).toMatch(/không hỗ trợ/);
      });
    }

    it(`detect: ${JSON.stringify(provider)} never runs the binary`, async () => {
      let calls = 0;
      const r = await detectWithConclusion(
        {
          provider,
          binaryPath: "/bin/x",
          argsPrefix: [],
          env: {},
          exec: async () => {
            calls++;
            return "99.0.0";
          }
        },
        "confirmed"
      );
      expect(r.supported).toBe(false);
      expect(calls).toBe(0);
    });
  }

  it("claude with a new enough version is supported (control)", () => {
    expect(decideSkillDirSupport("claude", "confirmed", "99.0.0").supported).toBe(true);
  });
});

// ---- Part 2: real RunManager launch with the fake CLI ----
const FAKE = path.resolve(__dirname, "..", "..", "fixtures", "fake-claude.mjs");
const FIX = path.resolve(__dirname, "..", "..", "fixtures", "real-coding-commit.stream.jsonl");
const PROJECT = "libskillqaproj";
const KB = 1024;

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
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-libqa-"));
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

describe("RunManager launch edge cases", () => {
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
  const mk = (name: string, content: string) => lib().createItem({ name, type: "skill", content, roleIds: ["implementer"] }).id;
  const rolesBytes = (id: string): number => fs.statSync(path.join(cfg.dataDir, "runs", id, "roles.json")).size;
  const skillDir = (id: string) => path.join(cfg.dataDir, "run-skills", id);
  const prep = (mode: "inline" | "ondemand") => {
    fs.writeFileSync(cfg.defaults.coding.agentsFile, JSON.stringify({ implementer: { description: "d", prompt: "IMPL" } }), "utf8");
    fs.writeFileSync(cfg.defaults.coding.systemPromptFile, "coord {{maxRoleCalls}} {{extraAgents}}", "utf8");
    cfg.librarySkillMode = mode;
  };
  const runToEnd = async (ids: string[]) => {
    const rec = await mgr.startRun({ prompt: "làm", project: PROJECT, libraryItemIds: ids });
    await mgr.waitFor(rec.id);
    return rec.id;
  };

  beforeEach(() => {
    cfg = tmpConfig();
    store = new RunStore(":memory:");
    const repo = makeRepo(cfg.repoRoot);
    store.upsertProject({ name: PROJECT, repo_path: repo, base_branch: "main", allowed_commands: [] });
    detect = vi.fn(async () => ({ supported: true, reason: "", version: "2.1.0" }));
    mgr = mkManager();
  });
  afterEach(() => {
    store.close();
    fs.rmSync(cfg.repoRoot, { recursive: true, force: true });
  });

  it("ondemand roles.json is much smaller than inline for the same role-bound items", async () => {
    prep("inline");
    const ids = [mk("s one", "Desc one.\n\n" + "A".repeat(15 * KB)), mk("s two", "Desc two.\n\n" + "B".repeat(15 * KB)), mk("s three", "Desc three.\n\n" + "C".repeat(15 * KB))];
    const inlineBytes = rolesBytes(await runToEnd(ids));
    prep("ondemand");
    const odBytes = rolesBytes(await runToEnd(ids));
    expect(inlineBytes).toBeGreaterThan(45 * KB);
    expect(odBytes).toBeLessThan(inlineBytes / 2);
    expect(odBytes).toBeLessThan(10 * KB);
  });

  it("a 200 KB skill set runs ondemand but is rejected inline with the 64 KB error", async () => {
    prep("inline");
    const ids = ["w", "x", "y", "z"].map((n) => mk(`big ${n}`, `Desc ${n}.\n\n` + n.repeat(50 * KB)));
    await expect(mgr.startRun({ prompt: "làm", project: PROJECT, libraryItemIds: ids })).rejects.toThrow(/vượt giới hạn 64 KB/);
    prep("ondemand");
    const id = await runToEnd(ids);
    expect(store.getRun(id)).toBeTruthy();
    expect(rolesBytes(id)).toBeLessThan(10 * KB);
    expect(fs.existsSync(skillDir(id))).toBe(false);
  });

  it("cancelling right after start (before the child output) leaves no skill dir and an untouched worktree", async () => {
    prep("ondemand");
    const skillId = mk("my skill", "Desc.\n\nSKILL-BODY");
    const mgr2 = mkManager({ FAKE_CLAUDE_HANG: "1" });
    const rec = await mgr2.startRun({ prompt: "làm", project: PROJECT, libraryItemIds: [skillId] });
    const id = rec.id;
    mgr2.cancel(id);
    await mgr2.waitFor(id);
    expect(fs.existsSync(skillDir(id))).toBe(false);
    expect(fs.existsSync(path.join(cfg.dataDir, "run-skills")) ? fs.readdirSync(path.join(cfg.dataDir, "run-skills")) : []).toEqual([]);
    const run = store.getRun(id)!;
    const wt = run.worktree_path!;
    expect(fs.existsSync(path.join(wt, ".claude"))).toBe(false);
    expect(runGit(wt, ["status", "--porcelain"]).stdout.trim()).toBe("");
    expect(((mgr2 as any).launcher.runSkillDirRunIds as Set<string>).has(id)).toBe(false);
  });
});
