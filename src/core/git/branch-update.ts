/**
 * Merges the base branch into a run branch inside the run's own worktree. The main repo checkout is only ever read
 * (worktree list, rev-parse, merge-tree); every write command runs with cwd = worktreePath.
 */
import fs from "node:fs";
import { AGENT_GIT_ENV, isRunBranchName, isValidBaseRef, previewMerge, resolveRef, runGit } from "./git.js";
import type { UpdateBranchResult } from "./branch-freshness-types.js";

/** Compares paths regardless of slash style, symlinks and (on Windows) case. */
function normalizePath(p: string): string {
  let q: string;
  try {
    q = fs.realpathSync.native(p);
  } catch {
    q = p;
  }
  q = q.replace(/\//g, "\\");
  return process.platform === "win32" ? q.toLowerCase() : q;
}

/**
 * Worktree paths registered in `repoPath`. This is a new helper on purpose: checkedOutBranches in branch-prune.ts
 * only returns branch names (the `branch refs/heads/...` lines), but here we must prove that a directory is a
 * worktree of this repo, so we need the `worktree <path>` lines.
 */
function worktreePaths(repoPath: string): string[] | null {
  const r = runGit(repoPath, ["worktree", "list", "--porcelain"]);
  if (r.code !== 0) return null;
  const out: string[] = [];
  for (const line of r.stdout.split(/\r?\n/)) {
    if (line.startsWith("worktree ")) out.push(line.slice("worktree ".length).trim());
  }
  return out;
}

export function updateBranchFromBase(o: { repoPath: string; worktreePath: string; base: string; branch: string }): UpdateBranchResult {
  const fail = (reason: string): UpdateBranchResult => ({ ok: false, reason });
  if (!isRunBranchName(o.branch)) return fail(`Tên nhánh không phải nhánh chạy hợp lệ: "${o.branch}"`);
  if (!isValidBaseRef(o.base)) return fail(`Tên nhánh gốc không hợp lệ: "${o.base}"`);
  if (!fs.existsSync(o.worktreePath)) return fail("Thư mục worktree không tồn tại");
  const known = worktreePaths(o.repoPath);
  if (known === null) return fail("Không đọc được danh sách worktree của repo");
  const wanted = normalizePath(o.worktreePath);
  if (!known.some((p) => normalizePath(p) === wanted)) return fail("Thư mục này không thuộc danh sách worktree của repo");

  const cur = runGit(o.worktreePath, ["branch", "--show-current"]);
  if (cur.code !== 0) return fail("Không đọc được nhánh hiện tại của worktree");
  if (cur.stdout.trim() !== o.branch) return fail(`Worktree đang ở nhánh "${cur.stdout.trim()}", không phải "${o.branch}"`);

  const st = runGit(o.worktreePath, ["status", "--porcelain"]);
  if (st.code !== 0) return fail("Không đọc được trạng thái worktree");
  if (st.stdout.trim() !== "") return fail("Worktree còn thay đổi chưa commit, hãy commit hoặc bỏ trước khi cập nhật");

  const preview = previewMerge({ repoPath: o.repoPath, base: o.base, branch: o.branch });
  if (preview.status !== "clean") {
    return fail(
      preview.status === "conflict"
        ? `Gộp sẽ bị xung đột: ${preview.files.join(", ")}`
        : `Không xác nhận được gộp sạch${preview.reason ? `: ${preview.reason}` : ""}`,
    );
  }

  const baseSha = resolveRef(o.repoPath, o.base);
  if (!baseSha) return fail(`Không tìm thấy nhánh gốc "${o.base}"`);

  const merge = runGit(o.worktreePath, ["merge", "--no-ff", "--no-edit", baseSha], { ...process.env, ...AGENT_GIT_ENV });
  if (merge.code !== 0) {
    runGit(o.worktreePath, ["merge", "--abort"], { ...process.env, ...AGENT_GIT_ENV });
    return fail(`Gộp thất bại: ${merge.stderr.trim() || merge.stdout.trim() || `git merge mã ${merge.code}`}`);
  }

  const head = runGit(o.worktreePath, ["rev-parse", "HEAD"]);
  const newSha = head.stdout.trim();
  if (head.code !== 0 || !newSha) return fail("Đã gộp nhưng không đọc được HEAD của worktree");
  return { ok: true, newSha };
}
