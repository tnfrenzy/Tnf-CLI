import { describe, expect, it } from "vitest";
import {
  DEFAULT_EXPECTED_RUN_MS,
  forecastNotice,
  formatHitTime,
  shouldWarnBeforeRun,
} from "../../ui/src/run/usageForecast.js";
import type { UsageForecast } from "../../ui/src/types.js";

const t = { usage_forecast_line: "Hit about {time} (estimate)", usage_forecast_no_hit: "No hit (estimate)" };
const mk = (o: Partial<UsageForecast>): UsageForecast => ({
  status: "ok", tokensPerMin: 10, hitAt: null, willHitBeforeReset: false,
  resetAt: null, limitTokens: 100, isEstimate: true, limitSource: "rate_limit", ...o,
});
const localIso = (h: number, m: number) => new Date(2026, 0, 5, h, m, 0).toISOString();

describe("usageForecast", () => {
  it("formats local HH:MM zero-padded", () => {
    expect(formatHitTime(localIso(7, 5))).toBe("07:05");
    expect(formatHitTime(localIso(23, 59))).toBe("23:59");
  });
  it("hides for non-ok and empty", () => {
    for (const status of ["insufficient_data", "no_limit", "idle", "no_block"] as const)
      expect(forecastNotice(mk({ status }), t)).toBeNull();
    expect(forecastNotice(null, t)).toBeNull();
    expect(forecastNotice(undefined, t)).toBeNull();
  });
  it("inserts time or no-hit text", () => {
    expect(forecastNotice(mk({ willHitBeforeReset: true, hitAt: localIso(9, 3) }), t)).toBe("Hit about 09:03 (estimate)");
    expect(forecastNotice(mk({}), t)).toBe("No hit (estimate)");
  });
  it("replaces {time} without special patterns", () => {
    const line = { ...t, usage_forecast_line: "{time}" };
    expect(forecastNotice(mk({ willHitBeforeReset: true, hitAt: localIso(1, 2) }), line)).toBe("01:02");
  });
  it("warns only when hit lands before expected end", () => {
    const now = Date.UTC(2026, 0, 5, 10, 0, 0);
    const at = (min: number) => new Date(now + min * 60000).toISOString();
    const f = (min: number) => mk({ willHitBeforeReset: true, hitAt: at(min) });
    expect(shouldWarnBeforeRun(f(10), now, 20 * 60000)).toBe(true);
    expect(shouldWarnBeforeRun(f(30), now, 20 * 60000)).toBe(false);
    expect(shouldWarnBeforeRun(f(29), now, null)).toBe(true);
    expect(shouldWarnBeforeRun(f(31), now, 0)).toBe(false);
    expect(DEFAULT_EXPECTED_RUN_MS).toBe(1800000);
    expect(shouldWarnBeforeRun(mk({ hitAt: at(1) }), now)).toBe(false);
    expect(shouldWarnBeforeRun(null, now)).toBe(false);
    expect(shouldWarnBeforeRun({ ...f(1), status: "idle" }, now)).toBe(false);
  });
});
