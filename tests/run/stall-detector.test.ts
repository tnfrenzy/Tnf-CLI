import { describe, it, expect } from "vitest";
import {
  evaluateStall,
  initialStallTrack,
  observeStallEvent,
  parseStallConfig,
  STALL_LIMITS,
  type StallConfig,
  type StallTrackState,
} from "../../src/core/run/stall-detector.js";
import type { NormalizedEvent } from "../../src/core/run/events.js";

const MIN = 60000;
const cfg = (over: Partial<StallConfig> = {}): StallConfig => ({ ...parseStallConfig({}), repeatLimit: 8, ...over });

let n = 0;
const use = (agent: string, tool: string, input?: unknown, summary = ""): NormalizedEvent => ({
  type: "tool.use",
  agent_id: agent,
  tool_use_id: `tu${++n}`,
  tool,
  input_summary: summary,
  ...(input === undefined ? {} : { input }),
});
const useId = (agent: string, tool: string, id: string, input?: unknown): NormalizedEvent => ({
  type: "tool.use",
  agent_id: agent,
  tool_use_id: id,
  tool,
  input_summary: "",
  ...(input === undefined ? {} : { input }),
});
const result = (agent: string, id: string): NormalizedEvent => ({
  type: "tool.result",
  agent_id: agent,
  tool_use_id: id,
  ok: true,
  summary: "",
});
const text = (agent: string): NormalizedEvent => ({ type: "text.delta", agent_id: agent, text: "x" });
const think = (agent: string): NormalizedEvent => ({ type: "thinking.delta", agent_id: agent, text: "x" });
const finished = (agent: string): NormalizedEvent => ({ type: "agent.finished", agent_id: agent, summary: "" });

function feed(events: NormalizedEvent[], start = 0): StallTrackState {
  let s = initialStallTrack(start);
  let t = start;
  for (const e of events) s = observeStallEvent(s, e, ++t);
  return s;
}

describe("parseStallConfig", () => {
  it("defaults", () => {
    expect(parseStallConfig({})).toEqual({
      enabled: true,
      idleMinutes: 20,
      repeatLimit: 8,
      longToolMinutes: 90,
      autoStop: false,
    });
  });
  it("clamps out of range values", () => {
    const lo = parseStallConfig({ idleMinutes: 1, repeatLimit: 0, longToolMinutes: 1 });
    expect([lo.idleMinutes, lo.repeatLimit, lo.longToolMinutes]).toEqual([5, 3, 10]);
    const hi = parseStallConfig({ idleMinutes: 999, repeatLimit: 999, longToolMinutes: 9999 });
    expect([hi.idleMinutes, hi.repeatLimit, hi.longToolMinutes]).toEqual([240, 50, 360]);
    expect(STALL_LIMITS.idleMinutes.max).toBe(240);
  });
  it("rounds and falls back on junk", () => {
    expect(parseStallConfig({ idleMinutes: 10.4 }).idleMinutes).toBe(10);
    for (const bad of ["abc", NaN, null, undefined, Infinity]) {
      expect(parseStallConfig({ idleMinutes: bad }).idleMinutes).toBe(20);
    }
    for (const raw of ["x", 5, null, undefined, [1]]) {
      expect(parseStallConfig(raw)).toEqual(parseStallConfig({}));
    }
  });
  it("enabled only false disables; autoStop only true enables", () => {
    expect(parseStallConfig({ enabled: false }).enabled).toBe(false);
    expect(parseStallConfig({ enabled: 0 }).enabled).toBe(true);
    expect(parseStallConfig({ enabled: null }).enabled).toBe(true);
    expect(parseStallConfig({ autoStop: true }).autoStop).toBe(true);
    expect(parseStallConfig({ autoStop: 1 }).autoStop).toBe(false);
    expect(parseStallConfig({ autoStop: "true" }).autoStop).toBe(false);
  });
});

describe("idle", () => {
  it("exact threshold not stalled, +1ms stalled", () => {
    const s = initialStallTrack(1000);
    const c = cfg();
    expect(evaluateStall(s, 1000 + 20 * MIN, c)).toEqual({ stalled: false });
    const v = evaluateStall(s, 1000 + 20 * MIN + 1, c);
    expect(v).toMatchObject({ stalled: true, reason: "idle", since: 1000 });
  });
  it("long Bash raises threshold, result restores it", () => {
    const c = cfg();
    const s = observeStallEvent(initialStallTrack(0), useId("a", "Bash", "b1", { command: "sleep" }), 0);
    expect(evaluateStall(s, 60 * MIN, c)).toEqual({ stalled: false });
    expect(evaluateStall(s, 90 * MIN, c)).toEqual({ stalled: false });
    expect(evaluateStall(s, 90 * MIN + 1, c)).toMatchObject({ stalled: true, reason: "idle", since: 0 });
    const r = observeStallEvent(s, result("a", "b1"), 10 * MIN);
    expect(evaluateStall(r, 10 * MIN + 20 * MIN, c)).toEqual({ stalled: false });
    expect(evaluateStall(r, 10 * MIN + 20 * MIN + 1, c)).toMatchObject({ stalled: true, reason: "idle" });
  });
});

describe("repeat", () => {
  const K = 8;
  const same = (agent: string, times: number) =>
    Array.from({ length: times }, () => use(agent, "Read", { path: "/a", opts: { x: 1, y: 2 } }, "Read /a"));

  it("more than K identical calls stalls, exactly K does not", () => {
    expect(evaluateStall(feed(same("a", K)), 100, cfg())).toEqual({ stalled: false });
    const v = evaluateStall(feed(same("a", K + 1)), 100, cfg());
    expect(v).toMatchObject({ stalled: true, reason: "repeat" });
    if (v.stalled) {
      expect(v.detail).toContain("Read");
      expect(v.detail).toContain(String(K + 1));
      expect(v.detail).not.toContain("/a");
    }
  });
  it("different params do not stall; key order and nesting are normalised", () => {
    const diff = Array.from({ length: 20 }, (_, i) => use("a", "Read", { path: `/f${i}` }));
    expect(evaluateStall(feed(diff), 100, cfg())).toEqual({ stalled: false });
    const swapped = Array.from({ length: 9 }, (_, i) =>
      use("a", "Read", i % 2 ? { b: { y: 2, x: 1 }, a: [1, 2] } : { a: [1, 2], b: { x: 1, y: 2 } }),
    );
    expect(evaluateStall(feed(swapped), 100, cfg())).toMatchObject({ stalled: true, reason: "repeat" });
  });
  it("uses input_summary when input is absent", () => {
    const evs = Array.from({ length: 9 }, () => use("a", "Grep", undefined, "pattern foo"));
    expect(evaluateStall(feed(evs), 100, cfg())).toMatchObject({ stalled: true, reason: "repeat" });
    const evs2 = Array.from({ length: 9 }, (_, i) => use("a", "Grep", undefined, `p${i}`));
    expect(evaluateStall(feed(evs2), 100, cfg())).toEqual({ stalled: false });
  });
  it("two interleaved agents with K/2 each do not stall", () => {
    const evs: NormalizedEvent[] = [];
    for (let i = 0; i < K / 2; i++) evs.push(...same("a", 1), ...same("b", 1));
    expect(evaluateStall(feed(evs), 100, cfg())).toEqual({ stalled: false });
  });
  it("interleaved agents where A repeats K+1 times still stalls", () => {
    const evs: NormalizedEvent[] = [];
    for (let i = 0; i < K + 1; i++) {
      evs.push(...same("a", 1));
      if (i < 4) evs.push(...same("b", 1));
    }
    expect(evaluateStall(feed(evs), 100, cfg())).toMatchObject({ stalled: true, reason: "repeat" });
  });
  it("text/thinking deltas do not reset; different tool.use resets to 1", () => {
    const evs: NormalizedEvent[] = [];
    for (let i = 0; i < 9; i++) evs.push(...same("a", 1), text("a"), think("a"));
    const s = feed(evs);
    expect(Object.values(s.repeats)[0].count).toBe(9);
    expect(evaluateStall(s, 100, cfg())).toMatchObject({ stalled: true });
    const s2 = observeStallEvent(s, use("a", "Edit", { f: 1 }), 1000);
    expect(s2.repeats["a"].count).toBe(1);
    expect(evaluateStall(s2, 1001, cfg())).toEqual({ stalled: false });
  });
  it("agent.finished clears that agent's counter", () => {
    const s = observeStallEvent(feed(same("a", 3)), finished("a"), 99);
    expect(s.repeats["a"]).toBeUndefined();
  });
});

describe("enabled=false", () => {
  it("never stalls", () => {
    const c = cfg({ enabled: false });
    const rep = feed(Array.from({ length: 30 }, () => use("a", "Read", { p: 1 })));
    expect(evaluateStall(rep, 1e12, c)).toEqual({ stalled: false });
    expect(evaluateStall(initialStallTrack(0), 1e12, c)).toEqual({ stalled: false });
  });
});

describe("purity", () => {
  it("observeStallEvent does not mutate the old state", () => {
    const old = feed([use("a", "Bash", { c: 1 }), use("a", "Bash", { c: 1 })]);
    const snap = structuredClone(old);
    const next = observeStallEvent(old, use("a", "Bash", { c: 1 }), 500);
    expect(old).toEqual(snap);
    expect(next).not.toBe(old);
    expect(next.repeats).not.toBe(old.repeats);
    expect(next.pendingBash).not.toBe(old.pendingBash);
    const next2 = observeStallEvent(next, finished("a"), 600);
    expect(next.repeats["a"].count).toBe(3);
    expect(next2.repeats["a"]).toBeUndefined();
  });
});
