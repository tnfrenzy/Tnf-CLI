import { describe, expect, it } from "vitest";
import {
  SKILL_LINTER_ROLE_ID,
  SKILL_LINTER_TOOLS,
  summarizeFindings,
  type SkillLintFinding,
} from "../../src/core/roles/skill-lint-types.js";

const f = (level: "pass" | "warn", id = "x"): SkillLintFinding => ({
  id, level, source: "code", field: "content", message: "m", hint: "h",
});

describe("skill-lint-types", () => {
  it("rỗng -> not_needed", () => {
    expect(summarizeFindings([])).toEqual({ findings: [], warnCount: 0, agent: "not_needed" });
  });
  it("một WARN -> skipped", () => {
    const r = summarizeFindings([f("pass", "a"), f("warn", "b")]);
    expect(r.warnCount).toBe(1);
    expect(r.agent).toBe("skipped");
  });
  it("chỉ PASS -> not_needed", () => {
    expect(summarizeFindings([f("pass")]).agent).toBe("not_needed");
  });
  it("không sửa mảng đầu vào", () => {
    const input = [f("warn", "b"), f("pass", "a")];
    const snap = JSON.stringify(input);
    const r = summarizeFindings(input);
    expect(JSON.stringify(input)).toBe(snap);
    expect(r.findings).not.toBe(input);
  });
  it("hằng số", () => {
    expect(SKILL_LINTER_ROLE_ID).toBe("skill-linter");
    expect([...SKILL_LINTER_TOOLS]).toEqual(["Read", "Grep", "Glob"]);
  });
});
