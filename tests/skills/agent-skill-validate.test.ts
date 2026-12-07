import { describe, expect, it } from "vitest";
import { validateAgentSkillMd } from "../../src/core/roles/agent-skill-validate.js";

const doc = (name: string, desc = "Mo ta", extra = "") =>
  `---\nname: ${name}\ndescription: ${desc}\n${extra}---\n\nBody\n`;

describe("validateAgentSkillMd", () => {
  it("hợp lệ", () => {
    expect(validateAgentSkillMd(doc("my-skill"), "my-skill")).toEqual([]);
  });

  it("thiếu frontmatter; BOM + CRLF vẫn hợp lệ; khối rỗng", () => {
    expect(validateAgentSkillMd("# no fm", "x")).toHaveLength(1);
    const crlf = "﻿---\r\nname: a\r\ndescription: d\r\n---\r\nbody";
    expect(validateAgentSkillMd(crlf, "a")).toEqual([]);
    const errs = validateAgentSkillMd("---\n---\n", "a");
    expect(errs.length).toBeGreaterThan(0);
  });

  it("thiếu name / description / rỗng", () => {
    expect(validateAgentSkillMd("---\ndescription: d\n---\n", "a").join("|")).toContain("name");
    expect(validateAgentSkillMd("---\nname: a\n---\n", "a").join("|")).toContain("description");
    expect(validateAgentSkillMd("---\nname:\ndescription: d\n---\n", "a").join("|")).toContain("name");
    expect(validateAgentSkillMd('---\nname: a\ndescription: "   "\n---\n', "a")).toHaveLength(1);
    expect(validateAgentSkillMd("---\nname: a\ndescription:\n---\n", "a")).toHaveLength(1);
  });

  it("quy tắc name", () => {
    const n64 = "a".repeat(64);
    expect(validateAgentSkillMd(doc(n64), n64)).toEqual([]);
    const n65 = "a".repeat(65);
    expect(validateAgentSkillMd(doc(n65), n65).length).toBeGreaterThan(0);
    for (const bad of ["Abc", "-ab", "ab-", "a--b", "a_b", "a b"]) {
      expect(validateAgentSkillMd(doc(bad), bad).length, bad).toBeGreaterThan(0);
    }
    const mismatch = validateAgentSkillMd(doc("abc"), "xyz");
    expect(mismatch).toHaveLength(1);
    expect(mismatch[0]).toContain("abc");
    expect(mismatch[0]).toContain("xyz");
  });

  it("độ dài description", () => {
    expect(validateAgentSkillMd(doc("a", "x".repeat(1024)), "a")).toEqual([]);
    expect(validateAgentSkillMd(doc("a", "x".repeat(1025)), "a")).toHaveLength(1);
  });

  it("từ chối khóa lạ, mỗi khóa một lỗi", () => {
    const errs = validateAgentSkillMd(doc("a", "d", "allowed-tools: Bash\nhooks: x\nfoo: 1\n"), "a");
    expect(errs).toHaveLength(3);
    expect(errs[0]).toContain("allowed-tools");
    expect(errs[1]).toContain("hooks");
    expect(errs[2]).toContain("foo");
  });

  it("giá trị JSON, chuỗi trơn, JSON hỏng, khóa trùng", () => {
    expect(validateAgentSkillMd('---\nname: "a"\ndescription: "co \\"nhay\\" va \\n xuong"\n---\n', "a")).toEqual([]);
    expect(validateAgentSkillMd("---\nname: 'a'\ndescription: plain text\n---\n", "a")).toEqual([]);
    expect(validateAgentSkillMd('---\nname: a\ndescription: "broken\n---\n', "a")).toHaveLength(1);
    expect(validateAgentSkillMd("---\nname: a\nname: a\ndescription: d\n---\n", "a")).toHaveLength(1);
  });

  it("dòng thụt lề/khối báo lỗi cú pháp", () => {
    const errs = validateAgentSkillMd("---\nname: a\ndescription: >\n  nhieu dong\n---\n", "a");
    expect(errs.length).toBeGreaterThan(0);
    expect(errs.join("|")).toContain("nhieu dong");
  });

  it("mọi lỗi là chuỗi tiếng Việt không rỗng", () => {
    const all = [
      ...validateAgentSkillMd("x", "a"),
      ...validateAgentSkillMd("---\nfoo: 1\nbad line\n---\n", "a"),
      ...validateAgentSkillMd(doc("A--b-"), "z"),
    ];
    expect(all.length).toBeGreaterThan(0);
    for (const e of all) {
      expect(typeof e).toBe("string");
      expect(e.length).toBeGreaterThan(0);
    }
  });
});
