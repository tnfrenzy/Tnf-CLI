import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { isGuidanceDoc, isHistoricalDoc, scanRepo } from "../../src/core/audit/audit-scan.js";

const dirs: string[] = [];
afterAll(() => dirs.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));

describe("which docs are judged", () => {
  it("history records are never fixed", () => {
    for (const rel of ["docs/PROGRESS.md", "docs/superpowers/plans/x.md", "docs/superpowers/specs/y.md", "docs/archive/a.md", "docs/audits/20261130-100000.md", "docs/reviews/r.md", "docs/SPIKE-RESULTS.md", "docs/CONTEXT-SPEC-v1.md", "docs/IDEAS.md", "CHANGELOG.md", "docs/RELEASE-NOTES-0.1.7.md", "docs/stall-plan.md"]) {
      expect(isHistoricalDoc(rel), rel).toBe(true);
    }
    for (const rel of ["AGENTS.md", "README.md", "docs/HANDOVER.md", "docs/GUIDE.md", "docs/CAD-TOOLS.md"]) expect(isHistoricalDoc(rel), rel).toBe(false);
  });
  it("guidance docs are the living instructions", () => {
    for (const rel of ["AGENTS.md", "CLAUDE.md", "README.md", "README.en.md", "ui/README.md", "docs/HANDOVER.md", "docs/GUIDE.md"]) expect(isGuidanceDoc(rel), rel).toBe(true);
    for (const rel of ["docs/CAD-TOOLS.md", "docs/PROGRESS.md"]) expect(isGuidanceDoc(rel), rel).toBe(false);
  });
});

describe("doc drift findings after the first real run", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-docs-"));
  dirs.push(root);
  const w = (rel: string, text: string) => {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), text, "utf8");
  };
  w("package.json", JSON.stringify({ scripts: { test: "vitest" } }));
  w(".gitignore", "connections.json*\ndata/\n");
  w("src/deep/Real.tsx", "export {};\n");
  w("ui/office/a.ts", "export {};\n");
  w(
    "AGENTS.md",
    [
      "Real: `src/deep/Real.tsx`, `Real.tsx` (bare name, exists deeper), `office/` (a folder name).",
      "Stale: `src/missing/file.ts`, `Gone.tsx`.",
      "Not paths: `tools/list`, `feat/some-branch`, `-p/--print`, `system/hook_started`.",
      "Runtime and ignored: `connections.json`, `data/x.json`.",
      "Run `npm run verify.` or `npm run test` (the first does not exist).",
    ].join("\n"),
  );
  w("docs/PROGRESS.md", "old `src/removed/old.ts` and `npm run gone`\n");
  w("docs/superpowers/plans/p.md", "old `src/removed/plan.ts` and `Old.tsx`\n");
  w("docs/OTHER.md", "bare `Gone.tsx` is ignored here, explicit `src/missing2.ts` is not\n");
  const files = ["package.json", ".gitignore", "src/deep/Real.tsx", "ui/office/a.ts", "AGENTS.md", "docs/PROGRESS.md", "docs/superpowers/plans/p.md", "docs/OTHER.md"];
  const report = scanRepo(root, { project: "t", modes: ["docs"], files });
  const by = (rel: string, cat: string) => report.findings.find((f) => f.files[0] === rel && f.category === cat);

  it("a guidance doc reports stale explicit paths and bare names that exist nowhere", () => {
    expect(by("AGENTS.md", "doc-path")!.evidence.sort()).toEqual(["Gone.tsx", "src/missing/file.ts"]);
  });
  it("bare names found anywhere, folder names, non-repo strings and git-ignored runtime names are not reported", () => {
    const ev = by("AGENTS.md", "doc-path")!.evidence.join(" ");
    for (const ok of ["Real.tsx", "office", "tools/list", "feat/some-branch", "print", "hook_started", "connections.json", "data/x.json"]) expect(ev, ok).not.toContain(ok);
  });
  it("npm run names lose sentence punctuation before being compared", () => {
    expect(by("AGENTS.md", "doc-script")!.evidence).toEqual(["npm run verify"]);
  });
  it("history docs produce nothing, other docs only report explicit paths", () => {
    expect(report.findings.filter((f) => f.files[0] === "docs/PROGRESS.md" || f.files[0] === "docs/superpowers/plans/p.md")).toEqual([]);
    expect(by("docs/OTHER.md", "doc-path")!.evidence).toEqual(["src/missing2.ts"]);
    expect(by("docs/OTHER.md", "doc-script")).toBeUndefined();
  });
});
