import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const src = readFileSync("ui/src/pages/CommandPage.tsx", "utf8");

describe("CommandPage usage forecast warning", () => {
  it("uses shouldWarnBeforeRun with coding_run_median_ms", () => {
    expect(src).toContain("shouldWarnBeforeRun(status.usage_forecast, Date.now(), status.coding_run_median_ms)");
  });
  it("renders run_warn and note, with formatHitTime", () => {
    expect(src).toContain("t.usage_forecast_run_warn");
    expect(src).toContain("t.usage_forecast_note");
    expect(src).toContain("formatHitTime(");
  });
  it("does not disable the run button because of the forecast", () => {
    const btn = src.split("\n").find((l) => l.includes('className="primary"') && l.includes("submit()"))!;
    expect(btn).not.toMatch(/forecast/i);
  });
});
