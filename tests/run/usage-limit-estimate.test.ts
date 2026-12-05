import { describe, expect, it } from "vitest";
import { estimateLimitTokens } from "../../src/core/usage/usage-limit-estimate.js";
import type { UsageBlock } from "../../src/core/usage/usage-blocks.js";

const blk = (start: string, total: number): UsageBlock => ({
  start, end: start, firstAt: start, lastAt: start, entries: 1,
  input: 0, output: 0, cacheCreation: 0, cacheRead: 0, total,
});
const now = 1_800_000_000_000;
const active = blk("a", 40000);
const old = blk("o", 70000);
const base = { blocks: [old, active], activeBlock: active, fiveHourPct: 40, fiveHourResetsAt: now + 3600_000, observedAt: now - 60_000, nowMs: now };

describe("estimateLimitTokens", () => {
  it("uses rate_limit", () => {
    expect(estimateLimitTokens(base)).toEqual({ tokens: 100000, source: "rate_limit", resetAtMs: now + 3600_000 });
  });
  it("normalizes seconds", () => {
    expect(estimateLimitTokens({ ...base, fiveHourResetsAt: (now + 3600_000) / 1000 }).resetAtMs).toBe(now + 3600_000);
  });
  it("falls back on stale sample, low pct, past reset", () => {
    for (const o of [{ observedAt: now - 16 * 60_000 }, { fiveHourPct: 4 }, { fiveHourResetsAt: now - 1000 }]) {
      expect(estimateLimitTokens({ ...base, ...o })).toEqual({ tokens: 70000, source: "max_block", resetAtMs: null });
    }
  });
  it("null when nothing usable", () => {
    expect(estimateLimitTokens({ ...base, blocks: [active], fiveHourPct: null })).toEqual({ tokens: null, source: null, resetAtMs: null });
  });
});
