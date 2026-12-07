import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AgentMdImport } from "../../ui/src/components/skills/AgentMdImport";
import { needsSaveConfirm } from "../../ui/src/skills/skillLint";
import type { UiSkillLintReport } from "../../ui/src/types";

const SRC_PATH = path.resolve(__dirname, "..", "..", "ui", "src", "components", "skills", "AgentMdImport.tsx");
const src = readFileSync(SRC_PATH, "utf8");
const html = renderToStaticMarkup(createElement(AgentMdImport, { onImported: () => undefined }));

const report = (ids: string[]): UiSkillLintReport => ({
  findings: ids.map((id) => ({ id, level: "warn" as const, source: "code" as const, field: "content" as const, message: "m", hint: "h" })),
  warnCount: ids.length,
  agent: "not_needed",
});

describe("AgentMdImport lint flow (source)", () => {
  it("calls api.lintLibraryEntry with deep: true after importLibraryMd", () => {
    const imp = src.indexOf("importLibraryMd");
    const lintCall = src.indexOf("api.lintLibraryEntry");
    expect(lintCall).toBeGreaterThan(-1);
    expect(src).toContain("deep: true");
    expect(lintCall).toBeGreaterThan(imp);
  });
  it("uses the lint helpers and strings", () => {
    for (const s of ["lintEntryKey(", "loadDismissed", "saveDismissed", "sl_checking", "sl_import_anyway", "needsSaveConfirm", "SkillLintTable"]) {
      expect(src).toContain(s);
    }
  });
  it("hides the old dangerKeywords block when a lint table exists", () => {
    expect(src).toMatch(/lint\s*===\s*null[\s\S]*dangerKeywords/);
  });
  it("keeps the textarea onChange line intact", () => {
    expect(src).toContain('setText(e.target.value); setFileName(""); reset();');
  });
  it("does not call lint from an effect", () => {
    expect(src).not.toContain("useEffect");
  });
});

describe("AgentMdImport initial render", () => {
  it("has no lint table or checking state", () => {
    expect(html).not.toContain("Đang kiểm");
    expect(html).not.toContain("<table");
  });
  it("import button is disabled with the normal label", () => {
    expect(html).toMatch(/<button disabled=""[^>]*>Nhập vào thư viện<\/button>/);
  });
});

describe("needsSaveConfirm", () => {
  it("true for undismissed WARN", () => {
    expect(needsSaveConfirm(report(["a", "b"]), ["a"])).toBe(true);
  });
  it("false when all dismissed", () => {
    expect(needsSaveConfirm(report(["a"]), ["a"])).toBe(false);
  });
  it("false for null", () => {
    expect(needsSaveConfirm(null, [])).toBe(false);
  });
});
