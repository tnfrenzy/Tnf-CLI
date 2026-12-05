import { describe, it, expect, afterAll } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { checkBranchFreshness } from "../../src/core/git/branch-freshness.js";
import { gitVersion, runGit } from "../../src/core/git/git.js";

const ENV = {
  ...process.env,
  GIT_AUTHOR_NAME: "t",
  GIT_AUTHOR_EMAIL: "agent@example.com",
  GIT_COMMITTER_NAME: "t",
  GIT_COMMITTER_EMAIL: "agent@example.com",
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
const dirs: string[] = [];
function makeRepo(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-bf-"));
  dirs.push(dir);
  g(dir, ["init", "-q", "-b", "main"]);
  commitFile(dir, "README.md", "line one\n", "init");
  return dir;
}
/** Branch tnf/proj/b1 forked from main; main then gets 2 commits (other files, or README.md when conflicting). */
function makeBehindRepo(conflict: boolean): string {
  const dir = makeRepo();
  g(dir, ["branch", "tnf/proj/b1"]);
  if (conflict) {
    commitFile(dir, "README.md", "main edit\n", "main edit");
    commitFile(dir, "extra.txt", "x\n", "main extra");
    g(dir, ["checkout", "-q", "tnf/proj/b1"]);
    commitFile(dir, "README.md", "branch edit\n", "branch edit");
    g(dir, ["checkout", "-q", "main"]);
  } else {
    commitFile(dir, "a.txt", "a\n", "main a");
    commitFile(dir, "b.txt", "b\n", "main b");
  }
  return dir;
}
function snapshot(repo: string) {
  return {
    status: g(repo, ["status", "--porcelain"]),
    head: g(repo, ["rev-parse", "HEAD"]),
    refs: g(repo, ["for-each-ref"]),
  };
}

afterAll(() => {
  for (const d of dirs) fs.rmSync(d, { recursive: true, force: true });
});

const real = gitVersion(os.tmpdir());
const hasMergeTree = !!real && (real.major > 2 || (real.major === 2 && real.minor >= 38));

describe("checkBranchFreshness (always run)", () => {
  it("fresh branch: behind 0, ahead 0", () => {
    const repo = makeRepo();
    g(repo, ["branch", "tnf/proj/new"]);
    const before = snapshot(repo);
    const r = checkBranchFreshness({ repoPath: repo, base: "main", branch: "tnf/proj/new" });
    expect(r.status).toBe("fresh");
    expect(r.behind).toBe(0);
    expect(r.ahead).toBe(0);
    expect(r.conflictFiles).toEqual([]);
    expect(r.baseSha).toBe(g(repo, ["rev-parse", "main"]).trim());
    expect(snapshot(repo)).toEqual(before);
  });

  it("missing branch gives unknown with reason", () => {
    const repo = makeRepo();
    const r = checkBranchFreshness({ repoPath: repo, base: "main", branch: "tnf/nope" });
    expect(r.status).toBe("unknown");
    expect(r.behind).toBeNull();
    expect(r.ahead).toBeNull();
    expect(r.reason).toBeTruthy();
  });

  it("bad branch name and bad base give unknown with reason", () => {
    const repo = makeRepo();
    const a = checkBranchFreshness({ repoPath: repo, base: "main", branch: "main" });
    expect(a.status).toBe("unknown");
    expect(a.reason).toBeTruthy();
    const b = checkBranchFreshness({ repoPath: repo, base: "a..b", branch: "tnf/proj/b1" });
    expect(b.status).toBe("unknown");
    expect(b.reason).toBeTruthy();
  });

  it("git 2.30 override: stale with mergeTreeSupported false", () => {
    const repo = makeBehindRepo(false);
    const r = checkBranchFreshness({ repoPath: repo, base: "main", branch: "tnf/proj/b1" }, { major: 2, minor: 30 });
    expect(r.status).toBe("stale");
    expect(r.mergeTreeSupported).toBe(false);
    expect(r.behind).toBe(2);
  });

  it("null version override: unknown with reason", () => {
    const repo = makeBehindRepo(false);
    const r = checkBranchFreshness({ repoPath: repo, base: "main", branch: "tnf/proj/b1" }, null);
    expect(r.status).toBe("unknown");
    expect(r.behind).toBeNull();
    expect(r.reason).toBeTruthy();
  });
});

describe.skipIf(!hasMergeTree)("checkBranchFreshness (needs git 2.38+)", () => {
  it("clean branch that is behind: stale", () => {
    const repo = makeBehindRepo(false);
    const before = snapshot(repo);
    const r = checkBranchFreshness({ repoPath: repo, base: "main", branch: "tnf/proj/b1" });
    expect(r.status).toBe("stale");
    expect(r.behind).toBe(2);
    expect(r.ahead).toBe(0);
    expect(r.conflictFiles).toEqual([]);
    expect(r.mergeTreeSupported).toBe(true);
    expect(snapshot(repo)).toEqual(before);
  });

  it("conflicting branch: conflict with file names", () => {
    const repo = makeBehindRepo(true);
    const before = snapshot(repo);
    const r = checkBranchFreshness({ repoPath: repo, base: "main", branch: "tnf/proj/b1" });
    expect(r.status).toBe("conflict");
    expect(r.behind).toBe(2);
    expect(r.ahead).toBe(1);
    expect(r.conflictFiles).toEqual(["README.md"]);
    expect(snapshot(repo)).toEqual(before);
  });
});
