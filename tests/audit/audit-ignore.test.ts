import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { applyIgnore, diffFindings, findingKey, globToRegExp, isIgnored, parseIgnore } from "../../src/core/audit/audit-ignore.js";
import { scanRepo } from "../../src/core/audit/audit-scan.js";
import { AuditStore } from "../../src/core/audit/audit-store.js";
import type { AuditFinding } from "../../src/core/audit/audit-types.js";

const dirs: string[] = [];
afterAll(() => dirs.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));

const F = (category: AuditFinding["category"], files: string[], title = "t"): AuditFinding => ({ id: "x-1", category, tier: "medium", confidence: "high", mode: "cleanup", title, detail: "", files, evidence: [] });

describe("globToRegExp", () => {
  it("handles **, *, ?, trailing slash and bare names", () => {
    expect(globToRegExp("docs/**").test("docs/a/b.md")).toBe(true);
    expect(globToRegExp("docs/**").test("src/docs/a.md")).toBe(false);
    expect(globToRegExp("**/vendor/**").test("ui/public/vendor/x.js")).toBe(true);
    expect(globToRegExp("*.bak").test("a/b/old.bak")).toBe(true);
    expect(globToRegExp("src/*.ts").test("src/a.ts")).toBe(true);
    expect(globToRegExp("src/*.ts").test("src/sub/a.ts")).toBe(false);
    expect(globToRegExp("file?.txt").test("file1.txt")).toBe(true);
    expect(globToRegExp("fixtures/").test("fixtures/a/b.json")).toBe(true);
    expect(globToRegExp("a.b").test("axb")).toBe(false);
  });
});

describe("parseIgnore and applyIgnore", () => {
  const rules = parseIgnore("# comment\n\nfixtures/**\nduplicate:config/spike/*\nunused-import:ui/old.tsx\n");
  it("parses categories, globs and skips comments", () => {
    expect(rules).toHaveLength(3);
    expect(rules[0]!.category).toBeNull();
    expect(rules[1]!.category).toBe("duplicate");
    expect(isIgnored("junk", "fixtures/a.json", rules)).toBe(true);
    expect(isIgnored("junk", "config/spike/x.json", rules)).toBe(false);
    expect(isIgnored("duplicate", "config/spike/x.json", rules)).toBe(true);
  });
  it("drops a finding when all its files are ignored, trims it when only some are", () => {
    const r = applyIgnore([F("duplicate", ["fixtures/a", "fixtures/b"]), F("duplicate", ["fixtures/a", "src/keep.ts"]), F("junk", ["x.bak"])], rules);
    expect(r.hidden).toBe(1);
    expect(r.kept).toHaveLength(2);
    expect(r.kept[0]!.files).toEqual(["src/keep.ts"]);
    expect(r.kept[1]!.files).toEqual(["x.bak"]);
  });
  it("no rules changes nothing; findings without files are kept", () => {
    const f = [F("junk", [])];
    expect(applyIgnore(f, []).kept).toEqual(f);
    expect(applyIgnore(f, rules).kept).toEqual(f);
  });
});

describe("diffFindings", () => {
  it("counts new, handled and unchanged findings regardless of ids", () => {
    const prev = [F("junk", ["a.bak"]), F("duplicate", ["x", "y"]), F("unused-import", ["s.ts"])];
    const now = [{ ...F("junk", ["a.bak"]), id: "junk-9" }, F("duplicate", ["p", "q"])];
    const d = diffFindings("20261130-100000", prev, now);
    expect(d).toEqual({ previousId: "20261130-100000", added: 1, resolved: 2, unchanged: 1 });
    expect(findingKey(F("junk", ["b", "a"]))).toBe("junk|a,b");
  });
});

describe("scanRepo with ignore rules", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-ign-"));
  dirs.push(root);
  const w = (rel: string, text: string) => {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), text, "utf8");
  };
  w("a.bak", "x");
  w("keep/b.bak", "y");
  w("package.json", "{}");
  const files = ["a.bak", "keep/b.bak", "package.json"];

  it("an app-side rule hides a finding and the report counts it", () => {
    const r = scanRepo(root, { project: "t", modes: ["cleanup"], files, ignore: ["junk:a.bak", "junk:keep/**"] });
    expect(r.findings.filter((f) => f.category === "junk")).toEqual([]);
    expect(r.ignored).toBe(1);
  });
  it("the repo's own .audit-ignore is read too", () => {
    w(".audit-ignore", "# only the keep folder\nkeep/**\n");
    const r = scanRepo(root, { project: "t", modes: ["cleanup"], files: [...files, ".audit-ignore"] });
    const junk = r.findings.find((f) => f.category === "junk")!;
    expect(junk.files).toEqual(["a.bak"]);
  });
  it("AuditStore keeps the list, deduplicated, and refuses bad rules", () => {
    const data = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-ign-data-"));
    dirs.push(data);
    const s = new AuditStore(data);
    expect(s.getIgnore("p")).toEqual([]);
    s.addIgnore("p", ["junk:a.bak", "junk:a.bak", "  ", "x".repeat(300)]);
    expect(s.addIgnore("p", ["duplicate:b/**"])).toEqual(["junk:a.bak", "duplicate:b/**"]);
    expect(s.getIgnore("p")).toEqual(["junk:a.bak", "duplicate:b/**"]);
  });
});

describe("AuditStore.list is not confused by ignore.json", () => {
  it("newest report is still first with limit 1 after rules were saved", () => {
    const data = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-ign-list-"));
    dirs.push(data);
    const s = new AuditStore(data);
    const rep = (id: string) => ({ id, project: "p", createdAt: 1, repoPath: "x", modes: ["cleanup" as const], facts: { scripts: [], verify: null, docFiles: [], trackedFiles: 0, textFilesRead: 0, notes: [] }, findings: [], skipped: [] });
    s.save(rep("20261130-100000"), "# a");
    s.save(rep("20261130-110000"), "# b");
    s.addIgnore("p", ["junk:x"]);
    expect(s.list("p", 1).map((x) => x.id)).toEqual(["20261130-110000"]);
    expect(s.list("p").map((x) => x.id)).toEqual(["20261130-110000", "20261130-100000"]);
  });
});
