import { describe, expect, it } from "vitest";
import { shouldShowRunFreshness } from "../../ui/src/run/runFreshness.js";
import type { BranchFreshness } from "../../ui/src/types.js";

const f: BranchFreshness = { status: "stale", behind: 2, ahead: 1, conflictFiles: [], baseSha: "a", branchSha: "b", mergeTreeSupported: true };
const base = { kind: "coding", branch: "tnf/x", merged: false, freshness: f };

describe("shouldShowRunFreshness", () => {
  it("shows for unmerged coding run with freshness", () => {
    expect(shouldShowRunFreshness(base)).toBe(true);
  });
  it("hides when merged", () => {
    expect(shouldShowRunFreshness({ ...base, merged: true })).toBe(false);
    expect(shouldShowRunFreshness({ ...base, merged: undefined })).toBe(false);
  });
  it("hides for non-coding, no branch, no freshness, or no meta", () => {
    expect(shouldShowRunFreshness({ ...base, kind: "research" })).toBe(false);
    expect(shouldShowRunFreshness({ ...base, branch: null })).toBe(false);
    expect(shouldShowRunFreshness({ ...base, freshness: null })).toBe(false);
    expect(shouldShowRunFreshness(null)).toBe(false);
  });
});
