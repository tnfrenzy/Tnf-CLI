import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runGit } from "../../src/core/git/git.js";
import { addGitignoreLines, applyMechanical, planMechanical, removeUnusedImportNames } from "../../src/core/audit/audit-mechanical.js";
import type { AuditFinding, AuditReport } from "../../src/core/audit/audit-types.js";

describe("removeUnusedImportNames", () => {
  it("removes only the unused names and keeps the live ones", () => {
    const src = 'import { a, b, c } from "./x";\nconsole.log(a);\n';
    const r = removeUnusedImportNames(src, ["b", "c"]);
    expect(r.text).toBe('import { a } from "./x";\nconsole.log(a);\n');
    expect(r.removed.sort()).toEqual(["b", "c"]);
  });
  it("drops the whole statement when nothing is left, handles default, alias and multi-line lists", () => {
    const src = 'import d, { x as y, z } from "./m";\nimport {\n  p,\n  q,\n} from "./n";\nimport "./side-effect";\nuse(z, q);\n';
    const r = removeUnusedImportNames(src, ["d", "y", "p"]);
    expect(r.text).toBe('import { z } from "./m";\nimport { q } from "./n";\nimport "./side-effect";\nuse(z, q);\n');
    const gone = removeUnusedImportNames('import { only } from "./o";\nconst k = 1;\n', ["only"]);
    expect(gone.text).toBe("const k = 1;\n");
  });
  it("never removes a name that is still used (a stale finding cannot delete a live import)", () => {
    const src = 'import { a, b } from "./x";\nuse(a, b);\n';
    expect(removeUnusedImportNames(src, ["a", "b"])).toEqual({ text: src, removed: [] });
  });
  it("keeps type modifiers and CRLF line ends", () => {
    const src = 'import type { T, U } from "./t";\r\nlet v: T;\r\n';
    const r = removeUnusedImportNames(src, ["U"]);
    expect(r.text).toBe('import type { T } from "./t";\r\nlet v: T;\r\n');
  });
});

describe("addGitignoreLines", () => {
  it("appends only the missing lines and never touches existing ones", () => {
    expect(addGitignoreLines("node_modules/\n", [".env", "node_modules/"])).toBe("node_modules/\n\n.env\n");
    expect(addGitignoreLines(".env\n", [".env"])).toBe(".env\n");
    expect(addGitignoreLines(null, [".env"])).toBe(".env\n");
  });
});

const finding = (id: string, category: AuditFinding["category"], files: string[], evidence: string[]): AuditFinding => ({ id, category, tier: "low", confidence: "high", mode: "cleanup", title: id, detail: "d", files, evidence });
const report = (findings: AuditFinding[]): AuditReport => ({ id: "20261203-120000", project: "p", createdAt: Date.UTC(2026, 11, 3), repoPath: "x", modes: ["cleanup"], facts: { scripts: [], verify: null, docFiles: [], trackedFiles: 1, textFilesRead: 1, notes: [] }, findings, skipped: [] });

describe("applyMechanical on a real git repo", () => {
  let dir: string;
  let repo: string;
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-mech-"));
    repo = path.join(dir, "repo");
    fs.mkdirSync(path.join(repo, "src"), { recursive: true });
    const g = (a: string[]) => { const r = runGit(repo, a); if (r.code !== 0) throw new Error(r.stderr); };
    g(["init", "-b", "main"]);
    g(["config", "user.name", "T"]);
    g(["config", "user.email", "t@example.com"]);
    g(["config", "core.autocrlf", "false"]);
    fs.writeFileSync(path.join(repo, "src", "a.ts"), 'import { used, unused } from "./b";\nexport const v = used;\n');
    fs.writeFileSync(path.join(repo, "src", "b.ts"), "export const used = 1;\nexport const unused = 2;\n");
    g(["add", "-A"]);
    g(["commit", "-m", "init"]);
  });
  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

  it("edits in a worktree, commits on a new branch, drops the worktree and leaves the main copy alone", async () => {
    const r = report([finding("unused-import-1", "unused-import", ["src/a.ts"], ["src/a.ts: unused"])]);
    const edits = planMechanical(r, "# Báo cáo\n");
    const res = await applyMechanical({ repoPath: repo, baseBranch: "main", worktreesDir: path.join(dir, "wt"), project: "p", id: r.id, edits });
    expect(res).not.toBeNull();
    expect(res!.files.sort()).toEqual([`docs/audits/${r.id}.md`, "src/a.ts"].sort());
    expect(res!.branch).toBe(`tnf/p/audit-${r.id}-mech`);
    // main working copy untouched, branch has the fix
    expect(fs.readFileSync(path.join(repo, "src", "a.ts"), "utf8")).toContain("unused");
    expect(runGit(repo, ["show", `${res!.branch}:src/a.ts`]).stdout).toBe('import { used } from "./b";\nexport const v = used;\n');
    expect(runGit(repo, ["show", `${res!.branch}:docs/audits/${r.id}.md`]).stdout).toBe("# Báo cáo\n");
    expect(fs.existsSync(path.join(dir, "wt"))).toBe(true); // parent folder may remain
    expect(runGit(repo, ["worktree", "list"]).stdout.includes("audit-")).toBe(false);
    expect(runGit(repo, ["log", "-1", "--format=%an", res!.branch]).stdout.trim()).toBe("TNF Agent");
  });

  it("returns null and leaves no branch when there is nothing to change", async () => {
    const edits = planMechanical(report([]), "").filter((e) => !e.rel.startsWith("docs/audits/"));
    const res = await applyMechanical({ repoPath: repo, baseBranch: "main", worktreesDir: path.join(dir, "wt"), project: "p", id: "20261203-130000", edits });
    expect(res).toBeNull();
    expect(runGit(repo, ["branch", "--list", "tnf/*"]).stdout.trim()).toBe("");
  });
});
