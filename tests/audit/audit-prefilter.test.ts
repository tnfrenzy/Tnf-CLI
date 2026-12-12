import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { loadScriptTexts, prefilterVerdicts, ruleReason } from "../../src/core/audit/audit-prefilter.js";
import type { AuditFinding } from "../../src/core/audit/audit-types.js";

const f = (id: string, category: AuditFinding["category"], files: string[], evidence: string[] = []): AuditFinding => ({
  id, category, tier: "medium", confidence: "high", mode: "cleanup", title: id, detail: "d", files, evidence,
});

describe("audit rule pre-filter (no AI)", () => {
  it("dismisses third-party copies under vendor/", () => {
    expect(ruleReason(f("duplicate-1", "duplicate", ["tools/x/vendor/pannellum/a.js", "ui/public/vendor/pannellum/a.js"]), [])).toMatch(/vendor/);
  });
  it("dismisses duplicate test data under fixtures/", () => {
    expect(ruleReason(f("duplicate-3", "duplicate", ["fixtures/w/ok/a.jsonl", "fixtures/w/fix/a.jsonl"]), [])).toMatch(/fixtures/);
    expect(ruleReason(f("duplicate-4", "duplicate", ["fixtures/v/a.stl", "tests/fixtures/w/a.stl"]), [])).toMatch(/fixtures/);
  });
  it("dismisses a pair that a script copies itself", () => {
    const script = "Copy-Item (Join-Path $PSScriptRoot 'tnf.ico') (Join-Path $pub 'favicon.ico') -Force";
    expect(ruleReason(f("duplicate-2", "duplicate", ["installer/tnf.ico", "ui/public/favicon.ico"]), [script])).toMatch(/script/);
    expect(ruleReason(f("duplicate-2", "duplicate", ["installer/tnf.ico", "ui/public/favicon.ico"]), ["echo tnf.ico favicon.ico"])).toBeNull();
    expect(ruleReason(f("duplicate-2", "duplicate", ["installer/tnf.ico", "ui/public/favicon.ico"]), [])).toBeNull();
  });
  it("keeps real duplicates and mixed doc-path findings for the agent", () => {
    expect(ruleReason(f("duplicate-5", "duplicate", ["config/a.json", "config/spike/b.json"]), [])).toBeNull();
    expect(ruleReason(f("doc-path-9", "doc-path", ["docs/GUIDE.md"], ["report.md", "OfficePage.tsx"]), [])).toBeNull();
  });
  it("dismisses doc paths that are run-time files only", () => {
    expect(ruleReason(f("doc-path-12", "doc-path", ["models/x/README.md"], ["models/elevator-cabin/outputs/"]), [])).toMatch(/lúc chạy/);
    expect(ruleReason(f("doc-path-9", "doc-path", ["docs/GUIDE.md"], ["report.md"]), [])).toMatch(/lúc chạy/);
  });
  it("prefilterVerdicts returns dismiss verdicts with reasons only for matches", () => {
    const v = prefilterVerdicts([f("a", "duplicate", ["x/vendor/a", "y/vendor/a"]), f("b", "duplicate", ["p/q", "p/r"])], []);
    expect(v).toHaveLength(1);
    expect(v[0]).toMatchObject({ id: "a", verdict: "dismiss" });
    expect(v[0]!.reason.length).toBeGreaterThan(10);
  });
  it("loadScriptTexts reads scripts/, installer/ and .github/ text (bounded) and ignores node_modules", () => {
    const repo = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-pre-"));
    fs.mkdirSync(path.join(repo, "scripts"), { recursive: true });
    fs.mkdirSync(path.join(repo, "scripts", "node_modules"), { recursive: true });
    fs.writeFileSync(path.join(repo, "scripts", "a.ps1"), "Copy-Item a b");
    fs.writeFileSync(path.join(repo, "scripts", "node_modules", "x.js"), "ignored");
    fs.writeFileSync(path.join(repo, "scripts", "data.bin"), "not a script");
    expect(loadScriptTexts(repo)).toEqual(["Copy-Item a b"]);
    fs.rmSync(repo, { recursive: true, force: true });
  });
});
