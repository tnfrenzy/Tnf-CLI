import { describe, expect, it, vi } from "vitest";
import type { NormalizedEvent } from "../../src/core/run/events.js";
import type { CliRunner } from "../../src/core/run/providers/types.js";
import { createRunRedactor } from "../../src/core/run/redact-event.js";
import { RunEventSink, type EventSinkHost } from "../../src/core/run/run-event-sink.js";
import { RunStore } from "../../src/core/run/run-store.js";

// Fake token assembled at run time so no secret-looking literal sits in the source.
const SECRET = ["fake", "tok", "9f3a7c2e41"].join("-");
const td = (text: string): NormalizedEvent => ({ type: "text.delta", agent_id: "a", text });
const result = (text: string): NormalizedEvent => ({ type: "run.result", ok: true, text, cost_usd_est: 0.1, usage: { input: 1, output: 2, cache_read: 0, cache_write: 0 }, num_turns: 1, duration_ms: 5 } as never);
const mkRunner = () => ({ redactor: createRunRedactor({ extraValues: [SECRET] }), parser: { totalUsage: {}, agents: new Map() } }) as unknown as CliRunner;

function setup(windowMs: number) {
  const store = new RunStore(":memory:");
  store.createRun({ id: "r", status: "running", prompt: "x", mode: "m", model: null, session_id: null, parent_run_id: null, project: "default", claude_version: null, run_dir: "D:/x" });
  const emitted: string[] = [];
  const host = {
    store, lastRateLimit: null,
    emit: (name: string, p: { stored?: { event: unknown } }) => { if (name === "event") emitted.push(JSON.stringify(p.stored!.event)); },
    emitUpdated: () => undefined, notifyWebhook: () => undefined, noteQuotaReset: () => undefined,
  } as unknown as EventSinkHost;
  const timers: Array<{ fn: () => void; live: boolean }> = [];
  const sink = new RunEventSink(host, {
    deltaWindowMs: windowMs,
    setTimer: (fn) => { const t = { fn, live: true }; timers.push(t); return t; },
    clearTimer: (h) => { (h as { live: boolean }).live = false; },
  });
  return { store, sink, emitted, host };
}

describe("RunEventSink redaction", () => {
  it("masks appendEvents, emit and updateRun on run.result and adds the notice before it", () => {
    const { store, sink, emitted } = setup(0);
    const updateRun = vi.spyOn(store, "updateRun");
    const append = vi.spyOn(store, "appendEvents");
    sink.onEvent("r", mkRunner(), result(`done ${SECRET} end`), null);
    expect(JSON.stringify(append.mock.calls)).not.toContain(SECRET);
    expect(JSON.stringify(updateRun.mock.calls)).not.toContain(SECRET);
    expect(emitted.join("")).not.toContain(SECRET);
    const types = store.getEvents("r").map((e) => e.event.type);
    expect(types).toEqual(["notice", "run.result"]);
    expect((store.getEvents("r")[0]!.event as { key?: string }).key).toBe("secrets_redacted");
    expect(store.getRun("r")!.result_text).not.toContain(SECRET);
    store.close();
  });

  it("no notice when nothing was redacted", () => {
    const { store, sink } = setup(0);
    sink.onEvent("r", mkRunner(), result("clean"), null);
    expect(store.getEvents("r").map((e) => e.event.type)).toEqual(["run.result"]);
    store.close();
  });

  it("flush without a runner still redacts via the stored redactor path (no raw leak, no crash)", () => {
    const { store, sink, emitted } = setup(150);
    const runner = mkRunner();
    sink.onEvent("r", runner, td(`a ${SECRET} b`), null);
    sink.flushAll();
    expect(JSON.stringify(store.getEvents("r"))).not.toContain(SECRET);
    expect(emitted.join("")).not.toContain(SECRET);
    store.close();
  });

  it("flush with no runner and a fallback redactor appends through store.appendEvents", () => {
    const { store, sink } = setup(150);
    const append = vi.spyOn(store, "appendEvents");
    const bare = { parser: { totalUsage: {}, agents: new Map() } } as unknown as CliRunner;
    sink.onEvent("r", bare, td("hello world"), null);
    sink.flushAll();
    expect(append).toHaveBeenCalledTimes(1);
    expect(store.getEvents("r")).toHaveLength(1);
    store.close();
  });

  for (const windowMs of [0, 150]) {
    it(`token cut in the middle of deltas is masked (windowMs ${windowMs})`, () => {
      const { store, sink } = setup(windowMs);
      const runner = mkRunner();
      const cut = 7;
      sink.onEvent("r", runner, td(`key is ${SECRET.slice(0, cut)}`), null);
      sink.onEvent("r", runner, td(`${SECRET.slice(cut)} ok`), null);
      sink.flush("r");
      const text = store.getEvents("r").map((e) => (e.event as { text?: string }).text ?? "").join("");
      expect(text).not.toContain(SECRET);
      expect(text).not.toContain(SECRET.slice(0, cut) + SECRET.slice(cut, cut + 3));
      expect(text).toContain("ĐÃ CHE");
      store.close();
    });
  }
});
