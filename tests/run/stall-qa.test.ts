import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { StallWatch, type StallWatchHost } from "../../src/core/run/stall-watch.js";
import { WebhookNotifier } from "../../src/core/queue/webhook.js";
import { parseStallConfig, STALL_LIMITS, type StallConfig } from "../../src/core/run/stall-detector.js";
import type { NormalizedEvent } from "../../src/core/run/events.js";
import { RunStore, type RunStallInfo } from "../../src/core/run/run-store.js";

const MIN = 60000;
const RUN = "qa1";
const base = { status: "running" as const, prompt: "x", mode: "m", model: null, session_id: null, parent_run_id: null, project: "default", claude_version: null, run_dir: "D:/x" };

let store: RunStore;
let n = 0;

const use = (tool: string, input: unknown = { file: "a.ts" }, agent = "a1"): NormalizedEvent => ({
  type: "tool.use",
  agent_id: agent,
  tool_use_id: `tu${++n}`,
  tool,
  input_summary: "",
  input,
});
const idleNotice = (): NormalizedEvent => ({ type: "notice", key: "other", text: "hi" });

function setup(over: Partial<StallConfig> = {}, onNotify?: (id: string, info: RunStallInfo) => void) {
  const notifyStall: Array<{ id: string; info: RunStallInfo }> = [];
  const emitted: Array<{ event: string; payload: unknown }> = [];
  const updated: string[] = [];
  const cancelRun = vi.fn(() => true);
  const host = {
    config: { stallWatch: { ...parseStallConfig({}), ...over } },
    store,
    emit: (event: string, payload: unknown) => {
      emitted.push({ event, payload });
      return true;
    },
    emitUpdated: (id: string) => {
      updated.push(id);
    },
    appendNotice: (id: string, text: string) => {
      store.appendEvent(id, { type: "notice", key: "stall", text });
    },
    notifyStall: (id: string, info: RunStallInfo) => {
      notifyStall.push({ id, info });
      onNotify?.(id, info);
    },
    cancelRun,
  } as unknown as StallWatchHost;
  return { watch: new StallWatch(host), notifyStall, cancelRun };
}

describe("stall QA integration", () => {
  beforeEach(() => {
    store = new RunStore(":memory:");
    store.createRun({ id: RUN, ...base });
  });
  afterEach(() => {
    store.close();
  });

  it("1. Bash silent for 60 minutes is not stalled under default config", () => {
    const { watch, notifyStall } = setup();
    watch.observe(RUN, use("Bash", { command: "sleep 3600" }), 0);
    expect(watch.tick(60 * MIN)).toEqual([]);
    expect(store.getRun(RUN)!.stall).toBeNull();
    expect(notifyStall).toHaveLength(0);
  });

  it("2. Bash beyond longToolMinutes is flagged idle", () => {
    const { watch, notifyStall } = setup();
    watch.observe(RUN, use("Bash", { command: "sleep 9999" }), 0);
    expect(watch.tick(91 * MIN)).toEqual([RUN]);
    expect(store.getRun(RUN)!.stall!.reason).toBe("idle");
    expect(notifyStall).toHaveLength(1);
  });

  it("3a. identical Read: 8 in a row is fine, 9 is repeat", () => {
    const { watch } = setup();
    for (let i = 0; i < 8; i++) watch.observe(RUN, use("Read"), i * MIN);
    expect(store.getRun(RUN)!.stall).toBeNull();
    watch.observe(RUN, use("Read"), 8 * MIN);
    expect(store.getRun(RUN)!.stall!.reason).toBe("repeat");
  });

  it("3b. a different input breaks the streak (4 + 1 + 5)", () => {
    const { watch, notifyStall } = setup();
    let t = 0;
    for (let i = 0; i < 4; i++) watch.observe(RUN, use("Read"), t++ * MIN);
    watch.observe(RUN, use("Read", { file: "b.ts" }), t++ * MIN);
    for (let i = 0; i < 5; i++) watch.observe(RUN, use("Read"), t++ * MIN);
    expect(store.getRun(RUN)!.stall).toBeNull();
    expect(notifyStall).toHaveLength(0);
  });

  it("4. two parallel agents interleaving identical calls, 8 each, are not stalled", () => {
    const { watch, notifyStall } = setup();
    let t = 0;
    for (let i = 0; i < 8; i++) {
      watch.observe(RUN, use("Read", { file: "a.ts" }, "agent-A"), t++ * MIN);
      watch.observe(RUN, use("Read", { file: "a.ts" }, "agent-B"), t++ * MIN);
    }
    expect(store.getRun(RUN)!.stall).toBeNull();
    expect(notifyStall).toHaveLength(0);
  });

  it("5. secret in tool name and input never reaches store, notice or webhook body", async () => {
    const secret = "sk-ant-" + "api03-ABCDEFGHIJKLMNOPQRSTUV";
    const calls: Array<{ url: string; body: string }> = [];
    const fetchImpl = vi.fn(async (url: unknown, init?: { body?: unknown }) => {
      calls.push({ url: String(url), body: String(init?.body) });
      return new Response("ok");
    });
    const notifier = new WebhookNotifier({ urls: ["https://example.test/hook"], fetchImpl: fetchImpl as unknown as typeof fetch });
    const pending: Array<Promise<void>> = [];
    const { watch } = setup({}, (id, info) => {
      const run = store.getRun(id)!;
      pending.push(notifier.runStalled({ id, project: run.project, prompt: run.prompt, reason: info.reason, detail: info.detail, detected_at: info.detected_at }));
    });
    for (let i = 0; i < 9; i++) watch.observe(RUN, use(secret, { token: secret }), i * MIN);
    await Promise.all(pending);

    const stall = store.getRun(RUN)!.stall!;
    expect(stall.reason).toBe("repeat");
    expect(stall.detail.length).toBeLessThanOrEqual(200);
    expect(stall.detail).not.toContain(secret);
    expect(stall.detail).not.toContain("ABCDEFGHIJ");

    const notices = JSON.stringify(store.getEvents(RUN).map((e) => e.event));
    expect(notices).toContain("stall");
    expect(notices).not.toContain(secret);
    expect(notices).not.toContain("ABCDEFGHIJ");

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(calls[0]!.url).toBe("https://example.test/hook");
    expect(calls[0]!.body).toContain("run.stalled");
    expect(calls[0]!.body).not.toContain(secret);
    expect(calls[0]!.body).not.toContain("ABCDEFGHIJ");
  });

  it("6. out-of-range config is clamped to STALL_LIMITS bounds", () => {
    expect(parseStallConfig({ idleMinutes: 0 }).idleMinutes).toBe(STALL_LIMITS.idleMinutes.min);
    expect(parseStallConfig({ repeatLimit: 100000 }).repeatLimit).toBe(STALL_LIMITS.repeatLimit.max);
  });

  it("7a. autoStop=false flags the stall but never cancels", () => {
    const { watch, notifyStall, cancelRun } = setup({ autoStop: false });
    watch.observe(RUN, idleNotice(), 0);
    expect(watch.tick(21 * MIN)).toEqual([RUN]);
    expect(store.getRun(RUN)!.stall).not.toBeNull();
    expect(notifyStall).toHaveLength(1);
    expect(cancelRun).not.toHaveBeenCalled();
  });

  it("7b. autoStop=true cancels exactly once", () => {
    const { watch, cancelRun } = setup({ autoStop: true });
    watch.observe(RUN, idleNotice(), 0);
    watch.tick(21 * MIN);
    watch.tick(22 * MIN);
    expect(cancelRun).toHaveBeenCalledTimes(1);
  });

  it("7c. after dismiss no re-notify until the next state transition (autoStop on)", () => {
    const { watch, notifyStall, cancelRun } = setup(parseStallConfig({ autoStop: true }));
    watch.observe(RUN, idleNotice(), 0);
    expect(watch.tick(21 * MIN)).toEqual([RUN]);
    expect(watch.dismiss(RUN, 22 * MIN)).toBe(true);
    expect(watch.dismiss(RUN, 22 * MIN)).toBe(false);
    for (let i = 0; i < 5; i++) expect(watch.tick((60 + i) * MIN)).toEqual([]);
    expect(notifyStall).toHaveLength(1);
    expect(cancelRun).toHaveBeenCalledTimes(1);
    // activity clears the flag (transition), a new stall then reports again
    watch.observe(RUN, use("Read"), 100 * MIN);
    expect(store.getRun(RUN)!.stall).toBeNull();
    expect(watch.tick(125 * MIN)).toEqual([RUN]);
    expect(notifyStall).toHaveLength(2);
  });

  it("8. ticking 10 times after a stall notifies once", () => {
    const { watch, notifyStall } = setup();
    watch.observe(RUN, idleNotice(), 0);
    for (let i = 0; i < 10; i++) watch.tick((21 + i) * MIN);
    expect(notifyStall).toHaveLength(1);
  });
});
