import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const doc = readFileSync(new URL("../../docs/usage-forecast.md", import.meta.url), "utf8");

describe("docs/usage-forecast.md", () => {
  it("has the main sections", () => {
    for (const h of ["## Cách tính", "## Hai nguồn ước lượng hạn mức", "## Giới hạn", "## Quyền riêng tư", "## Nguồn ý tưởng"]) {
      expect(doc).toContain(h);
    }
  });
  it("states the formula and thresholds", () => {
    expect(doc).toContain("30 phút");
    expect(doc).toContain("0,7");
    expect(doc).toContain("0,3");
    expect(doc).toContain("dưới 10 phút");
  });
  it("names both limit sources", () => {
    expect(doc).toContain("rate_limit");
    expect(doc).toContain("max_block");
  });
  it("says estimate only, local only, and credits ccusage (MIT)", () => {
    expect(doc).toContain("ước tính");
    expect(doc).toContain("không phải hóa đơn");
    expect(doc).toContain("không đọc token chứng thực");
    expect(doc).toContain("ccusage");
    expect(doc).toContain("MIT");
  });
});
