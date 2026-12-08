import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { PREF_DIFF_MODE, loadDiffMode, saveDiffMode, type DiffMode } from "../../ui/src/lib/prefs.js";

describe("diff mode prefs", () => {
  const store = new Map<string, string>();
  beforeEach(() => {
    store.clear();
    (globalThis as { localStorage?: unknown }).localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    };
  });
  afterEach(() => {
    delete (globalThis as { localStorage?: unknown }).localStorage;
  });

  it("defaults to unified", () => {
    expect(loadDiffMode()).toBe("unified");
  });
  it("saves split and reads it back", () => {
    saveDiffMode("split");
    expect(loadDiffMode()).toBe("split");
  });
  it("unknown stored value falls back to unified", () => {
    store.set(PREF_DIFF_MODE, "grid");
    expect(loadDiffMode()).toBe("unified");
  });
  it("swallows storage errors", () => {
    (globalThis as { localStorage?: unknown }).localStorage = {
      getItem: () => { throw new Error("blocked"); },
      setItem: () => { throw new Error("blocked"); },
      removeItem: () => { throw new Error("blocked"); },
    };
    expect(loadDiffMode()).toBe("unified");
    expect(() => saveDiffMode("split")).not.toThrow();
  });
  it("ignores invalid modes on save", () => {
    store.set(PREF_DIFF_MODE, "split");
    saveDiffMode("grid" as DiffMode);
    expect(store.get(PREF_DIFF_MODE)).toBe("split");
  });
});
