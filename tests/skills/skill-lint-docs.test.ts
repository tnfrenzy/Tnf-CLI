import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "..", "..");
const docPath = path.join(root, "docs", "skill-lint.md");

describe("docs/skill-lint.md", () => {
  it("exists", () => {
    expect(existsSync(docPath)).toBe(true);
  });
  const doc = existsSync(docPath) ? readFileSync(docPath, "utf8") : "";

  it("mentions route, role, tools, dismissal, license", () => {
    expect(doc).toContain("/api/library/lint");
    expect(doc).toContain("skill-linter");
    for (const t of ["Read", "Grep", "Glob"]) expect(doc).toContain(t);
    expect(doc).toContain("Bỏ qua");
    expect(doc).toContain("Apache-2.0");
    expect(doc).toContain("0.2");
    expect(doc).toContain("120");
  });

  it("mentions every rule id", () => {
    for (const id of ["desc_too_short", "tool_bash", "inject_ignore_instructions", "git_push", "remote_exec", "skip_permissions"]) {
      expect(doc).toContain(id);
    }
  });

  it("does not copy dangerous commands verbatim", () => {
    expect(doc).not.toMatch(/--dangerously-skip-permissions/);
    expect(doc).not.toMatch(/rm\s+-rf/);
    expect(doc).not.toMatch(/curl[^\n]*\|\s*sh/);
  });

  it("every referenced src/ui/config path exists", () => {
    const paths = new Set(doc.match(/(?:src|ui|config|docs)\/[A-Za-z0-9_./-]+\.(?:tsx|ts|json|md)/g) ?? []);
    expect(paths.size).toBeGreaterThanOrEqual(4);
    for (const p of paths) expect(existsSync(path.join(root, p)), p).toBe(true);
  });
});
