import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { backtickPaths, detectVerify, duplicateFindings, importSpecifiers, isScannedDoc, junkFindings, reportId, resolveImport, scanRepo, structureFindings, unusedImportNames } from "../../src/core/audit/audit-scan.js";
import { planCommands, neutralize, defaultTasks } from "../../src/core/audit/audit-plan.js";
import { memorySuggestions, renderReport } from "../../src/core/audit/audit-report.js";
import { AuditStore } from "../../src/core/audit/audit-store.js";
import { checkBodySafety } from "../../src/core/queue/queue-plan.js";

const dirs: string[] = [];
function repo(files: Record<string, string>): string {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-audit-"));
  dirs.push(d);
  for (const [rel, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(d, rel)), { recursive: true });
    fs.writeFileSync(path.join(d, rel), text, "utf8");
  }
  return d;
}
afterAll(() => dirs.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));

describe("unusedImportNames", () => {
  it("finds names imported but never used, ignores used, side-effect and React", () => {
    const text = [
      'import React from "react";',
      'import { a, b as c, type T } from "./x";',
      'import fs from "node:fs";',
      'import "./side-effect";',
      'import * as ns from "./ns";',
      "export const v = a + 1;",
    ].join("\n");
    expect(unusedImportNames(text).sort()).toEqual(["T", "c", "fs", "ns"]);
  });
  it("counts a name used only in a type position or a template as used", () => {
    expect(unusedImportNames('import { X, Y } from "./m";\nconst k: X = `${Y}`;')).toEqual([]);
  });
  it("handles multi-line named imports", () => {
    expect(unusedImportNames('import {\n  one,\n  two,\n} from "./m";\nexport default one;')).toEqual(["two"]);
  });
});

describe("imports and paths", () => {
  it("collects specifiers and resolves .js to .ts, extensionless and index files", () => {
    expect(importSpecifiers('import a from "./a.js"; const b = require("./b"); await import("../c"); export * from "./d";').sort()).toEqual(["../c", "./a.js", "./b", "./d"]);
    const tracked = new Set(["src/a.ts", "src/b.ts", "c/index.ts"]);
    expect(resolveImport("src/x.ts", "./a.js", tracked)).toBe("src/a.ts");
    expect(resolveImport("src/x.ts", "./b", tracked)).toBe("src/b.ts");
    expect(resolveImport("src/x.ts", "../c", tracked)).toBe("c/index.ts");
    expect(resolveImport("src/x.ts", "react", tracked)).toBeNull();
  });
  it("backtickPaths keeps repo paths and drops urls, globs, placeholders and absolute paths", () => {
    const text = "`src/core/a.ts` `https://x.y/z` `src/*.ts` `<id>/x` `C:\\\\x\\\\y` `~/a/b` `npm run test` `package.json` `docs/` `a.b`";
    expect(backtickPaths(text).sort()).toEqual(["docs/", "package.json", "src/core/a.ts"]);
  });
  it("isScannedDoc excludes archive, audits and changelog", () => {
    expect(isScannedDoc("CLAUDE.md")).toBe(true);
    expect(isScannedDoc("docs/HANDOVER.md")).toBe(true);
    expect(isScannedDoc("docs/archive/x.md")).toBe(false);
    expect(isScannedDoc("docs/audits/20261130-101010.md")).toBe(false);
    expect(isScannedDoc("src/readme-notes.txt")).toBe(false);
  });
  it("detectVerify uses typecheck and test:fast, then test", () => {
    expect(detectVerify({ typecheck: "tsc", "test:fast": "v", test: "v" })).toBe("npm run typecheck && npm run test:fast");
    expect(detectVerify({ test: "v" })).toBe("npm test");
    expect(detectVerify({ build: "x" })).toBeNull();
  });
});

describe("scanRepo on a small repo", () => {
  const root = repo({
    "package.json": JSON.stringify({ name: "t", scripts: { typecheck: "tsc", "test:fast": "vitest" }, dependencies: { lodash: "1", used: "1" }, devDependencies: { typescript: "5", "@types/node": "1" } }),
    "src/main.ts": 'import { helper } from "./helper.js";\nimport { gone } from "./helper.js";\nimport used from "used";\nconsole.log(helper(), used);\n',
    "src/helper.ts": "export const helper = () => 1;\nexport const gone = 2;\n",
    "src/orphan.ts": "export const lonely = 1;\n",
    "src/a-b.ts": "export const x = 1;\n",
    "notes.bak": "old",
    "debug.log": "x",
    "dup/one.txt": "same content ".repeat(40),
    "dup/two.txt": "same content ".repeat(40),
    "CLAUDE.md": "Xem `src/main.ts`, `src/missing/file.ts` và chạy `npm run build-all`; `npm run typecheck`.\n",
    "docs/archive/old.md": "`nope/nothing.ts`",
  });
  const report = scanRepo(root, { project: "t", modes: ["cleanup", "docs", "restructure"], files: ["package.json", "src/main.ts", "src/helper.ts", "src/orphan.ts", "src/a-b.ts", "notes.bak", "debug.log", "dup/one.txt", "dup/two.txt", "CLAUDE.md", "docs/archive/old.md"], now: new Date(2026, 10, 30, 10, 11, 12).getTime() });
  const by = (c: string) => report.findings.filter((f) => f.category === c);

  it("finds junk files, duplicate files and unused imports", () => {
    expect(by("junk").flatMap((f) => f.files).sort()).toEqual(["debug.log", "notes.bak"]);
    expect(by("duplicate")[0]!.files.sort()).toEqual(["dup/one.txt", "dup/two.txt"]);
    expect(by("unused-import")[0]!.evidence.join(" ")).not.toContain("helper");
    expect(by("unused-import")[0]!.evidence.join(" ")).toContain("gone");
  });
  it("flags the unreferenced module but not imported ones", () => {
    const files = by("unreferenced").flatMap((f) => f.files);
    expect(files).toContain("src/orphan.ts");
    expect(files).not.toContain("src/helper.ts");
    expect(files).not.toContain("src/main.ts");
  });
  it("flags unused dependencies but keeps used ones and tooling", () => {
    const ev = by("unused-dep")[0]!.evidence;
    expect(ev).toEqual(["lodash"]);
  });
  it("flags missing doc paths and unknown npm scripts, skipping the archive", () => {
    const docPath = by("doc-path");
    expect(docPath).toHaveLength(1);
    expect(docPath[0]!.files).toEqual(["CLAUDE.md"]);
    expect(docPath[0]!.evidence).toEqual(["src/missing/file.ts"]);
    expect(by("doc-script")[0]!.evidence).toEqual(["npm run build-all"]);
  });
  it("tiers: removing things needs review, doc and import edits are low", () => {
    expect(by("unused-import")[0]!.tier).toBe("low");
    expect(by("doc-path")[0]!.tier).toBe("low");
    expect(by("junk")[0]!.tier).toBe("medium");
    expect(by("unreferenced")[0]!.confidence).toBe("low");
  });
  it("report facts and id", () => {
    expect(report.id).toBe("20261130-101112");
    expect(report.facts.verify).toBe("npm run typecheck && npm run test:fast");
    expect(new Set(report.findings.map((f) => f.id)).size).toBe(report.findings.length);
  });

  it("only runs the scanners of the chosen modes", () => {
    const r = scanRepo(root, { project: "t", modes: ["docs"], files: ["package.json", "notes.bak", "CLAUDE.md", "src/main.ts"] });
    expect(r.findings.every((f) => f.mode === "docs")).toBe(true);
  });
});

describe("structure heuristics", () => {
  it("flags a crowded root and mixed naming, report only (high tier)", () => {
    const rootFiles = Array.from({ length: 25 }, (_, i) => ({ rel: `file${i}.txt`, size: 1 }));
    const mixed = ["a-b.ts", "c-d.ts", "e-f.ts", "gH.ts", "iJ.ts", "kL.ts"].map((n) => ({ rel: `src/${n}`, size: 1 }));
    const f = structureFindings([...rootFiles, ...mixed], { value: 0 });
    expect(f.length).toBeGreaterThanOrEqual(2);
    expect(f.every((x) => x.tier === "high" && x.mode === "restructure")).toBe(true);
  });
  it("junkFindings and duplicateFindings ignore lockfiles and tiny files", () => {
    expect(junkFindings([{ rel: "src/a.ts", size: 10 }], { value: 0 })).toEqual([]);
    const d = repo({ "package-lock.json": "x".repeat(400), "a/package-lock.json": "x".repeat(400), "t1.txt": "tiny", "t2.txt": "tiny" });
    expect(duplicateFindings(d, [{ rel: "package-lock.json", size: 400 }, { rel: "a/package-lock.json", size: 400 }, { rel: "t1.txt", size: 4 }, { rel: "t2.txt", size: 4 }], { value: 0 })).toEqual([]);
  });
});

describe("planCommands", () => {
  const root = repo({
    "package.json": JSON.stringify({ scripts: { typecheck: "tsc", test: "vitest" } }),
    "src/a.ts": 'import { dead } from "./b.js";\nexport const a = 1;\n',
    "src/b.ts": "export const dead = 1;\n",
    "x.bak": "1",
    "CLAUDE.md": "`src/gone/file.ts`\n",
  });
  const report = scanRepo(root, { project: "t", modes: ["fix", "cleanup", "restructure", "docs"], files: ["package.json", "src/a.ts", "src/b.ts", "x.bak", "CLAUDE.md"] });
  const md = renderReport(report);
  const plan = planCommands(report, { reportMarkdown: md });

  it("builds the expected commands with the right tiers", () => {
    const tiers = Object.fromEntries(plan.commands.map((c) => [c.id.replace(/^rr-\d+-/, ""), c.tier]));
    expect(tiers).toMatchObject({ imports: "low", "doc-fixes": "low", junk: "medium", "docs-sync": "low", "fix-bugs": "medium", "restructure-plan": "high", report: "low" });
  });
  it("every body passes the queue safety check and ids are unique", () => {
    expect(new Set(plan.commands.map((c) => c.id)).size).toBe(plan.commands.length);
    for (const c of plan.commands) expect(checkBodySafety(c.body).errors, c.id).toEqual([]);
  });
  it("uses the repo's verify command and never asks to push or remove recursively", () => {
    const fix = plan.commands.find((c) => c.id.endsWith("fix-bugs"))!;
    expect(fix.verify).toBe("npm run typecheck && npm test");
    for (const c of plan.commands) {
      expect(c.body).not.toMatch(/git\s+push/i);
      expect(c.body).not.toMatch(/rm\s+-rf/i);
    }
  });
  it("the restructure command only plans: it forbids moving files", () => {
    const r = plan.commands.find((c) => c.id.endsWith("restructure-plan"))!;
    expect(r.body).toContain("KHÔNG di chuyển");
  });
  it("respects the selection of findings and tasks", () => {
    const only = planCommands(report, { findingIds: [report.findings.find((f) => f.category === "junk")!.id], tasks: [] });
    expect(only.commands.map((c) => c.id.replace(/^rr-\d+-/, ""))).toEqual(["junk"]);
    expect(defaultTasks(["cleanup"])).toEqual(["report"]);
    expect(defaultTasks(["docs", "fix"])).toEqual(["docs-sync", "fix-bugs", "report"]);
  });
  it("the report command embeds the markdown (capped) and neutralize hides refused patterns", () => {
    const rep = plan.commands.find((c) => c.id.endsWith("-report"))!;
    expect(rep.body).toContain("Báo cáo Rà Repo");
    expect(rep.files).toEqual([`docs/audits/${report.id}.md`]);
    expect(neutralize("do git push and rm -rf x")).not.toMatch(/git\s+push|rm\s+-rf/);
    expect(planCommands(report, { reportMarkdown: "x".repeat(50_000), tasks: ["report"] }).commands[0]!.body.length).toBeLessThan(10_500);
  });
});

describe("report and store", () => {
  const root = repo({ "package.json": JSON.stringify({ scripts: { test: "v" } }), "a.bak": "1", "CLAUDE.md": "ok\n" });
  const report = scanRepo(root, { project: "demo", modes: ["cleanup", "docs"], files: ["package.json", "a.bak", "CLAUDE.md"], now: new Date(2026, 10, 30, 8, 0, 0).getTime() });

  it("markdown has the sections and the Claude-memory suggestions, flagged as not written", () => {
    const md = renderReport(report);
    expect(md).toContain("# Báo cáo Rà Repo 20261130-080000");
    expect(md).toContain("Gợi ý cho bộ nhớ riêng của Claude (không tự ghi)");
    expect(md).toContain("Rà code trùng / rác");
    expect(memorySuggestions(report).some((s) => s.includes("npm test"))).toBe(true);
  });
  it("store saves, lists newest first, reads back and rejects bad ids and project names", () => {
    const data = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-audit-data-"));
    dirs.push(data);
    const store = new AuditStore(data);
    store.save(report, "# md");
    store.save({ ...report, id: reportId(new Date(2026, 10, 30, 9, 0, 0).getTime()) }, "# md2");
    expect(store.list("demo").map((s) => s.id)).toEqual(["20261130-090000", "20261130-080000"]);
    expect(store.get("demo", "20261130-080000")?.project).toBe("demo");
    expect(store.markdown("demo", "20261130-080000")).toBe("# md");
    expect(store.get("demo", "../../etc")).toBeNull();
    expect(store.list("nope")).toEqual([]);
    expect(() => store.list("../x")).toThrow();
  });
  it("isScannedDoc keeps README of subfolders", () => {
    expect(isScannedDoc("ui/README.md")).toBe(true);
  });
});
