import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildLintRequest, lintKeyFor, runLint, shouldSkipLint } from "../../ui/src/skills/lintGate";
import { needsSaveConfirm } from "../../ui/src/skills/skillLint";
import type { UiSkillLintReport } from "../../ui/src/types";

const warnReport: UiSkillLintReport = {
  findings: [
    { id: "w1", level: "warn", source: "code", field: "name", message: "m", hint: "h" },
    { id: "p1", level: "pass", source: "code", field: "content", message: "m", hint: "h" },
  ],
  warnCount: 1,
  agent: "not_needed",
};

describe("lintGate", () => {
  it("buildLintRequest role", () => {
    const r = buildLintRequest("role", { id: "a", description: "d", prompt: "p", tools: ["x"] });
    expect(r).toEqual({ kind: "role", name: "a", description: "d", content: "p", tools: ["x"], deep: false });
  });

  it("buildLintRequest item prompt và skill", () => {
    for (const k of ["prompt", "skill"] as const) {
      const r = buildLintRequest(k, { name: "n", content: "c" });
      expect(r).toEqual({ kind: k, name: "n", content: "c", deep: false });
      expect("description" in r).toBe(false);
      expect("tools" in r).toBe(false);
    }
    expect(buildLintRequest("skill", { name: "n", content: "c" }, true).deep).toBe(true);
  });

  it("lintKeyFor", () => {
    expect(lintKeyFor("role", "", "").endsWith(":")).toBe(false);
    expect(lintKeyFor("skill", "id1", "nm").endsWith(":id1")).toBe(true);
    expect(lintKeyFor("skill", "", "nm").endsWith(":nm")).toBe(true);
  });

  it("runLint", async () => {
    expect(await runLint({}, async () => { throw new Error("net"); })).toBeNull();
    expect(await runLint({}, async () => ({ report: warnReport }))).toBe(warnReport);
  });

  it("needsSaveConfirm", () => {
    expect(needsSaveConfirm(warnReport, [])).toBe(true);
    expect(needsSaveConfirm(warnReport, ["w1"])).toBe(false);
    expect(needsSaveConfirm(null, [])).toBe(false);
  });

  it("LibraryPage nối lint (mã nguồn)", () => {
    const src = readFileSync("ui/src/pages/LibraryPage.tsx", "utf8");
    expect(src).toContain("useSkillLint()");
    expect(src).toContain("SkillLintTable");
    expect(src).toContain("sl_save_anyway");
    expect(src).toContain("needsSaveConfirm(lint.report, lint.dismissed)");
    expect(src).toContain('buildLintRequest("role", role)');
    expect(src).toContain("buildLintRequest(item.type, item)");
    expect(src).toContain("lint.deep(");
    expect(src).toContain("lint.toggleDismiss");
    expect(src.match(/setRole\(d\)/g)?.length).toBe(1);
    expect(src.match(/setItem\(d\)/g)?.length).toBe(1);
    expect(src.match(/\bsetRole\(/g)?.length).toBe(1);
    expect(src.match(/\bsetItem\(/g)?.length).toBe(1);
    expect(src).toContain("lint.clear()");
  });

  it("LibraryPage: gate trước khi lưu, bảng vẫn hiện sau dismiss", () => {
    const src = readFileSync("ui/src/pages/LibraryPage.tsx", "utf8");
    expect(src.indexOf("gate(")).toBeGreaterThan(-1);
    expect(src.indexOf("gate(")).toBeLessThan(src.indexOf("api.saveLibraryRole"));
    expect(src.indexOf("gate(")).toBeLessThan(src.indexOf("api.saveLibraryItem"));
    expect(src).toContain("putRole(null); void reload()");
    expect(src).toContain("putItem(null); void reload()");
    expect(src).not.toContain("SkillFormPopup");
    expect(src).toContain("lint.report.warnCount > 0");
    expect(src).not.toContain("{roleWarn && lint.report");
    expect(src).not.toContain("{itemWarn && lint.report");
  });

  it("useSkillLint có runLint, clear, setDismissed([])", () => {
    const src = readFileSync("ui/src/skills/useSkillLint.ts", "utf8");
    expect(src).toContain("runLint");
    expect(src).toContain("clear");
    expect(src).toContain("setDismissed([])");
  });

  it("shouldSkipLint", () => {
    expect(shouldSkipLint(warnReport, "a", "b", [])).toBe(false);
    expect(shouldSkipLint(warnReport, "a", "a", [])).toBe(true);
    expect(shouldSkipLint(warnReport, "a", "a", ["w1"])).toBe(false);
    expect(shouldSkipLint(null, "a", "a", [])).toBe(false);
  });
});
