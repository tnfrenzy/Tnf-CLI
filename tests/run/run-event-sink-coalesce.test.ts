import { describe, expect, it, vi } from "vitest";
import type { NormalizedEvent } from "../../src/core/run/events.js";
import type { CliRunner } from "../../src/core/run/providers/types.js";
import { RunEventSink, type EventSinkHost } from "../../src/core/run/run-event-sink.js";
import { RunStore } from "../../src/core/run/run-store.js";

const td = (agent_id: string, text: string): NormalizedEvent => ({ type: "text.delta", agent_id, text });
const usage = (): NormalizedEvent => ({ type: "usage.update", agent_id: "a", usage: {} as never });
const result = (): NormalizedEvent => ({ type: "run.result", ok: true, text: "xong", cost_usd_est: 0.1, usage: { input: 1, output: 2, cache_read: 0, cache_write: 0 }, num_turns: 1, duration_ms: 5 } as never);
const runner = { parser: { totalUsage: { input: 9, output: 9, cache_read: 0, cache_write: 0 }, agents: new Map() } } as unknown as CliRunner;

function setup(windowMs: number) {
  const store = new RunStore(":memory:");
  store.createRun({ id: "r", status: "running", prompt: "x", mode: "m", model: null, session_id: null, parent_run_id: null, project: "default", claude_version: null, run_dir: "D:/x" });
  const emitted: string[] = [];
  const timers: Array<{ fn: () => void; live: boolean }> = [];
  const host = {
    store, lastRateLimit: null, emit: (name: string, p: { stored?: { event: { type: string } } }) => { if (name === "event") emitted.push(p.stored!.event.type); },
    emitUpdated: () => undefined, notifyWebhook: () => undefined, noteQuotaReset: () => undefined,
  } as unknown as EventSinkHost;
  const sink = new RunEventSink(host, {
    deltaWindowMs: windowMs,
    setTimer: (fn) => { const t = { fn, live: true }; timers.push(t); return t; },
    clearTimer: (h) => { (h as { live: boolean }).live = false; },
  });
  const fire = () => { for (const t of timers) if (t.live) { t.live = false; t.fn(); } };
  return { store, sink, emitted, fire, updateRun: vi.spyOn(store, "updateRun") };
}

describe("RunEventSink with delta coalescing", () => {
  it("without a window every event is written at once (old behaviour)", () => {
    const { store, sink } = setup(0);
    sink.onEvent("r", runner, td("a", "1 "), null);
    sink.onEvent("r", runner, td("a", "2 "), null);
    expect(store.getEvents("r")).toHaveLength(2);
    store.close();
  });

  it("50 deltas then a message: 2 rows and 2 emits, seq in order", () => {
    const { store, sink, emitted } = setup(150);
    for (let i = 0; i < 50; i++) sink.onEvent("r", runner, td("a", String(i % 10)), null);
    expect(store.getEvents("r")).toHaveLength(0); // still buffered
    sink.onEvent("r", runner, { type: "text.message", agent_id: "a", text: "full" } as never, null);
    const rows = store.getEvents("r");
    expect(rows.map((e) => e.event.type)).toEqual(["text.delta", "text.message"]);
    expect((rows[0]!.event as { text: string }).text).toHaveLength(50);
    expect(rows[0]!.seq).toBeLessThan(rows[1]!.seq);
    expect(emitted).toEqual(["text.delta", "text.message"]);
    store.close();
  });

  it("10 usage.update in a row cause ONE updateRun but 10 stored rows", () => {
    const { store, sink, updateRun } = setup(150);
    for (let i = 0; i < 10; i++) sink.onEvent("r", runner, usage(), null);
    sink.flush("r");
    expect(store.getEvents("r").filter((e) => e.event.type === "usage.update")).toHaveLength(10);
    expect(updateRun.mock.calls.filter((c) => (c[1] as { usage?: unknown }).usage !== undefined)).toHaveLength(1);
    store.close();
  });

  it("run.result releases the buffer first and its own usage still wins over a buffered usage.update", () => {
    const { store, sink } = setup(150);
    sink.onEvent("r", runner, td("a", "abc"), null);
    sink.onEvent("r", runner, usage(), null);
    sink.onEvent("r", runner, result(), null);
    expect(store.getEvents("r").map((e) => e.event.type)).toEqual(["text.delta", "usage.update", "run.result"]);
    expect(store.getRun("r")!.usage).toMatchObject({ input: 1, output: 2 });
    expect(store.getRun("r")!.status).toBe("done");
    store.close();
  });

  it("the timer writes what is left; flush(runId) writes it at once", () => {
    const a = setup(150);
    a.sink.onEvent("r", runner, td("a", "x"), null);
    a.fire();
    expect(a.store.getEvents("r")).toHaveLength(1);
    expect(a.sink.pending).toBe(0);
    a.store.close();
    const b = setup(150);
    b.sink.onEvent("r", runner, td("a", "y"), null);
    b.sink.flush("r");
    expect(b.store.getEvents("r")).toHaveLength(1);
    b.store.close();
  });

  it("a timer that fires after the DB closed does not throw and never logs text", () => {
    const { store, sink, fire } = setup(150);
    const spies = (["log", "warn", "error", "info"] as const).map((k) => vi.spyOn(console, k).mockImplementation(() => undefined));
    sink.onEvent("r", runner, td("a", "SECRET-TEXT"), null);
    store.close();
    expect(() => fire()).not.toThrow();
    for (const s of spies) expect(JSON.stringify(s.mock.calls)).not.toContain("SECRET-TEXT");
    vi.restoreAllMocks();
  });

  it("flushAll writes every run's buffer and leaves nothing pending", () => {
    const { store, sink } = setup(150);
    store.createRun({ id: "r2", status: "running", prompt: "x", mode: "m", model: null, session_id: null, parent_run_id: null, project: "default", claude_version: null, run_dir: "D:/x" });
    sink.onEvent("r", runner, td("a", "1"), null);
    sink.onEvent("r2", runner, td("a", "2"), null);
    sink.flushAll();
    expect(store.getEvents("r")).toHaveLength(1);
    expect(store.getEvents("r2")).toHaveLength(1);
    expect(sink.pending).toBe(0);
    store.close();
  });

  it("1000 deltas of one agent inside one window produce at most 15 rows and 15 emits", () => {
    const { store, sink, emitted } = setup(150);
    for (let i = 0; i < 1000; i++) sink.onEvent("r", runner, td("a", "é"), null);
    sink.flush("r");
    expect(store.getEvents("r").length).toBeLessThanOrEqual(15);
    expect(emitted.length).toBeLessThanOrEqual(15);
    const text = store.getEvents("r").map((e) => (e.event as { text: string }).text).join("");
    expect(text).toBe("é".repeat(1000)); // no character lost
    store.close();
  });
});
