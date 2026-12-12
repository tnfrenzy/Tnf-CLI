import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../../src/cli.ts", import.meta.url), "utf8");

describe("cli.ts nối lệnh backup/restore", () => {
  it("có nhánh backup và restore gọi hai hàm lệnh", () => {
    expect(src).toMatch(/cmd === "backup" \|\| cmd === "restore"/);
    expect(src).toContain("runBackupCommand(rest, ctx)");
    expect(src).toContain("runRestoreCommand(rest, ctx)");
  });

  it("chú thích đầu tệp và help có tnf backup và tnf restore", () => {
    const header = src.slice(0, src.indexOf("*/"));
    expect(header).toContain("tnf backup");
    expect(header).toContain("tnf restore");
    const help = src.slice(src.indexOf('cmd === "help"'), src.indexOf('cmd === "projects"'));
    expect(help).toContain("tnf backup");
    expect(help).toContain("tnf restore");
  });

  it("serve gọi applyPendingRestoreOnStart trước startServer và không thoát khi lỗi", () => {
    const serve = src.slice(src.indexOf('if (cmd === "serve")'), src.indexOf('if (cmd === "accounts")'));
    const apply = serve.indexOf("applyPendingRestoreOnStart(");
    const start = serve.indexOf("await startServer(");
    expect(apply).toBeGreaterThan(-1);
    expect(start).toBeGreaterThan(apply);
    expect(serve).not.toMatch(/restoreCode/);
  });
});
