import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SkillLintTable } from "../../ui/src/components/skills/SkillLintTable";
import type { UiSkillLintReport } from "../../ui/src/types";

const SRC = path.resolve(__dirname, "..", "..", "ui", "src", "components", "skills", "SkillLintTable.tsx");
const mk = (over: Partial<UiSkillLintReport> = {}): UiSkillLintReport => ({
  findings: [
    { id: "name_ok", level: "pass", source: "code", field: "name", message: "Tên hợp lệ", hint: "" },
    { id: "desc_short", level: "warn", source: "code", field: "description", message: "Mô tả ngắn", hint: "Thêm chi tiết", excerpt: "<img src=x onerror=1>" },
  ],
  warnCount: 1,
  agent: "skipped",
  ...over,
});
const render = (r: UiSkillLintReport, dismissed: string[] = [], onDeep?: () => void) =>
  renderToStaticMarkup(createElement(SkillLintTable, { report: r, dismissed, onToggleDismiss: () => undefined, onDeep }));

describe("SkillLintTable", () => {
  it("shows PASS and WARN labels with one dismiss checkbox", () => {
    const h = render(mk());
    expect(h).toContain("ĐẠT");
    expect(h).toContain("CẢNH BÁO");
    expect(h.match(/type="checkbox"/g)).toHaveLength(1);
    expect(h).toContain("Bỏ qua");
  });
  it("deep button only when skipped and onDeep", () => {
    expect(render(mk(), [], () => undefined)).toContain("Chấm sâu bằng agent</button>");
    expect(render(mk())).not.toContain("Chấm sâu bằng agent</button>");
    expect(render(mk({ agent: "done" }), [], () => undefined)).not.toContain("</button>");
  });
  it("escapes excerpt HTML", () => {
    const h = render(mk());
    expect(h).toContain("<code>&lt;img src=x onerror=1&gt;</code>");
    expect(h).not.toContain("<img");
  });
  it("dims dismissed warnings and counts them", () => {
    const h = render(mk(), ["desc_short"]);
    expect(h).toContain("opacity:0.45");
    expect(h).toContain("Đã bỏ qua 1 cảnh báo");
  });
  it("shows all-pass when no warnings", () => {
    const h = render(mk({ findings: [mk().findings[0]], warnCount: 0, agent: "not_needed" }));
    expect(h).toContain("Tất cả kiểm tra đều đạt");
  });
  it("never uses dangerouslySetInnerHTML", () => {
    expect(readFileSync(SRC, "utf8")).not.toContain("dangerouslySetInnerHTML");
  });
});
