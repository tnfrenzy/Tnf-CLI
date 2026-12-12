import { describe, it, expect } from "vitest";
import { RunStore } from "../../src/core/run/run-store.js";

const MIN = 60_000;
let seq = 0;
function add(store: RunStore, kind: "coding" | "research", status: "done" | "error", durationMs: number) {
  const id = `d${++seq}`;
  store.createRun({ id, status: "running", prompt: "x", mode: "m", model: null, session_id: null, parent_run_id: null, project: "default", claude_version: null, run_dir: "D:/x", kind });
  store.updateRun(id, { status, duration_ms: durationMs });
}

describe("codingMedianDurationMs", () => {
  it("returns null on an empty table", () => {
    expect(new RunStore(":memory:").codingMedianDurationMs()).toBeNull();
  });
  it("median of three runs (10, 20, 90 min) is 20 min", () => {
    const s = new RunStore(":memory:");
    for (const m of [90, 10, 20]) add(s, "coding", "done", m * MIN);
    expect(s.codingMedianDurationMs()).toBe(20 * MIN);
  });
  it("even count averages the two middle values", () => {
    const s = new RunStore(":memory:");
    for (const m of [10, 20, 30, 90]) add(s, "coding", "done", m * MIN);
    expect(s.codingMedianDurationMs()).toBe(25 * MIN);
  });
  it("ignores research, non-done and zero-duration runs", () => {
    const s = new RunStore(":memory:");
    add(s, "coding", "done", 10 * MIN);
    add(s, "research", "done", 99 * MIN);
    add(s, "coding", "error", 99 * MIN);
    add(s, "coding", "done", 0);
    expect(s.codingMedianDurationMs()).toBe(10 * MIN);
  });
});
