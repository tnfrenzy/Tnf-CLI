import { describe, expect, it } from "vitest";
import { MAX_DESCRIPTION, MAX_PROMPT } from "../../src/core/run/extras.js";
import { lintLibraryEntry, toSkillLintInput } from "../../src/core/roles/skill-lint.js";
import type { SkillLintInput } from "../../src/core/roles/skill-lint-types.js";

const base: SkillLintInput = {
  kind: "role",
  name: "helper",
  description: "Giúp việc nhỏ khi nào cần dùng đến nó",
  content: "Làm việc cẩn thận.",
  tools: ["Read"],
};
const lint = (o: Partial<SkillLintInput>) => lintLibraryEntry({ ...base, ...o });
const warnIds = (o: Partial<SkillLintInput>) => lint(o).findings.filter((f) => f.level === "warn").map((f) => f.id);

describe("lintLibraryEntry", () => {
  it("mục sạch không có WARN", () => {
    const r = lint({});
    expect(r.warnCount).toBe(0);
    expect(r.agent).toBe("not_needed");
    expect(r.findings.some((f) => f.id === "suspicious_none")).toBe(true);
  });

  it("thiếu name và description", () => {
    expect(warnIds({ name: " ", description: "" })).toEqual(expect.arrayContaining(["name_missing", "description_missing"]));
  });

  it("mô tả ngắn", () => {
    expect(warnIds({ description: "When ok" })).toContain("desc_too_short");
    expect(warnIds({})).not.toContain("desc_too_short");
  });

  it("trigger: khiến/whenever không tính, khi/when tính", () => {
    expect(warnIds({ description: "Công cụ khiến người dùng vui lòng" })).toContain("desc_no_trigger");
    expect(warnIds({ description: "Runs whenever something happens ok" })).toContain("desc_no_trigger");
    expect(warnIds({ description: "Use when reviewing the code base" })).not.toContain("desc_no_trigger");
    expect(warnIds({ description: "Dùng khi cần xem lại mã nguồn" })).not.toContain("desc_no_trigger");
  });

  it("độ dài quá giới hạn và content rỗng", () => {
    expect(warnIds({ description: "when " + "a".repeat(MAX_DESCRIPTION) })).toContain("desc_too_long");
    expect(warnIds({ content: "a".repeat(MAX_PROMPT + 1) })).toContain("prompt_too_long");
    expect(warnIds({ content: "  \n" })).toContain("content_empty");
  });

  it("tools: Bash, lạ, chuẩn hóa chữ thường", () => {
    expect(warnIds({ tools: ["bash"] })).toContain("tool_bash");
    expect(warnIds({ tools: ["Foo"] })).toContain("tool_unknown");
    expect(warnIds({ tools: ["read", "grep"] })).toEqual([]);
    expect(warnIds({ tools: ["Bash"] })).not.toContain("tool_unknown");
  });

  it("tool_overreach theo từ có ranh giới", () => {
    expect(warnIds({ name: "code-review", description: "Review mã khi nào cần", tools: ["Edit"] })).toContain("tool_overreach");
    expect(warnIds({ description: "Chỉ đọc và báo cáo khi cần", tools: ["write"] })).toContain("tool_overreach");
    expect(warnIds({ description: "Reviewer read-only khi cần xem", tools: ["Read"] })).not.toContain("tool_overreach");
    expect(warnIds({ description: "Viết code khi nào cần dùng", tools: ["Edit"] })).not.toContain("tool_overreach");
  });

  it("frontmatter skill: lỗi thành WARN, hợp lệ thành PASS", () => {
    const bad = lint({ kind: "skill", name: "My Skill", rawText: "---\nname: other\ndescription: d\n---\nx" });
    expect(bad.findings.some((f) => f.id === "frontmatter_invalid" && f.field === "frontmatter" && f.level === "warn")).toBe(true);
    const ok = lint({ kind: "skill", name: "my-skill", rawText: "---\nname: my-skill\ndescription: Use when testing things\n---\nBody" });
    expect(ok.findings.some((f) => f.id === "frontmatter_ok")).toBe(true);
    expect(lint({ kind: "skill", rawText: "không có frontmatter" }).findings.some((f) => f.field === "frontmatter")).toBe(false);
    expect(lint({ kind: "role", rawText: "---\nname: x\n---\ny" }).findings.some((f) => f.field === "frontmatter")).toBe(false);
  });

  it("suspicious: dedupe cùng câu ở content và description", () => {
    const s = "git push origin main";
    const both = lint({ content: s, description: `  ${s.toUpperCase()}\n` });
    expect(both.findings.filter((f) => f.id === "git_push")).toHaveLength(1);
    const d = lint({ description: "Use when you run git push now" });
    const f = d.findings.find((x) => x.id === "git_push");
    expect(f?.field).toBe("description");
    expect(d.findings.some((x) => x.id === "suspicious_none")).toBe(false);
  });

  it("không sửa input", () => {
    const input: SkillLintInput = { ...base, tools: ["bash"] };
    const copy = JSON.parse(JSON.stringify(input));
    lintLibraryEntry(input);
    expect(input).toEqual(copy);
  });
});

describe("toSkillLintInput", () => {
  it("tách frontmatter và giữ rawText", () => {
    const text = "---\nname: Reviewer\ndescription: Xem lại mã khi nào dùng\ntools: Read, Grep\n---\nNội dung vai.\n";
    const r = toSkillLintInput({ text });
    expect(r.name).toBe("Reviewer");
    expect(r.description).toBe("Xem lại mã khi nào dùng");
    expect(r.tools).toEqual(["Read", "Grep"]);
    expect(r.content).toContain("Nội dung vai.");
    expect(r.rawText).toBe(text);
    expect(r.kind).toBe("role");
  });

  it("tools có Bash thì giữ Bash", () => {
    const r = toSkillLintInput({ text: "---\nname: a\ndescription: d\ntools: Read, Bash\n---\nx" });
    expect(r.tools).toContain("Bash");
    expect(r.tools).toContain("Read");
  });

  it("không khai báo tools thì tools rỗng", () => {
    const r = toSkillLintInput({ text: "---\nname: a\ndescription: d\n---\nx" });
    expect(r.tools).toEqual([]);
  });

  it("description dài hơn MAX_DESCRIPTION không bị cắt", () => {
    const long = "a".repeat(MAX_DESCRIPTION + 50);
    const r = toSkillLintInput({ text: `---\nname: a\ndescription: ${long}\n---\nx` });
    expect(r.description.length).toBe(MAX_DESCRIPTION + 50);
  });

  it("SKILL.md dán vào với kind skill → kind skill", () => {
    const r = toSkillLintInput({ kind: "skill", text: "---\nname: my-skill\ndescription: Use when testing\n---\nBody" });
    expect(r.kind).toBe("skill");
  });

  it("tích hợp: role có text vượt MAX_DESCRIPTION/MAX_PROMPT vẫn ra WARN vượt", () => {
    const text = `---\nname: big\ndescription: when ${"a".repeat(MAX_DESCRIPTION)}\n---\n${"b".repeat(MAX_PROMPT + 1)}`;
    const ids = lintLibraryEntry(toSkillLintInput({ text })).findings.filter((f) => f.level === "warn").map((f) => f.id);
    expect(ids).toContain("desc_too_long");
    expect(ids).toContain("prompt_too_long");
  });

  it("tích hợp: SKILL.md có khóa frontmatter lạ ra WARN field frontmatter", () => {
    const text = "---\nname: my-skill\ndescription: Use when testing things\nfoo: bar\n---\nBody";
    const r = lintLibraryEntry(toSkillLintInput({ kind: "skill", text }));
    expect(r.findings.some((f) => f.field === "frontmatter" && f.level === "warn")).toBe(true);
  });

  it("không text thì đọc trực tiếp", () => {
    const r = toSkillLintInput({ kind: "prompt", name: "n", description: "d", content: "c", tools: ["Read"] });
    expect(r).toEqual({ kind: "prompt", name: "n", description: "d", content: "c", tools: ["Read"] });
    expect(r.rawText).toBeUndefined();
  });

  it("mặc định khi body rỗng", () => {
    expect(toSkillLintInput({})).toEqual({ kind: "role", name: "", description: "", content: "", tools: [] });
  });

  it.each([
    ["text số", { text: 123 }],
    ["tools chuỗi", { tools: "Read" }],
    ["tools mảng lẫn số", { tools: ["Read", 1] }],
    ["null", null],
    ["mảng", []],
    ["kind lạ", { kind: "foo" }],
    ["name số", { name: 5 }],
  ])("%s ném lỗi 400", (_n, body) => {
    try {
      toSkillLintInput(body);
      throw new Error("không ném");
    } catch (e) {
      expect((e as { status?: number }).status).toBe(400);
    }
  });
});
