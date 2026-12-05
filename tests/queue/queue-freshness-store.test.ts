import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { BranchFreshness } from "../../src/core/git/branch-freshness-types.js";
import { QueueError, QueueStore } from "../../src/core/queue/queue-store.js";

const P = "proj";
let dir: string;
let t: number;
let q: QueueStore;

const fresh = (over: Partial<BranchFreshness> = {}): BranchFreshness => ({
  status: "stale",
  behind: 2,
  ahead: 1,
  conflictFiles: [],
  baseSha: "aaa",
  branchSha: "bbb",
  mergeTreeSupported: true,
  checkedAt: 123,
  ...over,
});

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "tnf-qfresh-"));
  t = 1000;
  q = new QueueStore(dir, () => t);
  q.addCommands(P, [{ id: "a", title: "A", body: "Làm A" }], { hasRepo: true });
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

function toCommitted(): void {
  q.transition(P, "a", "đã duyệt");
  q.transition(P, "a", "đang chạy", { runId: "r1", branch: "tnf/x/a" });
  q.transition(P, "a", "đã commit");
}

describe("QueueStore.setFreshness", () => {
  it("saves, reloads and keeps updatedAt", () => {
    toCommitted();
    const before = q.get(P, "a")!.updatedAt;
    t = 5000;
    q.setFreshness(P, "a", fresh());
    const again = new QueueStore(dir).get(P, "a")!;
    expect(again.freshness).toEqual(fresh());
    expect(again.updatedAt).toBe(before);
  });

  it("clears freshness when moving to đã gộp or chờ duyệt", () => {
    toCommitted();
    q.setFreshness(P, "a", fresh());
    expect(q.transition(P, "a", "đã gộp").freshness).toBeNull();

    q.addCommands(P, [{ id: "b", title: "B", body: "Làm B" }], { hasRepo: true });
    q.transition(P, "b", "đã duyệt");
    q.setFreshness(P, "b", fresh());
    expect(q.transition(P, "b", "chờ duyệt").freshness).toBeNull();
  });

  it("clears freshness on attachRun", () => {
    q.transition(P, "a", "đã duyệt");
    q.transition(P, "a", "đang chạy", { runId: "r1", branch: "b1" });
    q.setFreshness(P, "a", fresh());
    expect(q.attachRun(P, "a", { runId: "r2", branch: "b2" }).freshness).toBeNull();
  });

  it("drops corrupt freshness on load and reads old files without the field", () => {
    q.setFreshness(P, "a", fresh());
    const file = path.join(dir, "projects", P, "queue.json");
    const data = JSON.parse(fs.readFileSync(file, "utf8"));
    data.commands[0].freshness = { status: "bogus", behind: -1 };
    fs.writeFileSync(file, JSON.stringify(data));
    expect(new QueueStore(dir).get(P, "a")!.freshness).toBeUndefined();
    delete data.commands[0].freshness;
    fs.writeFileSync(file, JSON.stringify(data));
    expect(new QueueStore(dir).get(P, "a")!.freshness).toBeUndefined();
  });

  it("throws not_found for an unknown command", () => {
    try {
      q.setFreshness(P, "zzz", fresh());
      throw new Error("expected throw");
    } catch (e) {
      expect(e).toBeInstanceOf(QueueError);
      expect((e as QueueError).code).toBe("not_found");
    }
  });
});
