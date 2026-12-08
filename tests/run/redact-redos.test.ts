import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { AgentInfo } from "../../src/core/run/events.js";
import { createRunRedactor } from "../../src/core/run/redact-event.js";
import { REDACT_RULES } from "../../src/core/run/redact-rules.js";
import { redactText, splitSafeTail } from "../../src/core/run/redact.js";
import { salvageSubagentOutputs } from "../../src/core/run/run-artifacts.js";
import { SECRET_SAMPLES } from "./redact-fixtures.js";

// Đầu vào từng tốn 15-27 s trước khi sửa; ngưỡng rộng rãi để chỉ bắt lại lỗi bậc hai.
const LIMIT_MS = 500 * (process.env.CI ? 3 : 1);

function timed(fn: () => void): number {
  const started = performance.now();
  fn();
  return performance.now() - started;
}

describe("splitSafeTail linear time", () => {
  it("handles a 65536-char token run followed by a space quickly", () => {
    const text = "A".repeat(65536) + " ";
    let out = { emit: "", hold: "x" };
    expect(timed(() => { out = splitSafeTail(text); })).toBeLessThan(LIMIT_MS);
    expect(out).toEqual({ emit: text, hold: "" });
  });

  it("keeps the previous semantics", () => {
    expect(splitSafeTail("hello wor")).toEqual({ emit: "hello ", hold: "wor" });
    expect(splitSafeTail("a b=c/d+e.f-g_h")).toEqual({ emit: "a ", hold: "b=c/d+e.f-g_h" });
    expect(splitSafeTail("xin chào!")).toEqual({ emit: "xin chào!", hold: "" });
    expect(splitSafeTail("")).toEqual({ emit: "", hold: "" });
    expect(splitSafeTail("abcdef")).toEqual({ emit: "", hold: "abcdef" });
    expect(splitSafeTail("x " + "Z".repeat(300))).toEqual({ emit: "x " + "Z".repeat(44), hold: "Z".repeat(256) });
    expect(splitSafeTail("ab cd", 1)).toEqual({ emit: "ab c", hold: "d" });
    expect(splitSafeTail("ab cd", 0)).toEqual({ emit: "ab cd", hold: "" });
  });
});

describe("openai-api-key rule linear time", () => {
  const rule = REDACT_RULES.find((r) => r.id === "openai-api-key")!;

  it("does not backtrack quadratically over back-to-back sk-proj- prefixes", () => {
    const inputs = [
      ("sk-" + "proj-" + "a".repeat(30)).repeat(5000) + " T3Blbk" + "FJ",
      ("sk-" + "proj-" + "T3Blbk" + "FJ").repeat(12000),
    ];
    for (const input of inputs) {
      expect(input.length).toBeGreaterThan(150000);
      expect(timed(() => redactText(input, { rules: [rule], budgetMs: 1e9 }))).toBeLessThan(LIMIT_MS);
    }
  });

  it("still masks the fixture key", () => {
    const sample = SECRET_SAMPLES.find((s) => s.kind === "khoa-openai")!;
    const out = redactText(sample.context, { rules: [rule] });
    expect(out.text).not.toContain(sample.value);
    expect(out.text).toContain("[ĐÃ CHE:khoa-openai]");
  });
});

describe("salvageSubagentOutputs redaction", () => {
  it("redacts output_file text before writing report.md and notes", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-salvage-"));
    try {
      const sample = SECRET_SAMPLES.find((s) => s.kind === "token-github")!;
      const out = path.join(dir, "out.txt");
      fs.writeFileSync(out, `Kết quả: ${sample.context}`, "utf8");
      const agents = [
        { role: "synthesizer", agent_id: "a1", output_file: out },
        { role: "searcher", agent_id: "a2", reply: `Tìm thấy ${sample.value}` },
      ] as unknown as AgentInfo[];
      const redactor = createRunRedactor();
      salvageSubagentOutputs(dir, agents, (t, w) => redactor.text(t, w));
      const report = fs.readFileSync(path.join(dir, "report.md"), "utf8");
      const note = fs.readFileSync(path.join(dir, "notes", "searcher-1.md"), "utf8");
      for (const body of [report, note]) {
        expect(body).not.toContain(sample.value);
        expect(body).toContain("[ĐÃ CHE:token-github]");
      }
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
