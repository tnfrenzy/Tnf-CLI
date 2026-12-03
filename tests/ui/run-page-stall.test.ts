import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const src = readFileSync(new URL("../../ui/src/pages/RunPage.tsx", import.meta.url), "utf8");

describe("RunPage stall badge wiring", () => {
  it("imports the component", () => {
    expect(src).toContain('import { StallBadge } from "../components/run/StallBadge"');
  });

  it("renders it with the run and reloads via loadMeta", () => {
    expect(src).toContain("<StallBadge run={run}");
    expect(src).toContain("onChanged={() => void loadMeta()}");
  });

  it("is placed after the quota resume block and before the context warning", () => {
    const quota = src.indexOf("<QuotaResumeCountdown");
    const badge = src.indexOf("<StallBadge");
    const depth = src.indexOf("{depth >= 3 &&");
    expect(quota).toBeGreaterThan(-1);
    expect(badge).toBeGreaterThan(quota);
    expect(badge).toBeLessThan(depth);
  });
});
