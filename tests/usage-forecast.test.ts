import { describe, expect, it } from "vitest";
import { projectBlockEnd } from "../src/core/usage/usage-forecast.js";

const MIN = 60000;
const now = Date.parse("2026-01-01T03:00:00.000Z");
const mk = (ago: number, total: number) => ({
  start: "2026-01-01T00:00:00.000Z",
  end: "2026-01-01T05:00:00.000Z",
  firstAt: new Date(now - ago * MIN).toISOString(),
  total,
});
const flat = (n: number, v: number) =>
  Array.from({ length: n }, (_, i) => ({ t: now - (n - i) * MIN, tokens: v }));

describe("projectBlockEnd", () => {
  it("no_block", () => {
    expect(projectBlockEnd({ nowMs: now, block: null, minutes: [], limitTokens: 1 }).status).toBe("no_block");
  });
  it("insufficient under 10 min, computes at 10", () => {
    const f = (m: number) => projectBlockEnd({ nowMs: now, block: mk(m, m * 1000), minutes: flat(m, 1000), limitTokens: 99999 });
    expect(f(9).status).toBe("insufficient_data");
    expect(f(10).status).toBe("ok");
  });
  it("steady 1000/min, 30000 left -> 30 min", () => {
    const f = projectBlockEnd({ nowMs: now, block: mk(60, 60000), minutes: flat(60, 1000), limitTokens: 90000 });
    expect(f.tokensPerMin).toBeCloseTo(1000);
    expect(Date.parse(f.hitAt!) - now).toBeCloseTo(30 * MIN, -2);
    expect(f.willHitBeforeReset).toBe(true);
    expect(f.isEstimate).toBe(true);
    const g = projectBlockEnd({ nowMs: now, block: mk(60, 60000), minutes: flat(60, 1000), limitTokens: 90000, resetAtMs: now + 10 * MIN });
    expect(g.willHitBeforeReset).toBe(false);
    expect(g.resetAt).toBe(new Date(now + 10 * MIN).toISOString());
  });
  it("short spike is smoothed", () => {
    // 60 min, 30000 tokens all within the last minute: recent=1000/min, avg=500/min
    const f = projectBlockEnd({ nowMs: now, block: mk(60, 30000), minutes: [{ t: now - MIN, tokens: 30000 }], limitTokens: 100000 });
    expect(f.tokensPerMin).toBeCloseTo(0.7 * 1000 + 0.3 * 500);
  });
  it("no_limit and idle", () => {
    expect(projectBlockEnd({ nowMs: now, block: mk(60, 6000), minutes: flat(60, 100), limitTokens: null })).toMatchObject({ status: "no_limit", tokensPerMin: expect.any(Number) });
    expect(projectBlockEnd({ nowMs: now, block: mk(60, 0), minutes: [], limitTokens: 10 }).status).toBe("idle");
  });
  it("already over limit -> hitAt = now", () => {
    const f = projectBlockEnd({ nowMs: now, block: mk(60, 60000), minutes: flat(60, 1000), limitTokens: 50000 });
    expect(f.hitAt).toBe(new Date(now).toISOString());
  });
});
