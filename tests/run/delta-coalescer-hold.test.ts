import { describe, expect, it } from "vitest";
import { DeltaCoalescer, type DeltaCoalescerOptions } from "../../src/core/run/delta-coalescer.js";
import type { NormalizedEvent } from "../../src/core/run/events.js";

const td = (agent_id: string, text: string): NormalizedEvent => ({ type: "text.delta", agent_id, text });
const th = (agent_id: string, text: string): NormalizedEvent => ({ type: "thinking.delta", agent_id, text });
const usage = (): NormalizedEvent => ({ type: "usage.update", agent_id: "a", usage: {} as never } as NormalizedEvent);
const tool = (): NormalizedEvent => ({ type: "tool.use", agent_id: "a", tool: "Read", input_summary: "x" } as unknown as NormalizedEvent);

const tail3 = (t: string) => (t.length > 3 ? { emit: t.slice(0, -3), hold: t.slice(-3) } : { emit: "", hold: t });

/** Injected timers: nothing fires until fire() runs the newest timer that is not cleared. */
function timers() {
  const all: Array<{ fn: () => void; ms: number; cleared: boolean }> = [];
  return {
    all,
    live: () => all.filter((t) => !t.cleared),
    setTimer: (fn: () => void, ms: number) => { const t = { fn, ms, cleared: false }; all.push(t); return t; },
    clearTimer: (h: unknown) => { (h as { cleared: boolean }).cleared = true; },
    fire: () => {
      const t = [...all].reverse().find((x) => !x.cleared);
      if (!t) throw new Error("no live timer");
      t.cleared = true;
      t.fn();
    },
  };
}

const text = (events: NormalizedEvent[]) => events.map((e) => ("text" in e ? (e as { text: string }).text : "")).join("");

function make(opts: Partial<DeltaCoalescerOptions> = {}) {
  const m = timers();
  const flushed: Array<{ runId: string; events: NormalizedEvent[] }> = [];
  const c = new DeltaCoalescer((runId, events) => flushed.push({ runId, events }), {
    setTimer: m.setTimer,
    clearTimer: m.clearTimer,
    holdTail: tail3,
    ...opts,
  });
  const flushedText = () => flushed.map((f) => text(f.events)).join("");
  return { m, c, flushed, flushedText };
}

describe("DeltaCoalescer holdTail", () => {
  it("timer release emits the head and keeps the tail with a new timer", () => {
    const { m, c, flushed } = make();
    expect(c.offer("r", td("a", "hello world"))).toEqual([]);
    m.fire();
    expect(flushed).toHaveLength(1);
    expect(text(flushed[0]!.events)).toBe("hello wo");
    expect(c.pending).toBe(1);
    expect(m.live()).toHaveLength(1);
    expect(m.live()[0]!.ms).toBe(150);
  });

  it("a delta arriving after the hold joins the held tail without a new timer; nothing is lost or repeated", () => {
    const { m, c, flushedText } = make();
    c.offer("r", td("a", "hello world"));
    m.fire();
    const timer = m.live()[0];
    expect(c.offer("r", td("a", "!!!!"))).toEqual([]);
    expect(c.pending).toBe(1);
    expect(m.live()).toEqual([timer]);
    m.fire();
    expect(flushedText()).toBe("hello world!!!!");
    expect(c.pending).toBe(0);
  });

  it("holds only once: the second timed release sends everything", () => {
    const { m, c, flushed, flushedText } = make();
    c.offer("r", td("a", "abcdef"));
    m.fire();
    expect(text(flushed[0]!.events)).toBe("abc");
    m.fire();
    expect(text(flushed[1]!.events)).toBe("def");
    expect(c.pending).toBe(0);
    expect(flushedText()).toBe("abcdef");
    expect(m.live()).toHaveLength(0);
  });

  it("empty emit drops the event; empty hold creates no buffer", () => {
    const a = make({ holdTail: () => ({ emit: "", hold: "abc" }) });
    a.c.offer("r", td("a", "abc"));
    a.m.fire();
    expect(a.flushed).toHaveLength(0);
    expect(a.c.pending).toBe(1);
    expect(a.c.flush("r").map((e) => (e as { text: string }).text)).toEqual(["abc"]);

    const b = make({ holdTail: () => ({ emit: "abc", hold: "" }) });
    b.c.offer("r", td("a", "abc"));
    b.m.fire();
    expect(b.flushedText()).toBe("abc");
    expect(b.c.pending).toBe(0);
    expect(b.m.live()).toHaveLength(0);
  });

  it("maxChars release holds the tail; the held buffer released by maxChars sends everything", () => {
    const { c } = make({ maxChars: 6 });
    const out = c.offer("r", td("a", "abcdef"));
    expect(out).toHaveLength(1);
    expect(text(out)).toBe("abc");
    expect(c.pending).toBe(1);
    const out2 = c.offer("r", td("a", "xyz"));
    expect(text(out2)).toBe("defxyz");
    expect(c.pending).toBe(0);
  });

  it("the held tail keeps run, type and agent_id (thinking and text)", () => {
    for (const mk of [th, td]) {
      const { m, c } = make();
      const ev = mk("a1", "abcdef");
      c.offer("r1", ev);
      m.fire();
      const all = c.flushAll();
      expect([...all.keys()]).toEqual(["r1"]);
      expect(all.get("r1")).toEqual([{ type: ev.type, agent_id: "a1", text: "def" }]);
    }
  });

  it("a usage.update last in the buffer releases everything in order", () => {
    const { m, c, flushed } = make();
    c.offer("r", td("a", "abcdef"));
    c.offer("r", usage());
    m.fire();
    expect(flushed).toHaveLength(1);
    expect(flushed[0]!.events.map((e) => e.type)).toEqual(["text.delta", "usage.update"]);
    expect(text(flushed[0]!.events)).toBe("abcdef");
    expect(c.pending).toBe(0);
  });

  it("flush(runId) releases the held tail and clears its timer", () => {
    const { m, c } = make();
    c.offer("r1", td("a", "abcdef"));
    m.fire();
    expect(text(c.flush("r1"))).toBe("def");
    expect(c.pending).toBe(0);
    expect(m.live()).toHaveLength(0);
  });

  it("flushAll releases the held tail of every run", () => {
    const { m, c } = make();
    c.offer("r1", td("a", "abcdef"));
    c.offer("r2", td("a", "uvwxyz"));
    m.live()[0]!.fn();
    m.live()[0]!.fn();
    const all = c.flushAll();
    expect(all.size).toBe(2);
    expect(text(all.get("r1") ?? [])).toBe("def");
    expect(text(all.get("r2") ?? [])).toBe("xyz");
  });

  it("a non-delta event releases the held tail first, in order", () => {
    const { m, c } = make();
    c.offer("r", td("a", "abcdef"));
    m.fire();
    const out = c.offer("r", tool());
    expect(out).toHaveLength(2);
    expect(out[0]).toEqual({ type: "text.delta", agent_id: "a", text: "def" });
    expect(out[1]!.type).toBe("tool.use");
    expect(c.pending).toBe(0);
  });

  it("windowMs 0 with holdTail: emit returned at once, tail held with a 100 ms timer, later deltas join it without a new timer", () => {
    const { m, c, flushed, flushedText } = make({ windowMs: 0 });
    const out = c.offer("r", td("a", "abcdef"));
    expect(out).toEqual([{ type: "text.delta", agent_id: "a", text: "abc" }]);
    expect(c.pending).toBe(1);
    expect(m.all).toHaveLength(1);
    expect(m.all[0]!.ms).toBe(100);
    expect(c.offer("r", td("a", "ghi"))).toEqual([]);
    expect(c.offer("r", td("a", "jkl"))).toEqual([]);
    expect(c.pending).toBe(1);
    expect(m.all).toHaveLength(1);
    expect(m.all[0]!.cleared).toBe(false);
    m.fire();
    expect(flushed).toHaveLength(1);
    expect(flushedText()).toBe("defghijkl");
    expect(c.pending).toBe(0);
  });

  it("windowMs 0 with holdTail: a delta of another agent or type releases the old tail first", () => {
    const { c } = make({ windowMs: 0 });
    c.offer("r", td("a", "abcdef"));
    const out = c.offer("r", td("b", "xyzuvw"));
    expect(out).toEqual([
      { type: "text.delta", agent_id: "a", text: "def" },
      { type: "text.delta", agent_id: "b", text: "xyz" },
    ]);
    const out2 = c.offer("r", th("b", "123456"));
    expect(out2).toEqual([
      { type: "text.delta", agent_id: "b", text: "uvw" },
      { type: "thinking.delta", agent_id: "b", text: "123" },
    ]);
  });

  it("windowMs 0 without holdTail: returns the event, never sets a timer", () => {
    const m = timers();
    const c = new DeltaCoalescer(() => undefined, { windowMs: 0, setTimer: m.setTimer, clearTimer: m.clearTimer });
    const ev = td("a", "abcdef");
    expect(c.offer("r", ev)).toEqual([ev]);
    expect(m.all).toHaveLength(0);
    expect(c.pending).toBe(0);
  });

  it("without holdTail and windowMs > 0 the behaviour is unchanged: merged into one event", () => {
    const { m, c, flushed } = make({ holdTail: undefined });
    c.offer("r", td("a", "ab"));
    c.offer("r", td("a", "cd"));
    expect(c.pending).toBe(1);
    m.fire();
    expect(flushed).toHaveLength(1);
    expect(flushed[0]!.events).toEqual([{ type: "text.delta", agent_id: "a", text: "abcd" }]);
    expect(c.pending).toBe(0);
    expect(m.live()).toHaveLength(0);
  });

  it("runs are independent: flush(A) leaves the tail of B", () => {
    const { m, c } = make();
    c.offer("A", td("a", "aaaAAA"));
    c.offer("B", td("a", "bbbBBB"));
    m.live()[0]!.fn();
    m.live()[0]!.fn();
    // both buffers were released once: tails "AAA" and "BBB" are held
    expect(c.pending).toBe(2);
    const a = c.flush("A");
    expect(text(a)).toBe("AAA");
    expect(c.pending).toBe(1);
    expect(text(c.flush("B"))).toBe("BBB");
  });
});
