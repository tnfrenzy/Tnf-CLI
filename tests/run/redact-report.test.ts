import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { RedactionTally } from "../../src/core/run/redact-event.js";
import { redactionNoticeText, writeRedactionReport } from "../../src/core/run/redact-report.js";

let tmp: string;
beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), "redact-report-"));
});
afterEach(() => {
  fs.rmSync(tmp, { recursive: true, force: true });
});

const tally = (over: Partial<RedactionTally> = {}): RedactionTally => ({
  total: 3,
  byKind: { "token-github": 2, "gia-tri-env": 1 },
  budgetExceeded: 0,
  positions: [{ kind: "token-github", where: "stdout", start: 5 }],
  ...over,
});

describe("writeRedactionReport", () => {
  it("total = 0 thì không tạo tệp và trả null", () => {
    const dir = path.join(tmp, "none");
    expect(writeRedactionReport(dir, tally({ total: 0, byKind: {}, positions: [] }))).toBeNull();
    expect(fs.existsSync(dir)).toBe(false);
  });

  it("ghi đủ total, byKind, positions, thời điểm; tạo thư mục", () => {
    const dir = path.join(tmp, "a", "b");
    const file = writeRedactionReport(dir, tally({ budgetExceeded: 1 }));
    expect(file).toBe(path.join(dir, "redactions.json"));
    const j = JSON.parse(fs.readFileSync(file!, "utf8"));
    expect(j.total).toBe(3);
    expect(j.byKind["token-github"]).toBe(2);
    expect(j.budgetExceeded).toBe(1);
    expect(j.positions).toEqual([{ kind: "token-github", where: "stdout", start: 5 }]);
    expect(Number.isNaN(Date.parse(j.writtenAt))).toBe(false);
  });

  it("thư mục không ghi được thì trả null, không ném", () => {
    const blocker = path.join(tmp, "file");
    fs.writeFileSync(blocker, "x");
    expect(writeRedactionReport(path.join(blocker, "sub"), tally())).toBeNull();
  });
});

describe("redactionNoticeText", () => {
  it("liệt kê số lần và loại", () => {
    expect(redactionNoticeText(tally())).toBe("Đã che 3 giá trị bí mật (token-github: 2, gia-tri-env: 1)");
  });

  it("cảnh báo khi budgetExceeded > 0", () => {
    const t = redactionNoticeText(tally({ budgetExceeded: 2 }));
    expect(t).toContain("quá thời gian");
    expect(t).toContain("luật chung");
  });
});
