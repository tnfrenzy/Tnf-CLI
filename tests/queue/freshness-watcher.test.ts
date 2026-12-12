import { afterEach, describe, expect, it, vi } from "vitest";
import { FreshnessWatcher } from "../../src/core/queue/freshness-watcher.js";
import type { BranchFreshness, FreshnessWatcherDeps } from "../../src/core/git/branch-freshness-types.js";

type Cand = { id: string; branch: string; branchSha: string | null; freshness: BranchFreshness | null };

const OPTS = { minGapMs: 1000, maxPerTick: 3, maxAgeMs: 100_000, intervalMs: 500 };

function fresh(baseSha: string, branchSha: string | null, checkedAt: number): BranchFreshness {
  return { status: "fresh", behind: 0, ahead: 1, conflictFiles: [], baseSha, branchSha, mergeTreeSupported: true, checkedAt };
}

function setup(projects: Record<string, Cand[]>) {
  const s = { now: 10_000, baseSha: "b1", projects, bases: {} as Record<string, string | null> };
  const checkedBranches: string[] = [];
  const deps = {
    now: vi.fn(() => s.now),
    projects: vi.fn(() => Object.keys(s.projects)),
    resolveBase: vi.fn((p: string) => {
      const sha = p in s.bases ? s.bases[p] : s.baseSha;
      return sha === null ? null : { repoPath: `/repo/${p}`, base: "main", baseSha: sha };
    }),
    candidates: vi.fn((p: string) => s.projects[p]),
    check: vi.fn((o: { repoPath: string; base: string; branch: string }) => {
      checkedBranches.push(o.branch);
      const p = o.repoPath.replace("/repo/", "");
      return fresh(s.bases[p] ?? s.baseSha, o.branch === "boom" ? null : "x", s.now);
    }),
    save: vi.fn((p: string, id: string, f: BranchFreshness) => {
      const c = s.projects[p].find((x) => x.id === id);
      if (c) c.freshness = f;
    }),
  };
  return { s, deps, checkedBranches };
}

const cand = (id: string, f: BranchFreshness | null = null, branchSha: string | null = null): Cand => ({ id, branch: id, branchSha, freshness: f });

afterEach(() => {
  vi.useRealTimers();
});

describe("FreshnessWatcher", () => {
  it("(a) checks a candidate without freshness once, then nothing when unchanged", async () => {
    const { s, deps } = setup({ p: [cand("c1")] });
    const w = new FreshnessWatcher(deps as unknown as FreshnessWatcherDeps, OPTS);
    expect(await w.tick()).toEqual({ checked: 1, skipped: 0 });
    expect(deps.check).toHaveBeenCalledTimes(1);
    s.now += 2000;
    expect(await w.tick()).toEqual({ checked: 0, skipped: 0 });
    expect(deps.check).toHaveBeenCalledTimes(1);
  });

  it("(b) re-checks all candidates when baseSha changes within minGap, null freshness first, capped by maxPerTick", async () => {
    const old = (id: string) => cand(id, fresh("b1", null, 10_000));
    const { s, deps, checkedBranches } = setup({ p: [old("o1"), old("o2"), old("o3")] });
    const w = new FreshnessWatcher(deps as unknown as FreshnessWatcherDeps, OPTS);
    expect(await w.tick()).toEqual({ checked: 0, skipped: 0 });
    s.projects.p.push(cand("n1"), cand("n2"));
    s.now += 10; // within minGap, base unchanged: skipped
    expect(await w.tick()).toEqual({ checked: 0, skipped: 1 });
    s.now += 10;
    s.baseSha = "b2"; // base changed within minGap: re-check despite the gap
    const r = await w.tick();
    expect(r.checked).toBe(3);
    expect(checkedBranches.slice(0, 2)).toEqual(["n1", "n2"]);
    expect(checkedBranches[2]).toMatch(/^o/);
  });

  it("(c) maxPerTick limits checks and the remainder is checked next tick even within minGap", async () => {
    const { s, deps, checkedBranches } = setup({ p: [cand("c1"), cand("c2"), cand("c3"), cand("c4"), cand("c5")] });
    const w = new FreshnessWatcher(deps as unknown as FreshnessWatcherDeps, OPTS);
    expect((await w.tick()).checked).toBe(3);
    expect(checkedBranches).toEqual(["c1", "c2", "c3"]);
    s.now += 1; // far less than minGapMs
    expect((await w.tick()).checked).toBe(2);
    expect(checkedBranches).toEqual(["c1", "c2", "c3", "c4", "c5"]);
    s.now += 2000;
    expect((await w.tick()).checked).toBe(0);
  });

  it("(d) does not overlap ticks", async () => {
    const { deps } = setup({ p: [cand("c1"), cand("c2")] });
    const w = new FreshnessWatcher(deps as unknown as FreshnessWatcherDeps, OPTS);
    const a = w.tick();
    const b = w.tick();
    const [ra, rb] = await Promise.all([a, b]);
    expect(rb).toEqual({ checked: 0, skipped: 0 });
    expect(ra).toEqual({ checked: 2, skipped: 0 });
    expect(deps.check).toHaveBeenCalledTimes(2);
  });

  it("(e) a throwing check is logged, others are still checked and saved, project counts as checked", async () => {
    const { s, deps } = setup({ p: [cand("boom"), cand("ok")] });
    deps.check.mockImplementationOnce(() => {
      throw new Error("kaput");
    });
    const log = vi.fn();
    const w = new FreshnessWatcher(deps as unknown as FreshnessWatcherDeps, { ...OPTS, log });
    const r = await w.tick();
    expect(r.checked).toBe(2);
    expect(log).toHaveBeenCalledTimes(1);
    expect(String(log.mock.calls[0][0])).toContain("kaput");
    expect(deps.save).toHaveBeenCalledTimes(1);
    expect(deps.save.mock.calls[0][1]).toBe("ok");
    s.now += 10;
    expect(await w.tick()).toEqual({ checked: 0, skipped: 1 });
  });

  it("(f) skips a project whose resolveBase is null", async () => {
    const { s, deps } = setup({ p: [cand("c1")] });
    s.bases.p = null;
    const w = new FreshnessWatcher(deps as unknown as FreshnessWatcherDeps, OPTS);
    expect(await w.tick()).toEqual({ checked: 0, skipped: 0 });
    expect(deps.candidates).not.toHaveBeenCalled();
    expect(deps.check).not.toHaveBeenCalled();
  });

  it("(g) a project with nothing to check still records lastCheckAt", async () => {
    const { s, deps } = setup({ p: [cand("c1", fresh("b1", null, 10_000))] });
    const w = new FreshnessWatcher(deps as unknown as FreshnessWatcherDeps, OPTS);
    expect(await w.tick()).toEqual({ checked: 0, skipped: 0 });
    expect(deps.candidates).toHaveBeenCalledTimes(1);
    s.now += 10;
    expect(await w.tick()).toEqual({ checked: 0, skipped: 1 });
    expect(deps.candidates).toHaveBeenCalledTimes(1);
    expect(deps.check).not.toHaveBeenCalled();
  });

  it("(h) start schedules ticks on an interval and stop clears it", async () => {
    vi.useFakeTimers();
    const { deps } = setup({ p: [] });
    const w = new FreshnessWatcher(deps as unknown as FreshnessWatcherDeps, OPTS);
    w.start();
    w.start(); // second start must not create a second timer
    await vi.advanceTimersByTimeAsync(1500);
    expect(deps.projects).toHaveBeenCalledTimes(3);
    w.stop();
    await vi.advanceTimersByTimeAsync(5000);
    expect(deps.projects).toHaveBeenCalledTimes(3);
  });
});
