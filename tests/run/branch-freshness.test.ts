import { describe, it, expect } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { gitVersion, runGit } from "../../src/core/git/git.js";
import { checkBranchFreshness } from "../../src/core/git/branch-freshness.js";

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
function makeRepo(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-bf-"));
  g(dir, ["init", "-q", "-b", "main"]);
  commitFile(dir, "README.md", "line one\n", "init");
  g(dir, ["branch", "tnf/proj/r1"]);
  return dir;
}
const real = gitVersion(os.tmpdir());
const hasMergeTree = !!real && (real.major > 2 || (real.major === 2 && real.minor >= 38));
const o = (repoPath: string) => ({ repoPath, base: "main", branch: "tnf/proj/r1" });

describe("checkBranchFreshness", () => {
  it("fresh when branch equals base", () => {
    const f = checkBranchFreshness(o(makeRepo()));
    expect(f.status).toBe("fresh");
    expect(f.behind).toBe(0);
    expect(f.conflictFiles).toEqual([]);
    expect(f.baseSha).toBe(f.branchSha);
  });

  it.runIf(hasMergeTree)("stale when base moved without conflict", () => {
    const repo = makeRepo();
    commitFile(repo, "other.txt", "x\n", "main other");
    const f = checkBranchFreshness(o(repo));
    expect(f.status).toBe("stale");
    expect(f.behind).toBe(1);
    expect(f.ahead).toBe(0);
    expect(f.conflictFiles).toEqual([]);
    expect(f.mergeTreeSupported).toBe(true);
  });

  it.runIf(hasMergeTree)("conflict when both sides edit the same line", () => {
    const repo = makeRepo();
    commitFile(repo, "README.md", "main edit\n", "main edit");
    g(repo, ["checkout", "-q", "tnf/proj/r1"]);
    commitFile(repo, "README.md", "branch edit\n", "branch edit");
    g(repo, ["checkout", "-q", "main"]);
    const f = checkBranchFreshness(o(repo));
    expect(f.status).toBe("conflict");
    expect(f.conflictFiles).toContain("README.md");
  });

  it("old git: mergeTreeSupported false, still stale when behind", () => {
    const repo = makeRepo();
    commitFile(repo, "other.txt", "x\n", "main other");
    const f = checkBranchFreshness(o(repo), { major: 2, minor: 30 });
    expect(f.mergeTreeSupported).toBe(false);
    expect(f.status).toBe("stale");
    expect(f.behind).toBe(1);
  });

  it("unknown for an invalid branch or missing ref", () => {
    const repo = makeRepo();
    expect(checkBranchFreshness({ repoPath: repo, base: "main", branch: "main" }).status).toBe("unknown");
    expect(checkBranchFreshness({ repoPath: repo, base: "main", branch: "tnf/proj/nope" }).status).toBe("unknown");
  });
});
