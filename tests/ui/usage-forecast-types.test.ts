import { describe, expect, it } from "vitest";
import type { StatusResponse, UsageBlocks, UsageForecast } from "../../ui/src/types";

describe("UsageForecast types", () => {
  it("builds a UsageForecast and assigns it to StatusResponse", () => {
    const f: UsageForecast = {
      status: "ok",
      tokensPerMin: 1200,
      hitAt: "2026-12-03T10:00:00.000Z",
      willHitBeforeReset: true,
      resetAt: "2026-12-03T11:00:00.000Z",
      limitTokens: 1_000_000,
      isEstimate: true,
      limitSource: "rate_limit",
    };
    const s: Pick<StatusResponse, "usage_forecast" | "coding_run_median_ms"> = { usage_forecast: f, coding_run_median_ms: 5000 };
    const empty: Pick<StatusResponse, "usage_forecast" | "coding_run_median_ms"> = { usage_forecast: null, coding_run_median_ms: null };
    const m: Pick<UsageBlocks, "activeMinutes"> = { activeMinutes: [{ t: 0, tokens: 1 }] };
    expect(s.usage_forecast?.isEstimate).toBe(true);
    expect(empty.usage_forecast).toBeNull();
    expect(m.activeMinutes).toHaveLength(1);
  });
});
