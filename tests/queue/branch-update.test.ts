import { afterEach, beforeEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { AGENT_GIT_ENV, runGit } from "../../src/core/git/git.js";
import { updateBranchFromBase } from "../../src/core/git/branch-update.js";

const ENV = { ...process.env, ...AGENT_GIT_ENV };
const BRANCH = "tnf/test/run-1";

let root: string;
let repo: string;
let wt: string;

function git(cwd: string, ...args: string[]): string {
  const r = runGit(cwd, args, ENV);
  if (r.code !== 0) throw new Error(`git ${args.join(" ")} failed: ${r.stderr}`);
  return r.stdout.trim();
}

function commitFile(cwd: string, file: string, content: string, msg: string): string {
  fs.writeFileSync(path.join(cwd, file), content);
  git(cwd, "add", "-A");
  git(cwd, "commit", "-m", msg);
  return git(cwd, "rev-parse", "HEAD");
}

function mainState(): { head: string; branch: string } {
  return { head: git(repo, "rev-parse", "HEAD"), branch: git(repo, "branch", "--show-current") };
}

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-branch-update-"));
  repo = path.join(root, "repo");
  wt = path.join(root, "wt");
  fs.mkdirSync(repo);
  git(repo, "init", "-b", "main");
  commitFile(repo, "a.txt", "one\n", "init");
  git(repo, "worktree", "add", "-b", BRANCH, wt);
  commitFile(wt, "run.txt", "run\n", "run work");
});

afterEach(() => {
  fs.rmSync(root, { recursive: true, force: true });
});

describe("updateBranchFromBase", () => {
  it("merges the base into a clean worktree with a real merge commit", () => {
    const baseSha = commitFile(repo, "base.txt", "base\n", "base work");
    const before = mainState();
    const r = updateBranchFromBase({ repoPath: repo, worktreePath: wt, base: "main", branch: BRANCH });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(git(wt, "rev-parse", "HEAD")).toBe(r.newSha);
    expect(git(wt, "rev-list", "--parents", "-n", "1", "HEAD").split(/\s+/)).toHaveLength(3);
    expect(runGit(wt, ["merge-base", "--is-ancestor", baseSha, r.newSha]).code).toBe(0);
    expect(fs.existsSync(path.join(wt, "base.txt"))).toBe(true);
    expect(mainState()).toEqual(before);
    expect(runGit(wt, ["rev-parse", "-q", "--verify", "MERGE_HEAD"]).code).not.toBe(0);
  });

  it("refuses a dirty worktree", () => {
    commitFile(repo, "base.txt", "base\n", "base work");
    fs.writeFileSync(path.join(wt, "dirty.txt"), "x\n");
    const before = mainState();
    const headBefore = git(wt, "rev-parse", "HEAD");
    const r = updateBranchFromBase({ repoPath: repo, worktreePath: wt, base: "main", branch: BRANCH });
    expect(r.ok).toBe(false);
    expect(git(wt, "rev-parse", "HEAD")).toBe(headBefore);
    expect(mainState()).toEqual(before);
    expect(runGit(wt, ["rev-parse", "-q", "--verify", "MERGE_HEAD"]).code).not.toBe(0);
  });

  it("refuses a worktree on the wrong branch", () => {
    commitFile(repo, "base.txt", "base\n", "base work");
    git(wt, "checkout", "-b", "tnf/test/other");
    const before = mainState();
    const r = updateBranchFromBase({ repoPath: repo, worktreePath: wt, base: "main", branch: BRANCH });
    expect(r.ok).toBe(false);
    expect(mainState()).toEqual(before);
    expect(runGit(wt, ["rev-parse", "-q", "--verify", "MERGE_HEAD"]).code).not.toBe(0);
  });

  it("refuses on conflict and leaves no merge in progress", () => {
    commitFile(repo, "c.txt", "base side\n", "base c");
    commitFile(wt, "c.txt", "run side\n", "run c");
    const before = mainState();
    const headBefore = git(wt, "rev-parse", "HEAD");
    const r = updateBranchFromBase({ repoPath: repo, worktreePath: wt, base: "main", branch: BRANCH });
    expect(r.ok).toBe(false);
    expect(git(wt, "rev-parse", "HEAD")).toBe(headBefore);
    expect(git(wt, "status", "--porcelain")).toBe("");
    expect(mainState()).toEqual(before);
    expect(runGit(wt, ["rev-parse", "-q", "--verify", "MERGE_HEAD"]).code).not.toBe(0);
  });

  it("refuses a base that does not exist", () => {
    const before = mainState();
    const r = updateBranchFromBase({ repoPath: repo, worktreePath: wt, base: "no-such-base", branch: BRANCH });
    expect(r.ok).toBe(false);
    expect(mainState()).toEqual(before);
    expect(runGit(wt, ["rev-parse", "-q", "--verify", "MERGE_HEAD"]).code).not.toBe(0);
  });

  it("refuses a branch name that is not a run branch", () => {
    commitFile(repo, "base.txt", "base\n", "base work");
    git(wt, "checkout", "-b", "feature/not-a-run");
    const before = mainState();
    const headBefore = git(wt, "rev-parse", "HEAD");
    const r = updateBranchFromBase({ repoPath: repo, worktreePath: wt, base: "main", branch: "feature/not-a-run" });
    expect(r.ok).toBe(false);
    expect(git(wt, "rev-parse", "HEAD")).toBe(headBefore);
    expect(mainState()).toEqual(before);
    expect(runGit(wt, ["rev-parse", "-q", "--verify", "MERGE_HEAD"]).code).not.toBe(0);
  });

  it("refuses a worktree that belongs to another repo", () => {
    commitFile(repo, "base.txt", "base\n", "base work");
    const other = path.join(root, "other");
    const otherWt = path.join(root, "other-wt");
    fs.mkdirSync(other);
    git(other, "init", "-b", "main");
    commitFile(other, "a.txt", "one\n", "init");
    git(other, "worktree", "add", "-b", BRANCH, otherWt);
    commitFile(otherWt, "run.txt", "run\n", "run work");
    const before = mainState();
    const headBefore = git(otherWt, "rev-parse", "HEAD");
    const r = updateBranchFromBase({ repoPath: repo, worktreePath: otherWt, base: "main", branch: BRANCH });
    expect(r.ok).toBe(false);
    expect(git(otherWt, "rev-parse", "HEAD")).toBe(headBefore);
    expect(mainState()).toEqual(before);
    expect(runGit(otherWt, ["rev-parse", "-q", "--verify", "MERGE_HEAD"]).code).not.toBe(0);
  });
});
