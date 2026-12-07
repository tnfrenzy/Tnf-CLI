import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const file = path.resolve(__dirname, "..", "..", "docs", "stall-watch.md");

describe("docs/stall-watch.md", () => {
  it("exists", () => {
    expect(existsSync(file)).toBe(true);
  });

  it("mentions the tuning keys and the webhook event", () => {
    const doc = readFileSync(file, "utf8");
    for (const k of ["stallIdleMinutes", "stallRepeatLimit", "stallAutoStop", "run.stalled"]) {
      expect(doc).toContain(k);
    }
  });

  it("mentions the config keys", () => {
    const doc = readFileSync(file, "utf8");
    for (const k of ["stallWatch", "stallWatchEnabled", "longToolMinutes"]) {
      expect(doc).toContain(k);
    }
  });

  it("states ranges and defaults", () => {
    const doc = readFileSync(file, "utf8");
    for (const k of ["5..240", "3..50", "10..360", "| 20 |", "| 8 |", "| 90 |"]) {
      expect(doc).toContain(k);
    }
  });

  it("states autoStop is off by default", () => {
    const doc = readFileSync(file, "utf8");
    expect(/(autoStop|tự dừng)[^\n]{0,80}mặc định[^\n]{0,80}tắt|mặc định[^\n]{0,80}(autoStop|tự dừng)[^\n]{0,80}tắt|(autoStop|tự dừng)[^\n]{0,40}mặc định tắt/i.test(doc)).toBe(true);
  });
});
