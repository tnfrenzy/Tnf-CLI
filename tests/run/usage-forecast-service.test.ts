import { describe, expect, it, vi } from "vitest";
import { createUsageForecastCache } from "../../src/core/usage/usage-forecast-service.js";

const NOW = Date.parse("2026-12-03T12:00:00Z");
const start = NOW - 60 * 60_000;
function scanResult() {
  const minutes = Array.from({ length: 60 }, (_, i) => ({ t: start + i * 60_000, tokens: 1000 }));
  const block = {
    start: new Date(start).toISOString(),
    end: new Date(start + 5 * 3600_000).toISOString(),
    firstAt: new Date(start).toISOString(),
    lastAt: new Date(NOW).toISOString(),
    entries: 60, total: 60000,
  } as any;
  return { byDay: [], bySession: [], blocks: [block], activeBlock: block, activeMinutes: minutes } as any;
}

describe("usage forecast cache", () => {
  it("first get null + one scan; after refresh returns payload; no extra scans within ttl", async () => {
    const scan = vi.fn(async () => scanResult());
    const c = createUsageForecastCache({ scan, now: () => NOW });
    expect(c.get(null)).toBeNull();
    expect(c.get(null)).toBeNull();
    expect(scan).toHaveBeenCalledTimes(1);
    await c.refresh();
    const p = c.get(null);
    expect(p).not.toBeNull();
    expect(p!.isEstimate).toBe(true);
    c.get(null);
    expect(scan).toHaveBeenCalledTimes(1);
  });
  it("scan error yields null without throwing", async () => {
    const c = createUsageForecastCache({ scan: async () => { throw new Error("x"); }, now: () => NOW });
    expect(c.get(null)).toBeNull();
    await c.refresh();
    expect(c.get(null)).toBeNull();
  });
  it("resetAt is the earlier of block.end and resets_at", async () => {
    const c = createUsageForecastCache({ scan: async () => scanResult(), now: () => NOW });
    await c.refresh();
    const earlier = Math.floor((NOW + 30 * 60_000) / 1000);
    const p = c.get({ five_hour_pct: 50, five_hour_resets_at: earlier, observed_at: NOW } as any);
    expect(p!.resetAt).toBe(new Date(earlier * 1000).toISOString());
    const later = Math.floor((NOW + 10 * 3600_000) / 1000);
    const p2 = c.get({ five_hour_pct: 50, five_hour_resets_at: later, observed_at: NOW } as any);
    expect(p2!.resetAt).toBe(new Date(start + 5 * 3600_000).toISOString());
  });
});
