import { describe, it, expect } from "vitest";
import { lintEntryKey, loadDismissed, saveDismissed, visibleWarnings, needsSaveConfirm } from "../../ui/src/skills/skillLint";
import type { UiSkillLintReport } from "../../ui/src/types";

const f = (id: string, level: "pass" | "warn") => ({ id, level, source: "code" as const, field: "content" as const, message: "m", hint: "h" });
const report: UiSkillLintReport = { findings: [f("a", "warn"), f("b", "warn"), f("c", "pass")], warnCount: 2, agent: "skipped" };
const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };

describe("skillLint ui logic", () => {
  it("key có tiền tố riêng", () => {
    expect(lintEntryKey("role", "x")).toContain("role");
    expect(lintEntryKey("role", "x")).not.toBe(lintEntryKey("skill", "x"));
  });
  it("bỏ qua id thì ẩn WARN đó", () => {
    expect(visibleWarnings(report, []).map((x) => x.id)).toEqual(["a", "b"]);
    expect(visibleWarnings(report, ["a"]).map((x) => x.id)).toEqual(["b"]);
  });
  it("lưu rồi nạp giữ danh sách", () => {
    const s = mem(); const k = lintEntryKey("role", "x");
    saveDismissed(s, k, ["a", "b"]);
    expect(loadDismissed(s, k)).toEqual(["a", "b"]);
  });
  it("JSON hỏng hoặc storage ném lỗi trả rỗng", () => {
    const s = mem(); s.setItem("k", "{bad");
    expect(loadDismissed(s, "k")).toEqual([]);
    s.setItem("j", '{"a":1}');
    expect(loadDismissed(s, "j")).toEqual([]);
    expect(loadDismissed({ getItem: () => { throw new Error("x"); } }, "k")).toEqual([]);
    expect(() => saveDismissed({ setItem: () => { throw new Error("x"); } }, "k", ["a"])).not.toThrow();
  });
  it("needsSaveConfirm", () => {
    expect(needsSaveConfirm(null, [])).toBe(false);
    expect(needsSaveConfirm(report, [])).toBe(true);
    expect(needsSaveConfirm(report, ["a"])).toBe(true);
    expect(needsSaveConfirm(report, ["a", "b"])).toBe(false);
  });
});
