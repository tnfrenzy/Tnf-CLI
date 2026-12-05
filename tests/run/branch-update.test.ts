import { describe, it, expect } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { gitVersion, runGit } from "../../src/core/git/git.js";
import { updateBranchFromBase } from "../../src/core/git/branch-update.js";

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
  return r.stdout.trim();
};
const commitFile = (repo: string, file: string, content: string, msg: string) => {
  fs.writeFileSync(path.join(repo, file), content, "utf8");
  g(repo, ["add", "-A"]);
  g(repo, ["commit", "-q", "-m", msg]);
};
const BRANCH = "tnf/proj/u1";
function makeRepo(): { repo: string; wt: string } {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-bu-"));
  g(repo, ["init", "-q", "-b", "main"]);
  commitFile(repo, "README.md", "line one\n", "init");
  const wt = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "tnf-bu-wt-")), "w");
  g(repo, ["worktree", "add", "-q", "-b", BRANCH, wt, "main"]);
  return { repo, wt };
}
const real = gitVersion(os.tmpdir());
const hasMergeTree = !!real && (real.major > 2 || (real.major === 2 && real.minor >= 38));
const upd = (repo: string, wt: string) => updateBranchFromBase({ repoPath: repo, worktreePath: wt, base: "main", branch: BRANCH });

describe.runIf(hasMergeTree)("updateBranchFromBase", () => {
  it("merges a clean base advance", () => {
    const { repo, wt } = makeRepo();
    commitFile(wt, "mine.txt", "m\n", "branch work");
    commitFile(repo, "other.txt", "x\n", "main other");
    const baseSha = g(repo, ["rev-parse", "main"]);
    const r = upd(repo, wt);
    expect(r.ok).toBe(true);
    expect(r.newSha).toBe(g(wt, ["rev-parse", "HEAD"]));
    expect(g(wt, ["merge-base", "--is-ancestor", baseSha, "HEAD"] ).length).toBe(0);
    expect(fs.existsSync(path.join(wt, "other.txt"))).toBe(true);
  });

  it("refuses a dirty worktree and keeps HEAD", () => {
    const { repo, wt } = makeRepo();
    commitFile(repo, "other.txt", "x\n", "main other");
    fs.writeFileSync(path.join(wt, "dirty.txt"), "d\n", "utf8");
    const before = g(wt, ["rev-parse", "HEAD"]);
    const r = upd(repo, wt);
    expect(r.ok).toBe(false);
    expect(r.reason).toBeTruthy();
    expect(g(wt, ["rev-parse", "HEAD"])).toBe(before);
  });

  it("refuses a conflict without leaving MERGE_HEAD", () => {
    const { repo, wt } = makeRepo();
    commitFile(repo, "README.md", "main edit\n", "main edit");
    commitFile(wt, "README.md", "branch edit\n", "branch edit");
    const before = g(wt, ["rev-parse", "HEAD"]);
    const r = upd(repo, wt);
    expect(r.ok).toBe(false);
    expect(g(wt, ["rev-parse", "HEAD"])).toBe(before);
    expect(runGit(wt, ["rev-parse", "-q", "--verify", "MERGE_HEAD"]).code).not.toBe(0);
  });

  it("refuses when the worktree is on another branch", () => {
    const { repo, wt } = makeRepo();
    commitFile(repo, "other.txt", "x\n", "main other");
    g(wt, ["checkout", "-q", "-b", "tnf/proj/other"]);
    const before = g(wt, ["rev-parse", "HEAD"]);
    const r = upd(repo, wt);
    expect(r.ok).toBe(false);
    expect(g(wt, ["rev-parse", "HEAD"])).toBe(before);
  });
});
