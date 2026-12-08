import { describe, expect, it } from "vitest";
import { StreamParser } from "../../src/core/run/stream-parser.js";
import type { NormalizedEvent } from "../../src/core/run/events.js";

// Fake secret assembled at runtime so no literal token sits in the repo.
const TOKEN = ["sk", "live", "ABCDEFGH", "IJKLMNOP"].join("-");
const HALF1 = TOKEN.slice(0, 10);
const HALF2 = TOKEN.slice(10);
const LABEL = "[R]";

const calledWhere = new Set<string>();
const fakeRedact = (text: string, where: string): string => {
  calledWhere.add(where);
  return text.split(TOKEN).join(LABEL);
};

function padTo(prefix: string, at: number, tail = " end"): string {
  return prefix + "x".repeat(at - prefix.length) + TOKEN + tail;
}

function expectNoLeak(s: string | undefined): void {
  expect(s).toBeDefined();
  expect(s!).not.toContain(TOKEN);
  expect(s!).not.toContain(HALF1);
  expect(s!).not.toContain(HALF2);
}

function run(lines: unknown[], redact: (t: string, w: string) => string = fakeRedact): { parser: StreamParser; events: NormalizedEvent[] } {
  const parser = new StreamParser("run-redact", { redact });
  const events: NormalizedEvent[] = [];
  for (const l of lines) events.push(...parser.feedLine(JSON.stringify(l)));
  events.push(...parser.finalize());
  return { parser, events };
}

const toolUse = (id: string, name: string, input: unknown) => ({
  type: "assistant",
  message: { id: `m-${id}`, content: [{ type: "tool_use", id, name, input }] },
});
const toolResult = (id: string, text: string) => ({
  type: "user",
  message: { content: [{ type: "tool_result", tool_use_id: id, content: text }] },
});

type Ev<T extends NormalizedEvent["type"]> = Extract<NormalizedEvent, { type: T }>;

describe("StreamParser redact before truncate", () => {
  it("masks a token straddling the 300 char cut in a normal tool_result", () => {
    const { events } = run([toolUse("A1", "Agent", { subagent_type: "dev", description: "d" }), toolResult("A1", padTo("", 295))]);
    const fin = events.find((e) => e.type === "agent.finished") as Ev<"agent.finished">;
    const res = events.find((e) => e.type === "tool.result") as Ev<"tool.result">;
    for (const s of [fin.summary, res.summary]) {
      expectNoLeak(s);
      expect(s).toContain(LABEL);
    }
  });

  it("masks a token straddling the 600 char cut in task_notification, incl. reply and verdict note", () => {
    const reply = padTo("", 595);
    const { events, parser } = run([
      toolUse("A2", "Agent", { subagent_type: "dev", description: "d" }),
      { type: "system", subtype: "task_notification", tool_use_id: "A2", summary: reply },
      toolUse("A3", "Agent", { subagent_type: "reviewer", description: "d" }),
      { type: "system", subtype: "task_notification", tool_use_id: "A3", summary: `VERDICT: PASS - note ${TOKEN}` },
    ]);
    const fins = events.filter((e) => e.type === "agent.finished") as Ev<"agent.finished">[];
    expect(fins).toHaveLength(2);
    expectNoLeak(fins[0]!.summary);
    expect(fins[0]!.summary).toContain(LABEL);
    const a2 = parser.agents.get("A2")!;
    expectNoLeak(a2.reply);
    expectNoLeak(a2.summary);
    expect(a2.reply).toContain(LABEL);
    const verdict = events.find((e) => e.type === "agent.verdict") as Ev<"agent.verdict">;
    expectNoLeak(verdict.note);
    expect(verdict.note).toContain(LABEL);
  });

  it("masks a token in an 'Async agent launched' result", () => {
    const { events, parser } = run([
      toolUse("A4", "Agent", { subagent_type: "dev", description: "d" }),
      toolResult("A4", padTo("Async agent launched ", 295)),
    ]);
    expect(events.some((e) => e.type === "agent.finished")).toBe(false);
    const res = events.find((e) => e.type === "tool.result") as Ev<"tool.result">;
    expectNoLeak(res.summary);
    expect(res.summary).toContain(LABEL);
    expect(parser.agents.get("A4")!.status).toBe("running");
  });

  it("masks lastTestOutput text and command", () => {
    const { parser } = run([
      toolUse("B1", "Bash", { command: `npm test --token ${TOKEN}` }),
      toolResult("B1", padTo("", 295)),
    ]);
    const t = parser.lastTestOutput!;
    expect(t).not.toBeNull();
    expectNoLeak(t.text);
    expectNoLeak(t.command);
    expect(t.text).toContain(LABEL);
    expect(t.command).toContain(LABEL);
    expect(t.command.startsWith("npm test")).toBe(true);
  });

  it("masks tool.use input leaves and input_summary", () => {
    const { events } = run([toolUse("C1", "Bash", { command: padTo("ls ", 295), nested: { list: [TOKEN] } })]);
    const tu = events.find((e) => e.type === "tool.use") as Ev<"tool.use">;
    expectNoLeak(JSON.stringify(tu.input));
    expectNoLeak(tu.input_summary);
    expect(JSON.stringify(tu.input)).toContain(LABEL);
  });

  it("masks a token covering chars 290-310 of a tool_result (cut at 300)", () => {
    const { events } = run([toolUse("E1", "Agent", { subagent_type: "dev", description: "d" }), toolResult("E1", padTo("", 290))]);
    const fin = events.find((e) => e.type === "agent.finished") as Ev<"agent.finished">;
    const res = events.find((e) => e.type === "tool.result") as Ev<"tool.result">;
    expect(TOKEN.length).toBeGreaterThanOrEqual(20);
    for (const s of [fin.summary, res.summary]) {
      expectNoLeak(s);
      expect(s).toContain(LABEL);
    }
  });

  it("masks text/thinking delta, text.message, notice, segment, result, error and auxiliary fields", () => {
    const T = `pre ${TOKEN} post`;
    const { events } = run([
      { type: "system", subtype: "notification", key: "k", text: T },
      { type: "stream_event", event: { type: "content_block_delta", delta: { type: "text_delta", text: T } } },
      { type: "stream_event", event: { type: "content_block_delta", delta: { type: "thinking_delta", thinking: T } } },
      { type: "assistant", message: { id: "m1", content: [{ type: "text", text: T }] } },
      toolUse("F1", "Agent", { subagent_type: "dev", description: T }),
      { type: "system", subtype: "permission_denied", tool_name: "Bash", reason: T },
      { type: "system", subtype: "something_weird", blob: T },
      {
        type: "result",
        subtype: "error_max_turns",
        is_error: true,
        result: T,
        result_index: 0,
        num_turns: 1,
        duration_ms: 1,
        permission_denials: [{ tool_name: "Bash", tool_input: { command: T } }],
      },
    ]);
    const types = (t: string) => events.filter((e) => e.type === t);
    expect(types("notice").length).toBeGreaterThan(0);
    expect(types("text.delta").length).toBeGreaterThan(0);
    expect(types("thinking.delta").length).toBeGreaterThan(0);
    expect(types("text.message").length).toBeGreaterThan(0);
    expect(types("run.segment").length).toBeGreaterThan(0);
    expect(types("run.result").length).toBe(1);
    expect(types("run.error").length).toBe(1);
    expect(types("permission.denied").length).toBe(1);
    expect(types("unknown").length).toBeGreaterThan(0);
    for (const t of ["notice", "text.delta", "thinking.delta", "text.message", "run.segment", "run.result", "run.error", "permission.denied", "unknown"]) {
      for (const e of types(t)) {
        const j = JSON.stringify(e);
        expect(j, t).not.toContain(TOKEN);
        expect(j, t).toContain(LABEL);
      }
    }
    const desc = events.filter((e) => JSON.stringify(e).includes("description") || e.type === "agent.started");
    for (const e of desc) expect(JSON.stringify(e)).not.toContain(TOKEN);
    const res = events.find((e) => e.type === "run.result") as Ev<"run.result">;
    expect(JSON.stringify(res.permission_denials)).not.toContain(TOKEN);
    expect(JSON.stringify(res.permission_denials)).toContain(LABEL);
    expect(JSON.stringify(events)).not.toContain(TOKEN);
  });

  it("passes the expected where labels to redact", () => {
    calledWhere.clear();
    run([
      { type: "system", subtype: "notification", key: "k", text: "n" },
      { type: "stream_event", event: { type: "content_block_delta", delta: { type: "text_delta", text: "a" } } },
      { type: "assistant", message: { id: "m1", content: [{ type: "text", text: "b" }] } },
      toolUse("G1", "Bash", { command: "npm test" }),
      toolResult("G1", "out"),
      toolUse("G2", "Agent", { subagent_type: "dev", description: "d" }),
      { type: "system", subtype: "task_notification", tool_use_id: "G2", summary: "reply" },
      { type: "result", subtype: "success", result: "done", result_index: 0, num_turns: 1, duration_ms: 1 },
    ]);
    for (const w of ["notice", "text.delta", "text.message", "tool.use.input", "tool.result", "test.output", "test.command", "agent.reply", "run.segment", "run.result"]) {
      expect(calledWhere.has(w), w).toBe(true);
    }
  });

  it("redact=identity yields the same event stream (names and types) as no opts", () => {
    const lines = [
      { type: "system", subtype: "notification", key: "k", text: "n" },
      { type: "stream_event", event: { type: "content_block_delta", delta: { type: "text_delta", text: "a" } } },
      toolUse("H1", "Bash", { command: "npm test" }),
      toolResult("H1", "out"),
      toolUse("H2", "Agent", { subagent_type: "dev", description: "d" }),
      { type: "system", subtype: "task_notification", tool_use_id: "H2", summary: "reply" },
      { type: "result", subtype: "success", result: "done", result_index: 0, num_turns: 1, duration_ms: 1 },
    ];
    const collect = (p: StreamParser): string => {
      const evs: NormalizedEvent[] = [];
      for (const l of lines) evs.push(...p.feedLine(JSON.stringify(l)));
      evs.push(...p.finalize());
      return JSON.stringify(evs);
    };
    const a = collect(new StreamParser("same", { redact: (t) => t }));
    const b = collect(new StreamParser("same"));
    expect(a).toBe(b);
  });

  it("default redact keeps old behaviour", () => {
    const parser = new StreamParser("run-default");
    const evs = [...parser.feedLine(JSON.stringify(toolUse("D1", "Bash", { command: "echo hi" })))];
    const tu = evs.find((e) => e.type === "tool.use") as Ev<"tool.use">;
    expect(tu.input).toEqual({ command: "echo hi" });
  });
});
