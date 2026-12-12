import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { BranchFreshness } from "../../src/core/git/branch-freshness-types.js";
import { QueueError, QueueStore } from "../../src/core/queue/queue-store.js";

let dataDir: string;
let clock: number;
let store: QueueStore;

const fresh = (): BranchFreshness => ({
  status: "stale",
  behind: 2,
  ahead: 1,
  conflictFiles: [],
  baseSha: "aaa",
  branchSha: "bbb",
  mergeTreeSupported: true,
  checkedAt: 123,
});
const queueFile = (): string => path.join(dataDir, "projects", "p", "queue.json");
const readRaw = (): { commands: { freshness?: unknown; updatedAt: number }[] } => JSON.parse(fs.readFileSync(queueFile(), "utf8"));

beforeEach(() => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "set-freshness-"));
  clock = 1000;
  store = new QueueStore(dataDir, () => clock);
  store.addCommands("p", [{ id: "c1", title: "t", body: "b" }]);
});

afterEach(() => {
  fs.rmSync(dataDir, { recursive: true, force: true });
});

describe("QueueStore.setFreshness", () => {
  it("stores a valid freshness without touching updatedAt", () => {
    const before = store.get("p", "c1")!;
    expect(before.freshness ?? null).toBeNull();
    clock = 5000;
    store.setFreshness("p", "c1", fresh());
    const after = store.get("p", "c1")!;
    expect(after.freshness).toEqual(fresh());
    expect(after.updatedAt).toBe(before.updatedAt);
    expect(store.list("p")[0].freshness).toEqual(fresh());
    expect(readRaw().commands[0].freshness).toEqual(fresh());
    expect(readRaw().commands[0].updatedAt).toBe(before.updatedAt);
  });

  it("null clears it", () => {
    store.setFreshness("p", "c1", fresh());
    store.setFreshness("p", "c1", null);
    expect(store.get("p", "c1")!.freshness ?? null).toBeNull();
    expect(readRaw().commands[0].freshness ?? null).toBeNull();
  });

  it("unknown id throws not_found", () => {
    try {
      store.setFreshness("p", "nope", fresh());
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(QueueError);
      expect((e as QueueError).code).toBe("not_found");
    }
  });

  it("garbage freshness in the file is read as null", () => {
    const raw = JSON.parse(fs.readFileSync(queueFile(), "utf8"));
    raw.commands[0].freshness = { status: "bogus", behind: "x" };
    fs.writeFileSync(queueFile(), JSON.stringify(raw), "utf8");
    expect(store.get("p", "c1")!.freshness ?? null).toBeNull();
  });
});
