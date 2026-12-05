import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RepoAuditModal, countByTier } from "../../ui/src/components/audit/RepoAuditModal";
import { dicts } from "../../ui/src/i18n";
import { AUDIT_MODES } from "../../src/core/audit/audit-types";
import { TASK_KEYS } from "../../src/core/audit/audit-plan";
import { readFileSync } from "node:fs";

const html = renderToStaticMarkup(createElement(RepoAuditModal, { project: "demo", onClose: () => undefined, onOpenQueue: () => undefined }));

describe("RepoAuditModal (first render)", () => {
  it("shows the intro, the five modes (all ticked) and the scan button", () => {
    expect(html).toContain(dicts.vi.audit_intro.slice(0, 20));
    for (const m of AUDIT_MODES) expect(html).toContain((dicts.vi as Record<string, string>)[`audit_mode_${m}`]);
    expect((html.match(/type="checkbox"[^>]*checked/g) ?? []).length).toBe(5);
    expect(html).toContain(dicts.vi.audit_scan);
    expect(html).not.toContain(dicts.vi.audit_apply);
  });

  it("countByTier splits low from review", () => {
    expect(countByTier([{ id: "a", title: "", tier: "low", mode: "docs", files: 0, findings: 0 }, { id: "b", title: "", tier: "medium", mode: "cleanup", files: 0, findings: 0 }, { id: "c", title: "", tier: "high", mode: "restructure", files: 0, findings: 0 }])).toEqual({ low: 1, review: 2 });
    expect(countByTier([])).toEqual({ low: 0, review: 0 });
  });
});

describe("i18n and button", () => {
  const keys = Object.keys(dicts.vi).filter((k) => k.startsWith("audit_"));
  it("every audit key exists in vi and en, and the english text has no Vietnamese", () => {
    expect(keys.length).toBeGreaterThan(40);
    const vi = dicts.vi as Record<string, string>;
    const en = dicts.en as Record<string, string>;
    for (const k of keys) {
      expect(en[k], k).toBeTruthy();
      expect(en[k], k).not.toMatch(/[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i);
      expect(vi[k], k).toBeTruthy();
    }
  });
  it("has a label for every mode and every task", () => {
    const vi = dicts.vi as Record<string, string>;
    for (const m of AUDIT_MODES) {
      expect(vi[`audit_mode_${m}`]).toBeTruthy();
      expect(vi[`audit_mode_${m}_desc`]).toBeTruthy();
    }
    for (const k of TASK_KEYS) expect(vi[`audit_task_${k.replace("-", "_")}`], k).toBeTruthy();
  });
  it("the left panel shows the broom button next to run, queue and ideas, only for environments with a repo", () => {
    const src = readFileSync("ui/src/components/LeftPanel.tsx", "utf8");
    expect(src).toContain("RepoAuditModal");
    expect(src).toMatch(/showQueue\(project\.name, project\.repo_path\) && \(\s*<button[^>]*icon-btn[^>]*t\.audit_tip/);
  });
});
