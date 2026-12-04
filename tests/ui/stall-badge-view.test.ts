import { describe, expect, it } from "vitest";
import { stallBadgeView, type RunStallInfo } from "../../ui/src/run/stallBadge.js";

const NOW = 1_000_000_000;
const stall = (over: Partial<RunStallInfo> = {}): RunStallInfo => ({
  reason: "idle",
  detail: "x",
  detected_at: NOW - 125_000,
  dismissed_at: null,
  ...over,
});
const HIDDEN = { show: false, reasonKey: null, minutesAgo: 0 };

describe("stallBadgeView", () => {
  it("shows idle on a running run, floors minutes", () => {
    expect(stallBadgeView({ status: "running", stall: stall() }, NOW)).toEqual({
      show: true,
      reasonKey: "stall.reason.idle",
      minutesAgo: 2,
    });
  });

  it("maps repeat reason", () => {
    const v = stallBadgeView({ status: "running", stall: stall({ reason: "repeat" }) }, NOW);
    expect(v.show).toBe(true);
    expect(v.reasonKey).toBe("stall.reason.repeat");
  });

  it("hides for finished runs", () => {
    expect(stallBadgeView({ status: "done", stall: stall() }, NOW)).toEqual(HIDDEN);
    expect(stallBadgeView({ status: "completed", stall: stall() }, NOW)).toEqual(HIDDEN);
  });

  it("hides when dismissed", () => {
    expect(stallBadgeView({ status: "running", stall: stall({ dismissed_at: NOW - 1 }) }, NOW)).toEqual(HIDDEN);
  });

  it("shows when dismissed_at is undefined", () => {
    const s = stall({ dismissed_at: undefined as never });
    expect(stallBadgeView({ status: "running", stall: s }, NOW).show).toBe(true);
  });

  it("hides without stall", () => {
    expect(stallBadgeView({ status: "running" }, NOW)).toEqual(HIDDEN);
    expect(stallBadgeView({ status: "running", stall: null }, NOW)).toEqual(HIDDEN);
  });

  it("hides on unknown reason", () => {
    const s = stall({ reason: "weird" as never });
    expect(stallBadgeView({ status: "running", stall: s }, NOW)).toEqual(HIDDEN);
  });

  it("clock skew gives 0 minutes but still shows", () => {
    const v = stallBadgeView({ status: "running", stall: stall({ detected_at: NOW + 600_000 }) }, NOW);
    expect(v).toEqual({ show: true, reasonKey: "stall.reason.idle", minutesAgo: 0 });
  });

  it("NaN detected_at gives 0 minutes", () => {
    const v = stallBadgeView({ status: "running", stall: stall({ detected_at: NaN }) }, NOW);
    expect(v.minutesAgo).toBe(0);
  });
});
