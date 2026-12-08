import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FRESHNESS_DEFAULTS } from "../../src/core/git/branch-freshness-types.js";

const doc = fs.readFileSync(path.resolve(__dirname, "../../docs/branch-freshness.md"), "utf8");

describe("docs/branch-freshness.md", () => {
  it.each([
    "## Mục đích",
    "## Cách tính behind/ahead và dò xung đột",
    "## Yêu cầu git 2.38+ và đường lùi",
    "## Giới hạn tần suất (FRESHNESS_DEFAULTS)",
    "## Trường freshness trong queue.json",
    "## Hai route",
    "## Điều kiện nút \"Cập nhật nhánh từ main\"",
    "## Cam kết an toàn",
    "## Vai debug",
  ])("có tiêu đề %s", (h) => {
    expect(doc).toContain(h);
  });

  it("nêu đúng hai route và git 2.38", () => {
    expect(doc).toContain("POST /api/projects/:name/queue/:id/freshness-check");
    expect(doc).toContain("POST /api/projects/:name/queue/:id/update-branch");
    expect(doc).toContain("merge-tree");
    expect(doc).toContain("2.38");
  });

  it("giá trị mặc định khớp mã", () => {
    expect(doc).toContain(`\`maxPerTick\`: ${FRESHNESS_DEFAULTS.maxPerTick}`);
    expect(doc).toContain(FRESHNESS_DEFAULTS.intervalMs.toLocaleString("en").replace(/,/g, " "));
  });
});
