/** Read-only stale-branch check: how far a run branch is behind its base and whether merging would conflict. */
import type { BranchFreshness } from "./branch-freshness-types.js";
import { gitVersion, isRunBranchName, isValidBaseRef, previewMerge, resolveRef, runGit } from "./git.js";

type GitVer = { major: number; minor: number };
export type BranchFreshnessResult = BranchFreshness & { reason?: string };

const hasMergeTree = (v: GitVer): boolean => v.major > 2 || (v.major === 2 && v.minor >= 38);

function unknown(reason: string, baseSha: string | null, branchSha: string | null): BranchFreshnessResult {
  return { status: "unknown", behind: null, ahead: null, conflictFiles: [], baseSha, branchSha, mergeTreeSupported: true, checkedAt: Date.now(), reason };
}

function countCommits(repoPath: string, range: string): number | null {
  const r = runGit(repoPath, ["rev-list", "--count", range]);
  if (r.code !== 0) return null;
  const text = r.stdout.trim();
  if (!/^\d+$/.test(text)) return null;
  return Number(text);
}

/** Exported for the FreshnessWatcher (later task). Never writes to the worktree or to refs. */
export function checkBranchFreshness(
  o: { repoPath: string; base: string; branch: string },
  gitVersionOverride?: GitVer | null,
): BranchFreshnessResult {
  const { repoPath, base, branch } = o;
  if (!isRunBranchName(branch)) return unknown(`Tên nhánh không hợp lệ: "${branch}"`, null, null);
  if (!isValidBaseRef(base)) return unknown(`Tên nhánh gốc không hợp lệ: "${base}"`, null, null);
  const baseSha = resolveRef(repoPath, base);
  const branchSha = resolveRef(repoPath, branch);
  if (!baseSha || !branchSha) return unknown(`Không tìm thấy ref: "${!baseSha ? base : branch}"`, baseSha, branchSha);
  const behind = countCommits(repoPath, `${branchSha}..${baseSha}`);
  const ahead = countCommits(repoPath, `${baseSha}..${branchSha}`);
  if (behind === null || ahead === null) return unknown("Không đếm được số commit (git rev-list lỗi)", baseSha, branchSha);
  const result = (status: BranchFreshness["status"], mergeTreeSupported: boolean, conflictFiles: string[] = []): BranchFreshnessResult => ({
    status,
    behind,
    ahead,
    conflictFiles,
    baseSha,
    branchSha,
    mergeTreeSupported,
    checkedAt: Date.now(),
  });
  if (behind === 0) return result("fresh", true);
  const version = gitVersionOverride !== undefined ? gitVersionOverride : gitVersion(repoPath);
  if (version === null) return unknown("không đọc được phiên bản git", baseSha, branchSha);
  if (!hasMergeTree(version)) return result("stale", false);
  const p = previewMerge({ repoPath, base, branch }, version);
  if (p.status === "conflict") return result("conflict", true, p.files);
  if (p.status === "clean") return result("stale", true);
  return unknown(p.reason ?? "previewMerge không xác định", baseSha, branchSha);
}
