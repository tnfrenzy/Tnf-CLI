import { describe, expect, it } from "vitest";
import { finishIdea, type IdeaFinishHost } from "../../src/core/queue/idea-finish.js";

type Cmd = { id: string; status: string; branch: string | null; runId: string | null; auto?: string };
const cmd = (id: string, status: string, branch: string | null, auto?: string): Cmd => ({ id, status, branch, runId: branch ? `run-${id}` : null, ...(auto ? { auto } : {}) });

/** parents: branch -> branches it contains (transitively listed by the test). */
function host(cmds: Cmd[], contains: Record<string, string[]>, over: Partial<IdeaFinishHost> = {}) {
  const calls = { deleted: [] as string[], repointed: [] as string[], released: [] as string[] };
  const h: IdeaFinishHost = {
    commands: () => cmds as never,
    isAncestor: (a, b) => (contains[b] ?? []).includes(a),
    worktreeOf: (runId) => `wt/${runId}`,
    deleteBranch: (b) => (calls.deleted.push(b), true),
    repoint: (id, b) => void calls.repointed.push(`${id}->${b}`),
    release: (runId) => void calls.released.push(runId),
    ...over,
  };
  return { h, calls };
}
const chain = { "b-final": ["b-1", "b-2"], "b-2": ["b-1"] };

describe("finishIdea", () => {
  const done = () => [cmd("a", "đã commit", "b-1"), cmd("b", "đã commit", "b-2"), cmd("integrate", "đã commit", "b-final", "integrate"), cmd("fr", "đã commit", "b-final", "final-review")];

  it("deletes the smaller branches, points their commands at the last branch, then merges the last branch", () => {
    const { h, calls } = host(done(), chain);
    const r = finishIdea(h, { prune: true, autoMerge: true });
    expect(r.finalBranch).toBe("b-final");
    expect(calls.deleted.sort()).toEqual(["b-1", "b-2"]);
    expect(calls.repointed.sort()).toEqual(["a->b-final", "b->b-final"]);
    expect(calls.released).toEqual(["run-fr"]); // the final-review run
    expect(r.merged).toBe(true);
    expect(r.pruned.sort()).toEqual(["b-1", "b-2"]);
  });

  it("prune off keeps the branches; autoMerge off does not merge", () => {
    const { h, calls } = host(done(), chain);
    const r = finishIdea(h, { prune: false, autoMerge: false });
    expect(calls).toEqual({ deleted: [], repointed: [], released: [] });
    expect(r.finalBranch).toBe("b-final");
  });

  it("does nothing while the idea still has a failed, running or waiting command", () => {
    for (const st of ["lỗi", "đang chạy", "đã duyệt", "chờ duyệt"]) {
      const { h, calls } = host([...done(), cmd("x", st, null)], chain);
      const r = finishIdea(h, { prune: true, autoMerge: true });
      expect(calls.deleted).toEqual([]);
      expect(calls.released).toEqual([]);
      expect(r.skipped[0]).toContain("chưa xong");
    }
  });

  it("does nothing when the branches do not join into one last branch", () => {
    const { h, calls } = host([cmd("a", "đã commit", "b-1"), cmd("b", "đã commit", "b-2")], {});
    const r = finishIdea(h, { prune: true, autoMerge: true });
    expect(calls.deleted).toEqual([]);
    expect(calls.released).toEqual([]);
    expect(r.skipped[0]).toContain("chưa nối thành một nhánh cuối");
  });

  it("a branch that cannot be deleted is kept and its commands stay put; a failing merge is reported, not thrown", () => {
    const { h, calls } = host(done(), chain, {
      deleteBranch: (b) => (b === "b-1" ? false : true),
      release: () => {
        throw new Error("Repo đích còn thay đổi chưa commit");
      },
    });
    const r = finishIdea(h, { prune: true, autoMerge: true });
    expect(r.pruned).toEqual(["b-2"]);
    expect(calls.repointed).toEqual(["b->b-final"]); // only the branch that was really deleted is repointed
    expect(r.merged).toBe(false);
    expect(r.skipped.join(" | ")).toContain("b-1");
    expect(r.skipped.join(" | ")).toContain("chưa tự gộp");
  });

  it("an idea with one branch only (nothing to prune) just merges", () => {
    const { h, calls } = host([cmd("a", "đã commit", "b-1"), cmd("b", "đã commit", "b-1")], {});
    const r = finishIdea(h, { prune: true, autoMerge: true });
    expect(calls.deleted).toEqual([]);
    expect(calls.released).toHaveLength(1);
    expect(r.merged).toBe(true);
  });
});
