import { describe, it, expect } from "vitest";
import { StallWatch, type StallWatchHost } from "../../src/core/run/stall-watch.js";
import { parseStallConfig, type StallConfig } from "../../src/core/run/stall-detector.js";
import type { NormalizedEvent } from "../../src/core/run/events.js";
import type { RunStallInfo } from "../../src/core/run/run-store.js";

const MIN = 60000;
const RUN = "run1";

function setup(over: Partial<StallConfig> = {}) {
  const calls = {
    updateRun: [] as Array<{ id: string; patch: Record<string, unknown> }>,
    appendNotice: [] as Array<{ id: string; text: string }>,
    notifyStall: [] as Array<{ id: string; info: RunStallInfo }>,
    cancelRun: [] as string[],
    emit: [] as Array<{ event: string; payload: unknown }>,
    emitUpdated: [] as string[],
  };
  const host = {
    config: { stallWatch: { ...parseStallConfig({}), idleMinutes: 5, repeatLimit: 3, ...over } },
    store: {
      updateRun: (id: string, patch: Record<string, unknown>) => {
        calls.updateRun.push({ id, patch });
      },
    },
    emit: (event: string, payload: unknown) => {
      calls.emit.push({ event, payload });
      return true;
    },
    emitUpdated: (id: string) => {
      calls.emitUpdated.push(id);
    },
    appendNotice: (id: string, text: string) => {
      calls.appendNotice.push({ id, text });
    },
    notifyStall: (id: string, info: RunStallInfo) => {
      calls.notifyStall.push({ id, info });
    },
    cancelRun: (id: string) => {
      calls.cancelRun.push(id);
      return true;
    },
  } as unknown as StallWatchHost;
  return { host, calls, watch: new StallWatch(host) };
}

let n = 0;
const use = (tool: string, input: unknown = { a: 1 }): NormalizedEvent => ({
  type: "tool.use",
  agent_id: "a1",
  tool_use_id: `tu${++n}`,
  tool,
  input_summary: "",
  input,
});
const text = (): NormalizedEvent => ({ type: "notice", key: "other", text: "hi" });

describe("StallWatch", () => {
  it("reports idle via tick", () => {
    const { watch, calls } = setup();
    watch.observe(RUN, text(), 0);
    expect(watch.tick(4 * MIN)).toEqual([]);
    expect(watch.tick(6 * MIN)).toEqual([RUN]);
    expect(calls.notifyStall).toHaveLength(1);
    expect(calls.notifyStall[0]!.info.reason).toBe("idle");
    expect(calls.emit[0]!.event).toBe("run.stall");
  });

  it("reports repeat via observe", () => {
    const { watch, calls } = setup();
    for (let i = 0; i < 3; i++) watch.observe(RUN, use("Read"), i);
    expect(calls.notifyStall).toHaveLength(0);
    watch.observe(RUN, use("Read"), 4);
    expect(calls.notifyStall).toHaveLength(1);
    expect(calls.notifyStall[0]!.info.reason).toBe("repeat");
  });

  it("does not re-report on repeated ticks while still stalled", () => {
    const { watch, calls } = setup();
    watch.observe(RUN, text(), 0);
    expect(watch.tick(10 * MIN)).toEqual([RUN]);
    for (let i = 1; i <= 5; i++) expect(watch.tick((10 + i) * MIN)).toEqual([]);
    expect(calls.notifyStall).toHaveLength(1);
    expect(calls.appendNotice).toHaveLength(1);
  });

  it("ignores stall notices and clears the flag on a real event", () => {
    const { watch, calls } = setup();
    watch.observe(RUN, text(), 0);
    watch.tick(10 * MIN);
    watch.observe(RUN, { type: "notice", key: "stall", text: "x" }, 11 * MIN);
    expect(calls.updateRun.some((c) => c.patch["stall"] === null)).toBe(false);
    // lastEventAt unchanged: still idle relative to t=0, and not reported again
    expect(watch.tick(12 * MIN)).toEqual([]);
    expect(calls.notifyStall).toHaveLength(1);
    const updatedBefore = calls.emitUpdated.length;
    watch.observe(RUN, text(), 13 * MIN);
    expect(calls.updateRun.at(-1)!.patch).toEqual({ stall: null });
    expect(calls.emitUpdated.length).toBe(updatedBefore + 1);
    // after clearing, a new stall is reported again
    expect(watch.tick(20 * MIN)).toEqual([RUN]);
    expect(calls.notifyStall).toHaveLength(2);
  });

  it("autoStop false does not cancel, true cancels once", () => {
    const off = setup({ autoStop: false });
    off.watch.observe(RUN, text(), 0);
    off.watch.tick(10 * MIN);
    off.watch.tick(11 * MIN);
    expect(off.calls.cancelRun).toHaveLength(0);

    const on = setup({ autoStop: true });
    on.watch.observe(RUN, text(), 0);
    on.watch.tick(10 * MIN);
    on.watch.tick(11 * MIN);
    expect(on.calls.cancelRun).toEqual([RUN]);
  });

  it("redacts secrets before they reach the host and caps detail at 200 chars", () => {
    const secret = "sk-ant-" + "api03-ABCDEFGHIJKLMNOPQRSTUV";
    const { watch, calls } = setup();
    for (let i = 0; i < 4; i++) watch.observe(RUN, use(secret), i);
    const all = JSON.stringify(calls);
    expect(all).not.toContain(secret);
    expect(all).not.toContain("ABCDEFGHIJ");
    expect(calls.notifyStall).toHaveLength(1);

    const long = setup();
    const name = "t ".repeat(300);
    for (let i = 0; i < 4; i++) long.watch.observe(RUN, use(name), i);
    expect(long.calls.notifyStall[0]!.info.detail.length).toBeLessThanOrEqual(200);
    expect(long.calls.notifyStall[0]!.info.detail.length).toBe(200);
  });

  it("dismiss works and forget stops tracking", () => {
    const { watch, calls } = setup();
    expect(watch.dismiss(RUN, 1)).toBe(false);
    watch.observe(RUN, text(), 0);
    watch.tick(10 * MIN);
    expect(watch.dismiss(RUN, 10 * MIN + 5)).toBe(true);
    expect(calls.updateRun.at(-1)!.patch["stall"]).toMatchObject({ dismissed_at: 10 * MIN + 5 });
    expect(watch.dismiss(RUN, 10 * MIN + 6)).toBe(false);
    expect(watch.tick(10 * MIN + 10)).toEqual([]);
    expect(calls.notifyStall).toHaveLength(1);
    watch.forget(RUN);
    expect(watch.tick(60 * MIN)).toEqual([]);
  });
});
