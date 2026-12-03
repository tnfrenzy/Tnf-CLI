import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { analyzeScope, scopeFromPrompt } from "../../src/core/run/scope-guard.js";

const ROOT = "D:/repo";
const present = new Set(["src", "src/core", "src/core/run", "src/core/run/run-launch.ts", "tests", "tests/run", "package.json", "ui", "ui/src"].map((p) => path.join(ROOT, p)));
const exists = (abs: string) => present.has(abs);

describe("scopeFromPrompt (no agent needed)", () => {
  it("takes existing files and folders named in the command, confident", () => {
    const r = scopeFromPrompt("Sửa src/core/run/run-launch.ts và thư mục ui/src/ rồi cập nhật package.json", ROOT, exists);
    expect(r).toEqual({ files: ["src/core/run/run-launch.ts", "ui/src/", "package.json"], confident: true, note: expect.any(String) });
  });
  it("accepts a NEW file whose folder exists (the command creates it)", () => {
    expect(scopeFromPrompt("Tạo tests/run/new-thing.test.ts mới", ROOT, exists)?.files).toEqual(["tests/run/new-thing.test.ts"]);
  });
  it("returns null (agent decides) when no path is named or one cannot be placed", () => {
    expect(scopeFromPrompt("Làm cho nhanh hơn", ROOT, exists)).toBeNull();
    expect(scopeFromPrompt("Sửa src/core/run/run-launch.ts và gen/missing/dir/x.ts", ROOT, exists)).toBeNull();
  });
  it("ignores URLs, versions, absolute paths and parent paths", () => {
    expect(scopeFromPrompt("Xem https://example.com/a/b.html phiên bản 0.1.8 và D:/other/x.ts và ../up/y.ts", ROOT, exists)).toBeNull();
    expect(scopeFromPrompt("Dùng https://example.com/a/b.html nhưng sửa package.json", ROOT, exists)?.files).toEqual(["package.json"]);
  });
});

describe("analyzeScope uses it before any agent", () => {
  it("does not start a run when the command names files of the repo, and still asks the agent otherwise", async () => {
    const repo = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-scope-"));
    fs.mkdirSync(path.join(repo, "src"), { recursive: true });
    fs.writeFileSync(path.join(repo, "src", "a.ts"), "x");
    let started = 0;
    const deps = {
      config: {} as never,
      getProject: () => ({ repo_path: repo }),
      manager: { startRun: async () => { started++; return { id: "x" }; }, waitFor: async () => ({ status: "done", result_text: ["```json", '{"files":["src/"],"confident":true}', "```"].join(String.fromCharCode(10)) }) },
    };
    const named = await analyzeScope(deps as never, "p", "Sửa src/a.ts");
    expect(named).toMatchObject({ files: ["src/a.ts"], confident: true });
    expect(started).toBe(0);
    const vague = await analyzeScope(deps as never, "p", "Làm gọn phần chạy lệnh");
    expect(started).toBe(1);
    expect(vague.confident).toBe(true);
    fs.rmSync(repo, { recursive: true, force: true });
  });
});
