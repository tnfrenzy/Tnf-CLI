import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { FRESHNESS_DEFAULTS, isBranchFreshness, type BranchFreshness } from "../../src/core/git/branch-freshness-types.js";

const ok: BranchFreshness = {
  status: "stale",
  behind: 3,
  ahead: 1,
  conflictFiles: [],
  baseSha: "a".repeat(40),
  branchSha: null,
  mergeTreeSupported: true,
  checkedAt: 1000,
};

describe("branch-freshness-types", () => {
  it("defaults are positive", () => {
    for (const v of Object.values(FRESHNESS_DEFAULTS)) expect(v).toBeGreaterThan(0);
    expect(FRESHNESS_DEFAULTS.minGapMs).toBeLessThanOrEqual(FRESHNESS_DEFAULTS.intervalMs);
  });
  it("accepts valid values", () => {
    expect(isBranchFreshness(ok)).toBe(true);
    expect(isBranchFreshness({ ...ok, status: "conflict", conflictFiles: ["a.ts"], behind: null, ahead: null })).toBe(true);
  });
  it("rejects missing fields and wrong types", () => {
    expect(isBranchFreshness(null)).toBe(false);
    expect(isBranchFreshness("x")).toBe(false);
    const { status: _s, ...noStatus } = ok;
    expect(isBranchFreshness(noStatus)).toBe(false);
    expect(isBranchFreshness({ ...ok, status: "weird" })).toBe(false);
    expect(isBranchFreshness({ ...ok, behind: "3" })).toBe(false);
    expect(isBranchFreshness({ ...ok, behind: -1 })).toBe(false);
    expect(isBranchFreshness({ ...ok, conflictFiles: [1] })).toBe(false);
    expect(isBranchFreshness({ ...ok, conflictFiles: undefined })).toBe(false);
    expect(isBranchFreshness({ ...ok, mergeTreeSupported: 1 })).toBe(false);
    expect(isBranchFreshness({ ...ok, checkedAt: NaN })).toBe(false);
  });
  it("does not import child_process", () => {
    const src = fs.readFileSync("src/core/git/branch-freshness-types.ts", "utf8");
    expect(src).not.toMatch(/child_process|git\.js/);
  });
});
