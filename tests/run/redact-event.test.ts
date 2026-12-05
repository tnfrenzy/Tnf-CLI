import { describe, expect, it } from "vitest";
import { createRunRedactor } from "../../src/core/run/redact-event.js";
import type { NormalizedEvent } from "../../src/core/run/events.js";
import { SECRET_SAMPLES, fakeToken } from "./redact-fixtures.js";

const sample = SECRET_SAMPLES[1]!; // OPENAI_API_KEY=...
const ev = (e: Record<string, unknown>): NormalizedEvent => e as unknown as NormalizedEvent;

describe("RunRedactor.event", () => {
  it("redacts string fields and does not mutate the original", () => {
    const r = createRunRedactor();
    const original = ev({ type: "text.delta", text: sample.context });
    const snapshot = JSON.stringify(original);
    const out = r.event(original) as unknown as { text: string };
    expect(out.text).not.toContain(sample.value);
    expect(JSON.stringify(original)).toBe(snapshot);
    expect(out).not.toBe(original);
    expect(r.tally.total).toBeGreaterThan(0);
    expect(r.tally.positions[0]?.where).toBe("text.delta.text");
  });

  it("returns the same reference when nothing changes", () => {
    const r = createRunRedactor();
    const e = ev({ type: "text.message", text: "Tất cả kiểm thử đã qua." });
    expect(r.event(e)).toBe(e);
    expect(r.tally.total).toBe(0);
  });

  it("covers every string field of each event type", () => {
    const cases: Array<[string, string]> = [
      ["thinking.delta", "text"],
      ["text.message", "text"],
      ["run.segment", "text"],
      ["notice", "text"],
      ["run.result", "text"],
      ["tool.use", "input_summary"],
      ["tool.result", "summary"],
      ["agent.finished", "summary"],
      ["agent.started", "description"],
      ["agent.progress", "description"],
      ["permission.denied", "reason"],
      ["agent.verdict", "note"],
      ["run.error", "message"],
      ["api.retry", "error"],
    ];
    for (const [type, field] of cases) {
      const r = createRunRedactor();
      const out = r.event(ev({ type, [field]: sample.context })) as unknown as Record<string, string>;
      expect(out[field], `${type}.${field}`).not.toContain(sample.value);
      expect(r.tally.positions[0]?.where).toBe(`${type}.${field}`);
    }
  });

  it("redacts tool.use input recursively", () => {
    const r = createRunRedactor();
    const input = { command: sample.context, nested: { list: ["ok", sample.context] } };
    const out = r.event(ev({ type: "tool.use", input_summary: "x", input })) as unknown as { input: typeof input };
    expect(JSON.stringify(out.input)).not.toContain(sample.value);
    expect(out.input.nested.list[0]).toBe("ok");
    expect(JSON.stringify(input)).toContain(sample.value);
  });

  it("does not create an input:undefined key when tool.use has no input", () => {
    const r = createRunRedactor();
    const out = r.event(ev({ type: "tool.use", input_summary: sample.context }));
    expect("input" in out).toBe(false);
  });

  it("redacts unknown.raw recursively", () => {
    const r = createRunRedactor();
    const out = r.event(ev({ type: "unknown", raw: { a: [sample.context] } }));
    expect(JSON.stringify(out)).not.toContain(sample.value);
  });

  it("uses extraValues with kind gia-tri-env", () => {
    const extra = fakeToken("zz-", 20);
    const r = createRunRedactor({ extraValues: [extra] });
    const out = r.event(ev({ type: "text.delta", text: `value is ${extra}` })) as unknown as { text: string };
    expect(out.text).not.toContain(extra);
    expect(r.tally.byKind["gia-tri-env"]).toBe(1);
  });

  it("caps positions at 500 while total keeps counting", () => {
    const r = createRunRedactor();
    for (let i = 0; i < 520; i++) r.event(ev({ type: "text.delta", text: sample.context }));
    expect(r.tally.positions).toHaveLength(500);
    expect(r.tally.total).toBeGreaterThanOrEqual(520);
  });

  it("tally never contains secret values", () => {
    const r = createRunRedactor({ extraValues: [fakeToken("qq-", 20)] });
    for (const s of SECRET_SAMPLES) r.event(ev({ type: "text.delta", text: s.context }));
    const json = JSON.stringify(r.tally);
    for (const s of SECRET_SAMPLES) expect(json).not.toContain(s.value);
  });
});

describe("RunRedactor.jsonLine", () => {
  it("redacts every string in JSON and stays valid JSON", () => {
    const r = createRunRedactor();
    const line = JSON.stringify({ a: sample.context, b: [{ c: sample.context }], n: 1 });
    const out = r.jsonLine(line);
    expect(out).not.toContain(sample.value);
    const parsed = JSON.parse(out) as { n: number };
    expect(parsed.n).toBe(1);
  });

  it("returns the line unchanged when clean", () => {
    const r = createRunRedactor();
    const line = '{"a":"hello"}';
    expect(r.jsonLine(line)).toBe(line);
  });

  it("treats non-JSON as text", () => {
    const r = createRunRedactor();
    const out = r.jsonLine(sample.context);
    expect(out).not.toContain(sample.value);
    expect(r.tally.positions[0]?.where).toBe("jsonLine");
  });
});
