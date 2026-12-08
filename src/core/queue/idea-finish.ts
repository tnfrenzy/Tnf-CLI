/**
 * What happens when the run-all of one idea has finished:
 *  1. prune: the idea's commands each committed on their own branch, later ones continuing on earlier ones, so the last branch
 *     contains all the others. Once the idea is complete those smaller branches (and their worktrees) are deleted and their
 *     commands are pointed at the last branch;
 *  2. auto-merge: the last branch is merged into the base branch (the same path as "Commit ý tưởng"), so ideas that run
 *     afterwards start from a main that already has this idea and cannot conflict with it.
 * Either step is skipped (with a reason, never an exception) when the idea is not cleanly finished. Pure orchestration: git
 * and the queue come in through `IdeaFinishHost`.
 */
import type { QueueCommand } from "./queue-store.js";

export interface IdeaFinishHost {
  /** Commands of this idea (all statuses). */
  commands(): QueueCommand[];
  /** `git merge-base --is-ancestor a b`. */
  isAncestor(a: string, b: string): boolean;
  worktreeOf(runId: string): string | null;
  /** Remove the worktree (when it exists) and delete the branch; true when the branch is gone. */
  deleteBranch(branch: string, worktreePath: string | null): boolean;
  /** Point a committed command at another branch. */
  repoint(commandId: string, branch: string): void;
  /** Merge the run's branch into the base branch ("Commit ý tưởng"); throws a Vietnamese message when it cannot. */
  release(runId: string): void;
}

export interface IdeaFinishResult {
  finalBranch: string | null;
  pruned: string[];
  merged: boolean;
  /** Why a step did not happen (Vietnamese, for the log). */
  skipped: string[];
}

const NOT_DONE = new Set(["đang chạy", "đã duyệt", "chờ duyệt", "lỗi"]);

export function finishIdea(host: IdeaFinishHost, opts: { prune: boolean; autoMerge: boolean }): IdeaFinishResult {
  const res: IdeaFinishResult = { finalBranch: null, pruned: [], merged: false, skipped: [] };
  const all = host.commands();
  const open = all.filter((c) => NOT_DONE.has(c.status));
  if (open.length > 0) {
    res.skipped.push(`ý tưởng chưa xong: ${open.map((c) => `${c.id} (${c.status})`).slice(0, 4).join(", ")}${open.length > 4 ? ", ..." : ""}`);
    return res;
  }
  const committed = all.filter((c) => c.status === "đã commit" && !!c.branch && !!c.runId);
  const branches = [...new Set(committed.map((c) => c.branch as string))];
  if (branches.length === 0) return res;
  const leaves = branches.filter((b) => !branches.some((o) => o !== b && host.isAncestor(b, o)));
  if (leaves.length !== 1) {
    res.skipped.push(`các nhánh của ý tưởng chưa nối thành một nhánh cuối (còn ${leaves.length} nhánh đầu ngọn)`);
    return res;
  }
  const final = leaves[0]!;
  res.finalBranch = final;
  const finalCmds = committed.filter((c) => c.branch === final);
  const finalCmd = finalCmds.find((c) => c.auto === "final-review") ?? finalCmds.find((c) => c.auto === "integrate") ?? finalCmds[finalCmds.length - 1]!;

  if (opts.prune) {
    for (const b of branches) {
      if (b === final) continue;
      const mine = committed.filter((c) => c.branch === b);
      const wt = host.worktreeOf(mine[0]!.runId as string);
      try {
        if (!host.deleteBranch(b, wt)) {
          res.skipped.push(`không xóa được nhánh ${b}`);
          continue;
        }
      } catch (e) {
        res.skipped.push(`không xóa được nhánh ${b}: ${e instanceof Error ? e.message : String(e)}`);
        continue;
      }
      for (const c of mine) host.repoint(c.id, final);
      res.pruned.push(b);
    }
  }

  if (opts.autoMerge) {
    try {
      host.release(finalCmd.runId as string);
      res.merged = true;
    } catch (e) {
      res.skipped.push(`chưa tự gộp vào nhánh gốc: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  return res;
}
