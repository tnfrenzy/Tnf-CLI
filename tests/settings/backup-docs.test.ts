import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const doc = readFileSync(resolve(__dirname, "..", "..", "docs", "backup-restore.md"), "utf8");

describe("docs/backup-restore.md", () => {
  it.each([
    ["tnf backup"],
    ["tnf restore"],
    ["--keep"],
    ["--list"],
    ["--yes"],
    ["--include-config"],
    ["controller.token"],
    ["cli-profiles"],
    ["đăng nhập lại"],
    ["LOCALAPPDATA"],
    ["prompt"],
    ["lịch sử"],
    ["khởi động lại"],
    ["tnf-prerestore-"],
    ["xoay vòng"],
    ["schema_newer"],
    ["migrate"],
    ["controller.json"],
  ])("mentions %s", (needle) => {
    expect(doc.toLowerCase()).toContain(needle.toLowerCase());
  });

  it("warns that token and profiles are not backed up", () => {
    const m = doc.slice(doc.indexOf("Không có (không bao giờ"));
    expect(m.indexOf("controller.token")).toBeGreaterThan(-1);
    expect(m.indexOf("cli-profiles")).toBeGreaterThan(-1);
  });
});
