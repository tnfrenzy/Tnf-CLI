import { describe, it, expect, afterEach } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { RunStore, type RunStallInfo } from "../../src/core/run/run-store.js";

const base = { status: "running" as const, prompt: "x", mode: "m", model: null, session_id: null, parent_run_id: null, project: "default", claude_version: null, run_dir: "D:/x" };

const stall: RunStallInfo = { reason: "idle", detail: "no output for 10 minutes", detected_at: 1000, dismissed_at: null };

describe("run stall persistence", () => {
  const stores: RunStore[] = [];
  const dirs: string[] = [];
  const open = (file: string): RunStore => {
    const s = new RunStore(file);
    stores.push(s);
    return s;
  };

  afterEach(() => {
    for (const s of stores.splice(0)) {
      try {
        s.close();
      } catch {
        /* already closed */
      }
    }
    for (const d of dirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
  });

  it("new run has no stall", () => {
    const store = open(":memory:");
    store.createRun({ id: "a", ...base });
    expect(store.getRun("a")!.stall ?? null).toBeNull();
  });

  it("stores stall and returns it from getRun and listRuns", () => {
    const store = open(":memory:");
    store.createRun({ id: "a", ...base });
    store.updateRun("a", { stall });
    expect(store.getRun("a")!.stall).toEqual(stall);
    const listed = store.listRuns().find((r) => r.id === "a")!;
    expect(listed.stall).toEqual(stall);
    store.updateRun("a", { stall: { ...stall, dismissed_at: 2000 } });
    expect(store.getRun("a")!.stall!.dismissed_at).toBe(2000);
  });

  it("null clears the stall and undefined is ignored", () => {
    const store = open(":memory:");
    store.createRun({ id: "a", ...base });
    store.updateRun("a", { stall });
    store.updateRun("a", { stall: undefined, error: "e" });
    expect(store.getRun("a")!.stall).toEqual(stall);
    store.updateRun("a", { stall: null });
    expect(store.getRun("a")!.stall).toBeNull();
  });

  it("invalid JSON in stall_json reads as null", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-stall-"));
    dirs.push(dir);
    const file = path.join(dir, "runs.db");
    const store = open(file);
    store.createRun({ id: "a", ...base });
    const raw = new DatabaseSync(file);
    try {
      raw.prepare("UPDATE runs SET stall_json = ? WHERE id = ?").run("{not json", "a");
    } finally {
      raw.close();
    }
    expect(store.getRun("a")!.stall).toBeNull();
    expect(store.listRuns().find((r) => r.id === "a")!.stall).toBeNull();
  });

  it("migration is idempotent and keeps stall across reopen", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-stall-"));
    dirs.push(dir);
    const file = path.join(dir, "runs.db");
    const first = open(file);
    first.createRun({ id: "a", ...base });
    first.updateRun("a", { stall });
    first.close();
    const second = open(file);
    expect(second.getRun("a")!.stall).toEqual(stall);
  });
});
