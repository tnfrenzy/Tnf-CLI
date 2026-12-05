import { describe, it, expect, vi, afterEach } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

vi.mock("../../src/core/git/git.js", async () => {
  const actual = await vi.importActual<typeof import("../../src/core/git/git.js")>("../../src/core/git/git.js");
  return { ...actual, runGit: vi.fn(actual.runGit) };
});

import { gitVersion, runGit } from "../../src/core/git/git.js";
import { checkBranchFreshness } from "../../src/core/git/branch-freshness.js";
import { updateBranchFromBase } from "../../src/core/git/branch-update.js";
import { FreshnessWatcher } from "../../src/core/queue/freshness-watcher.js";
import type { BranchFreshness, FreshnessWatcherDeps } from "../../src/core/git/branch-freshness-types.js";

const ENV = {
  ...process.env,
  GIT_AUTHOR_NAME: "t",
  GIT_AUTHOR_EMAIL: "t@example.com",
  GIT_COMMITTER_NAME: "t",
  GIT_COMMITTER_EMAIL: "t@example.com",
};
const g = (cwd: string, args: string[]) => {
  const r = runGit(cwd, args, ENV);
  if (r.code !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr}`);
  return r.stdout;
};
const commitFile = (repo: string, file: string, content: string, msg: string) => {
  fs.writeFileSync(path.join(repo, file), content, "utf8");
  g(repo, ["add", "-A"]);
  g(repo, ["commit", "-q", "-m", msg]);
};
const tmpDirs: string[] = [];
const mkTmp = (prefix: string) => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tmpDirs.push(d);
  return d;
};
function makeRepo(): string {
  const dir = mkTmp("tnf-bfqa-");
  g(dir, ["init", "-q", "-b", "main"]);
  commitFile(dir, "README.md", "line one\n", "init");
  g(dir, ["branch", "tnf/proj/r1"]);
  return dir;
}
const real = gitVersion(os.tmpdir());
const hasMergeTree = !!real && (real.major > 2 || (real.major === 2 && real.minor >= 38));
const o = (repoPath: string) => ({ repoPath, base: "main", branch: "tnf/proj/r1" });

afterEach(() => {
  for (const d of tmpDirs.splice(0)) {
    try {
      fs.rmSync(d, { recursive: true, force: true });
    } catch {
      /* Windows may hold handles; ignore */
    }
  }
});

const snapshot = (repo: string) => ({
  head: g(repo, ["symbolic-ref", "HEAD"]),
  sha: g(repo, ["rev-parse", "HEAD"]),
  refs: g(repo, ["for-each-ref"]),
  status: g(repo, ["status", "--porcelain"]),
});

describe("main repo invariants", () => {
  it.runIf(hasMergeTree)("checkBranchFreshness and watcher tick leave the main repo untouched", async () => {
    const repo = makeRepo();
    commitFile(repo, "README.md", "main edit\n", "main edit");
    g(repo, ["checkout", "-q", "tnf/proj/r1"]);
    commitFile(repo, "README.md", "branch edit\n", "branch edit");
    g(repo, ["checkout", "-q", "main"]);
    fs.writeFileSync(path.join(repo, "untracked.txt"), "u\n", "utf8");
    const before = snapshot(repo);

    expect(checkBranchFreshness(o(repo)).status).toBe("conflict");

    const saved: BranchFreshness[] = [];
    const watcher = new FreshnessWatcher({
      now: () => Date.now(),
      projects: () => ["proj"],
      resolveBase: () => ({ repoPath: repo, base: "main", baseSha: g(repo, ["rev-parse", "main"]).trim() }),
      candidates: () => [{ id: "c1", branch: "tnf/proj/r1", branchSha: null, freshness: saved[0] ?? null }],
      check: (x) => checkBranchFreshness(x),
      save: (_p, _id, f) => void saved.push(f),
    });
    const r = await watcher.tick();
    expect(r.checked).toBe(1);
    expect(saved[0]?.status).toBe("conflict");
    expect(snapshot(repo)).toEqual(before);
  });

  it.runIf(hasMergeTree)("updateBranchFromBase changes only the tnf branch of the worktree", () => {
    const repo = makeRepo();
    const wt = path.join(mkTmp("tnf-bfqa-wt-"), "wt");
    g(repo, ["worktree", "add", "-q", wt, "tnf/proj/r1"]);
    commitFile(repo, "other.txt", "x\n", "main other");
    const mainRef = g(repo, ["rev-parse", "main"]).trim();
    const branchBefore = g(repo, ["rev-parse", "tnf/proj/r1"]).trim();
    const headBefore = g(repo, ["symbolic-ref", "HEAD"]);

    const res = updateBranchFromBase({ ...o(repo), worktreePath: wt });
    expect(res.ok).toBe(true);
    expect(res.newSha).toBeTruthy();
    expect(g(repo, ["rev-parse", "main"]).trim()).toBe(mainRef);
    expect(g(repo, ["symbolic-ref", "HEAD"])).toBe(headBefore);
    const branchAfter = g(repo, ["rev-parse", "tnf/proj/r1"]).trim();
    expect(branchAfter).not.toBe(branchBefore);
    expect(branchAfter).toBe(res.newSha);
    expect(g(wt, ["rev-parse", "HEAD"]).trim()).toBe(res.newSha);
  });

  it.runIf(hasMergeTree)("dirty worktree is refused and the branch does not move", () => {
    const repo = makeRepo();
    const wt = path.join(mkTmp("tnf-bfqa-wt-"), "wt");
    g(repo, ["worktree", "add", "-q", wt, "tnf/proj/r1"]);
    commitFile(repo, "other.txt", "x\n", "main other");
    fs.writeFileSync(path.join(wt, "dirty.txt"), "d\n", "utf8");
    const branchBefore = g(repo, ["rev-parse", "tnf/proj/r1"]).trim();
    const res = updateBranchFromBase({ ...o(repo), worktreePath: wt });
    expect(res.ok).toBe(false);
    expect(g(repo, ["rev-parse", "tnf/proj/r1"]).trim()).toBe(branchBefore);
  });
});

describe("hostile branch names", () => {
  const bad = ["-x", "--upload-pack=evil", "a..b", "a b", "tnf/x y"];

  it("are rejected before git is called", () => {
    const repo = makeRepo();
    const wt = path.join(mkTmp("tnf-bfqa-wt-"), "wt");
    fs.mkdirSync(wt);
    const mock = vi.mocked(runGit);
    for (const name of bad) {
      mock.mockClear();
      expect(checkBranchFreshness({ repoPath: repo, base: "main", branch: name }).status).toBe("unknown");
      expect(checkBranchFreshness({ repoPath: repo, base: name, branch: "tnf/proj/r1" }).status).toBe("unknown");
      expect(updateBranchFromBase({ repoPath: repo, worktreePath: wt, base: "main", branch: name }).ok).toBe(false);
      expect(updateBranchFromBase({ repoPath: repo, worktreePath: wt, base: name, branch: "tnf/proj/r1" }).ok).toBe(false);
      expect(mock).not.toHaveBeenCalled();
    }
  });
});

describe("old git (2.30 override)", () => {
  const v = { major: 2, minor: 30 };

  it("never reports fresh when the branch is behind, even with conflicts", () => {
    const repo = makeRepo();
    commitFile(repo, "README.md", "main edit\n", "main edit");
    g(repo, ["checkout", "-q", "tnf/proj/r1"]);
    commitFile(repo, "README.md", "branch edit\n", "branch edit");
    g(repo, ["checkout", "-q", "main"]);
    const f = checkBranchFreshness(o(repo), v);
    expect(f.status).toBe("stale");
    expect(f.mergeTreeSupported).toBe(false);
    expect(f.behind).toBe(1);
  });

  it("reports fresh when the branch equals base", () => {
    const f = checkBranchFreshness(o(makeRepo()), v);
    expect(f.status).toBe("fresh");
    expect(f.mergeTreeSupported).toBe(true);
  });
});

describe("source scan of the new files", () => {
  const files = [
    "src/core/git/branch-freshness.ts",
    "src/core/git/branch-freshness-types.ts",
    "src/core/git/branch-update.ts",
    "src/core/queue/freshness-watcher.ts",
    "src/server/freshness-setup.ts",
  ];
  // Strip block comments and whole-line // comments only (a regex for trailing // would cut https://).
  const code = (f: string) =>
    fs
      .readFileSync(path.resolve(process.cwd(), f), "utf8")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .split("\n")
      .filter((l) => !l.trim().startsWith("//"))
      .join("\n");

  for (const f of files) {
    it(`${f} has no shell: true and no reset/push/checkout`, () => {
      const src = code(f);
      expect(src).not.toMatch(/shell\s*:\s*true/);
      expect(src).not.toMatch(/["'`](reset|push|checkout|switch)["'`]/);
      expect(src).not.toMatch(/\bgit\s+(reset|push|checkout|switch)\b/);
      expect(src).not.toMatch(/\b(exec|execSync)\s*\(/);
    });
  }

  it("the only abort allowed is merge --abort", () => {
    for (const f of files) {
      for (const m of code(f).matchAll(/["'`]--abort["'`]/g)) {
        const before = code(f).slice(Math.max(0, (m.index ?? 0) - 20), m.index);
        expect(before).toMatch(/["']merge["']\s*,\s*$/);
      }
    }
  });
});

describe("FreshnessWatcher maxPerTick", () => {
  function fakeDeps(n: number, onCheck?: () => void) {
    const stored = new Map<string, BranchFreshness>();
    const checks: string[] = [];
    const ids = Array.from({ length: n }, (_, i) => `c${i}`);
    const deps: FreshnessWatcherDeps = {
      now: () => 1_000,
      projects: () => ["p"],
      resolveBase: () => ({ repoPath: "/x", base: "main", baseSha: "B" }),
      candidates: () => ids.map((id) => ({ id, branch: `tnf/p/${id}`, branchSha: `s-${id}`, freshness: stored.get(id) ?? null })),
      check: (x) => {
        checks.push(x.branch);
        onCheck?.();
        const id = x.branch.split("/")[2] as string;
        return {
          status: "stale",
          behind: 1,
          ahead: 0,
          conflictFiles: [],
          baseSha: "B",
          branchSha: `s-${id}`,
          mergeTreeSupported: true,
          checkedAt: 1_000,
        };
      },
      save: (_p, id, f) => void stored.set(id, f),
    };
    return { deps, checks, stored };
  }

  it("checks at most 5 of 20 by default", async () => {
    const { deps, checks } = fakeDeps(20);
    const r = await new FreshnessWatcher(deps).tick();
    expect(r).toEqual({ checked: 5, skipped: 0 });
    expect(checks).toHaveLength(5);
  });

  it("honours opts.maxPerTick", async () => {
    const { deps, checks } = fakeDeps(20);
    const r = await new FreshnessWatcher(deps, { maxPerTick: 3 }).tick();
    expect(r.checked).toBe(3);
    expect(checks).toHaveLength(3);
  });

  it("overlapping ticks never exceed the limit per tick or re-check a branch", async () => {
    const { deps, checks } = fakeDeps(20);
    const w = new FreshnessWatcher(deps);
    const [a, b] = await Promise.all([w.tick(), w.tick()]);
    expect(a.checked).toBeLessThanOrEqual(5);
    expect(b.checked).toBeLessThanOrEqual(5);
    expect(checks).toHaveLength(a.checked + b.checked);
    expect(new Set(checks).size).toBe(checks.length);
  });

  it("a tick started from inside a running tick does nothing", async () => {
    let nested: Promise<{ checked: number; skipped: number }> | null = null;
    const holder: { w?: FreshnessWatcher } = {};
    const { deps, checks } = fakeDeps(20, () => {
      nested ??= holder.w!.tick();
    });
    holder.w = new FreshnessWatcher(deps);
    await holder.w.tick();
    expect(await nested).toEqual({ checked: 0, skipped: 0 });
    expect(checks).toHaveLength(5);
  });

  it("does not re-check saved branches whose shas are unchanged and not expired", async () => {
    const { deps, checks } = fakeDeps(4);
    const w = new FreshnessWatcher(deps);
    expect((await w.tick()).checked).toBe(4);
    expect((await w.tick()).checked).toBe(0);
    expect(checks).toHaveLength(4);
  });
});
