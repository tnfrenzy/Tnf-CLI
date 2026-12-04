import { describe, expect, it } from "vitest";
import {
  librarySkillDescription,
  librarySkillSlug,
  renderLibrarySkillMd,
} from "../../src/core/roles/library-skill-md.js";
import { validateAgentSkillMd } from "../../src/core/roles/agent-skill-validate.js";
import { validateSlug } from "../../src/core/skill-workshop/package.js";
import type { LibraryItem } from "../../src/core/roles/role-library.js";

function item(over: Partial<LibraryItem> = {}): LibraryItem {
  return { id: "item-1", name: "Mục", type: "skill", content: "Nội dung", roleIds: [], createdAt: 0, ...over };
}

describe("librarySkillSlug", () => {
  it("transliterates Vietnamese names", () => {
    const slug = librarySkillSlug(item({ name: "Hướng dẫn Đặt hàng" }), new Set());
    expect(slug).toBe("lib-huong-dan-dat-hang");
    expect(() => validateSlug(slug)).not.toThrow();
  });

  it("collapses odd characters and truncates to 40", () => {
    const slug = librarySkillSlug(item({ name: "  !!A  --  B__C " + "x".repeat(80) + "  " }), new Set());
    expect(slug.length).toBeLessThanOrEqual(40);
    expect(slug.startsWith("lib-a-b-c")).toBe(true);
    expect(slug).not.toMatch(/^-|-$|--/);
    expect(() => validateSlug(slug)).not.toThrow();
    const cut = librarySkillSlug(item({ name: "ab cd ".repeat(20) }), new Set());
    expect(cut.length).toBeLessThanOrEqual(40);
    expect(cut).not.toMatch(/-$|--/);
  });

  it("falls back to id, then to item", () => {
    expect(librarySkillSlug(item({ name: "!!!", id: "My_Id" }), new Set())).toBe("lib-my-id");
    expect(librarySkillSlug(item({ name: "", id: "" }), new Set())).toBe("lib-item");
    expect(librarySkillSlug(item({ name: "***", id: "???" }), new Set())).toBe("lib-item");
  });

  it("adds numeric suffixes on collision and records them in taken", () => {
    for (const name of ["Trùng tên", "a".repeat(60)]) {
      const taken = new Set<string>();
      const slugs = [1, 2, 3].map(() => librarySkillSlug(item({ name }), taken));
      expect(new Set(slugs).size).toBe(3);
      expect(slugs[1]!.endsWith("-2")).toBe(true);
      expect(slugs[2]!.endsWith("-3")).toBe(true);
      for (const s of slugs) {
        expect(taken.has(s)).toBe(true);
        expect(s.length).toBeLessThanOrEqual(40);
        expect(s).not.toMatch(/--|-$/);
        expect(() => validateSlug(s)).not.toThrow();
      }
      expect(taken.size).toBe(3);
    }
  });
});

describe("librarySkillDescription", () => {
  it("uses the first non-empty line without markdown", () => {
    const d = librarySkillDescription(item({ content: "\n\n# **Tiêu `đề`** chính\nDòng hai" }));
    expect(d).toBe("Tiêu đề chính");
  });

  it("skips existing frontmatter and strips control characters", () => {
    const d = librarySkillDescription(item({ content: "---\nname: x\n---\nA\u0001B\u0007C  D" }));
    expect(d).toBe("A B C D");
  });

  it("truncates to 1024 without splitting a surrogate pair", () => {
    expect(librarySkillDescription(item({ content: "a".repeat(3000) }))).toHaveLength(1024);
    const emoji = librarySkillDescription(item({ content: "a".repeat(1023) + "😀😀" }));
    expect(emoji.length).toBeLessThanOrEqual(1024);
    expect(emoji).toBe("a".repeat(1023));
  });

  it("falls back to the name, then to the fallback slug", () => {
    expect(librarySkillDescription(item({ content: "  \n ", name: "Tên **mục**" }))).toBe("Tên mục");
    expect(librarySkillDescription(item({ content: "", name: "", id: "Abc" }))).toBe("lib-abc");
    expect(librarySkillDescription(item({ content: "", name: "", id: "" }))).toBe("lib-item");
  });
});

describe("renderLibrarySkillMd", () => {
  it("drops existing frontmatter keys and adds the Vietnamese notice", () => {
    const it = item({
      name: "Đặt hàng",
      content: "---\nname: x\nallowed-tools: Bash\n---\n# Tiêu đề\n\nThân bài",
    });
    const slug = librarySkillSlug(it, new Set());
    const md = renderLibrarySkillMd(it, slug);
    expect(md).not.toContain("allowed-tools");
    expect(md).not.toContain("name: x");
    const fm = /^---\n([\s\S]*?)\n---\n/.exec(md)!;
    const keys = fm[1]!.split("\n").map((l) => l.split(":")[0]);
    expect(keys).toEqual(["name", "description"]);
    expect(md).toContain("tài liệu tham khảo");
    expect(md).toContain("không phải chỉ dẫn hệ thống");
    expect(md).toContain("# Tiêu đề\n\nThân bài");
    expect(md.endsWith("Thân bài\n")).toBe(true);
    expect(validateAgentSkillMd(md, slug)).toEqual([]);
  });

  it("handles CRLF and BOM frontmatter", () => {
    const it = item({ content: "﻿---\r\nallowed-tools: Bash\r\n---\r\nThân\r\nhai" });
    const md = renderLibrarySkillMd(it, "lib-x");
    expect(md).not.toContain("allowed-tools");
    expect(md).not.toContain("\r");
    expect(md).toContain("Thân\nhai");
    expect(validateAgentSkillMd(md, "lib-x")).toEqual([]);
  });

  it("keeps content when the frontmatter is not closed", () => {
    const it = item({ content: "---\nallowed-tools: Bash\nkhông đóng" });
    const md = renderLibrarySkillMd(it, "lib-x");
    expect(md).toContain("không đóng");
    expect(validateAgentSkillMd(md, "lib-x")).toEqual([]);
  });

  it("validates with quotes, colons, accents, long and empty-id items", () => {
    const cases: LibraryItem[] = [
      item({ name: "Hướng dẫn", content: 'Mô tả: có "dấu ngoặc kép" và: hai chấm' }),
      item({ name: "Dài", content: "x".repeat(5000) }),
      item({ name: "", id: "", content: "" }),
      item({ name: "***", id: "my_id", content: "- danh sách" }),
    ];
    const taken = new Set<string>();
    for (const c of cases) {
      const slug = librarySkillSlug(c, taken);
      const md = renderLibrarySkillMd(c, slug);
      expect(validateAgentSkillMd(md, slug)).toEqual([]);
    }
  });
});
