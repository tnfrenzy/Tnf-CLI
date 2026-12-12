import { describe, expect, it } from "vitest";
import { DEFAULT_DELTA_MAX_CHARS, DEFAULT_DELTA_WINDOW_MS, DeltaCoalescer } from "../../src/core/run/delta-coalescer.js";
import type { NormalizedEvent } from "../../src/core/run/events.js";
import { RunStore } from "../../src/core/run/run-store.js";

const td = (agent_id: string, text: string): NormalizedEvent => ({ type: "text.delta", agent_id, text });
const th = (agent_id: string, text: string): NormalizedEvent => ({ type: "thinking.delta", agent_id, text });
const tool = (): NormalizedEvent => ({ type: "tool.use", agent_id: "a", tool: "Read", input_summary: "x" } as unknown as NormalizedEvent);

/** Manual timers: nothing fires until fire() is called. */
function manual() {
  const timers: Array<{ fn: () => void; ms: number; live: boolean }> = [];
  return {
    timers,
    setTimer: (fn: () => void, ms: number) => { const t = { fn, ms, live: true }; timers.push(t); return t; },
    clearTimer: (h: unknown) => { (h as { live: boolean }).live = false; },
    fire: () => { for (const t of timers) if (t.live) { t.live = false; t.fn(); } },
  };
}

describe("DeltaCoalescer", () => {
  it("5 deltas of one agent then a tool event: one merged delta, in order, then the tool event", () => {
    const m = manual();
    const c = new DeltaCoalescer(() => undefined, { setTimer: m.setTimer, clearTimer: m.clearTimer });
    for (const t of ["a", "b", "c", "d", "e"]) expect(c.offer("r", td("x", t))).toEqual([]);
    const out = c.offer("r", tool());
    expect(out).toHaveLength(2);
    expect(out[0]).toEqual({ type: "text.delta", agent_id: "x", text: "abcde" });
    expect(out[1]!.type).toBe("tool.use");
    expect(c.pending).toBe(0);
  });

  it("only NEIGHBOURING deltas of the same type and agent merge", () => {
    const c = new DeltaCoalescer(() => undefined, { setTimer: () => 0, clearTimer: () => undefined });
    c.offer("r", td("A", "1"));
    c.offer("r", td("B", "2"));
    c.offer("r", td("A", "3"));
    c.offer("r", th("A", "t"));
    const out = c.flush("r");
    expect(out.map((e) => `${e.type}:${(e as { agent_id: string }).agent_id}:${(e as { text: string }).text}`)).toEqual(["text.delta:A:1", "text.delta:B:2", "text.delta:A:3", "thinking.delta:A:t"]);
  });

  it("does not mutate the event it was given", () => {
    const c = new DeltaCoalescer(() => undefined, { setTimer: () => 0, clearTimer: () => undefined });
    const first = td("a", "x");
    c.offer("r", first);
    c.offer("r", td("a", "y"));
    expect((first as { text: string }).text).toBe("x");
  });

  it("usage.update keeps its place and splits the text around it", () => {
    const c = new DeltaCoalescer(() => undefined, { setTimer: () => 0, clearTimer: () => undefined });
    c.offer("r", td("a", "1"));
    c.offer("r", { type: "usage.update", agent_id: "a", usage: {} as never });
    c.offer("r", td("a", "2"));
    expect(c.flush("r").map((e) => e.type)).toEqual(["text.delta", "usage.update", "text.delta"]);
  });

  it("timer: one onFlush call with the buffer, pending back to 0, and a new timer for the next offer", () => {
    const m = manual();
    const got: NormalizedEvent[][] = [];
    const c = new DeltaCoalescer((_r, ev) => got.push(ev), { setTimer: m.setTimer, clearTimer: m.clearTimer });
    c.offer("r", td("a", "1"));
    c.offer("r", td("a", "2"));
    expect(m.timers).toHaveLength(1); // not extended by the second delta
    m.fire();
    expect(got).toHaveLength(1);
    expect(got[0]).toEqual([{ type: "text.delta", agent_id: "a", text: "12" }]);
    expect(c.pending).toBe(0);
    c.offer("r", td("a", "3"));
    expect(m.timers).toHaveLength(2);
  });

  it("window: 0 or less is off, 300 is clamped to 200, 10 to 100, default 150", () => {
    const off = new DeltaCoalescer(() => undefined, { windowMs: 0 });
    expect(off.offer("r", td("a", "x"))).toHaveLength(1);
    for (const [w, want] of [[300, 200], [10, 100], [undefined, DEFAULT_DELTA_WINDOW_MS]] as const) {
      const m = manual();
      const c = new DeltaCoalescer(() => undefined, { ...(w !== undefined ? { windowMs: w } : {}), setTimer: m.setTimer, clearTimer: m.clearTimer });
      c.offer("r", td("a", "x"));
      expect(m.timers[0]!.ms).toBe(want);
    }
  });

  it("releases the buffer at once above maxChars", () => {
    const c = new DeltaCoalescer(() => undefined, { maxChars: 10, setTimer: () => 0, clearTimer: () => undefined });
    expect(c.offer("r", td("a", "12345"))).toEqual([]);
    expect(c.offer("r", td("a", "678901"))).toEqual([{ type: "text.delta", agent_id: "a", text: "12345678901" }]);
    expect(DEFAULT_DELTA_MAX_CHARS).toBeGreaterThan(1000);
  });

  it("flushAll returns every run that had something and cancels all timers", () => {
    const m = manual();
    const c = new DeltaCoalescer(() => undefined, { setTimer: m.setTimer, clearTimer: m.clearTimer });
    c.offer("r1", td("a", "1"));
    c.offer("r2", td("a", "2"));
    const all = c.flushAll();
    expect([...all.keys()].sort()).toEqual(["r1", "r2"]);
    expect(c.pending).toBe(0);
    expect(m.timers.every((t) => !t.live)).toBe(true);
    m.fire(); // nothing left to fire
  });

  it("a throwing onFlush is swallowed and the buffer is already empty", () => {
    const m = manual();
    const c = new DeltaCoalescer(() => { throw new Error("db closed"); }, { setTimer: m.setTimer, clearTimer: m.clearTimer });
    c.offer("r", td("a", "1"));
    expect(() => m.fire()).not.toThrow();
    expect(c.pending).toBe(0);
  });
});

describe("RunStore.appendEvents", () => {
  const mk = () => {
    const s = new RunStore(":memory:");
    s.createRun({ id: "r", status: "running", prompt: "x", mode: "m", model: null, session_id: null, parent_run_id: null, project: "default", claude_version: null, run_dir: "D:/x" });
    return s;
  };
  it("writes 3 events in order with ascending seq", () => {
    const s = mk();
    const out = s.appendEvents("r", [td("a", "1"), td("a", "2"), td("a", "3")]);
    expect(out.map((e) => e.seq)).toEqual([out[0]!.seq, out[0]!.seq + 1, out[0]!.seq + 2]);
    expect(s.getEvents("r").map((e) => (e.event as { text: string }).text)).toEqual(["1", "2", "3"]);
    s.close();
  });
  it("an empty list writes nothing", () => {
    const s = mk();
    expect(s.appendEvents("r", [])).toEqual([]);
    expect(s.getEvents("r")).toHaveLength(0);
    s.close();
  });
  it("a failing event rolls the whole batch back and rethrows", () => {
    const s = mk();
    const circular: Record<string, unknown> = {};
    circular["self"] = circular;
    expect(() => s.appendEvents("r", [td("a", "ok"), { type: "notice", key: "k", text: circular as never } as never])).toThrow();
    expect(s.getEvents("r")).toHaveLength(0);
    s.appendEvents("r", [td("a", "after")]); // the DB is still usable after the rollback
    expect(s.getEvents("r")).toHaveLength(1);
    s.close();
  });
});
